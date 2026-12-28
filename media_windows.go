package main

import (
	"encoding/base64"
	ole "github.com/go-ole/go-ole"
	"github.com/moutend/go-wca/pkg/wca"
	"golang.org/x/sys/windows"
	"runtime"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

var frames atomic.Pointer[spectrum]
var captureStop chan struct{}

func capture(on bool) {
	if captureStop != nil {
		close(captureStop)
		captureStop = nil
	}
	frames.Store(nil)
	if on {
		captureStop = make(chan struct{})
		go loopback(captureStop)
	}
}
func loopback(stop <-chan struct{}) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if ole.CoInitializeEx(0, ole.COINIT_MULTITHREADED) != nil {
		return
	}
	defer ole.CoUninitialize()
	var devices *wca.IMMDeviceEnumerator
	if wca.CoCreateInstance(wca.CLSID_MMDeviceEnumerator, 0, 1, wca.IID_IMMDeviceEnumerator, &devices) != nil {
		return
	}
	defer devices.Release()
	var device *wca.IMMDevice
	if devices.GetDefaultAudioEndpoint(wca.ERender, wca.EMultimedia, &device) != nil {
		return
	}
	defer device.Release()
	var audio *wca.IAudioClient
	hr, _, _ := syscall.SyscallN(device.VTable().Activate, uintptr(unsafe.Pointer(device)), uintptr(unsafe.Pointer(wca.IID_IAudioClient)), 1, 0, uintptr(unsafe.Pointer(&audio)))
	if hr != 0 || audio == nil {
		return
	}
	defer audio.Release()
	var f *wca.WAVEFORMATEX
	if audio.GetMixFormat(&f) != nil {
		return
	}
	defer ole.CoTaskMemFree(uintptr(unsafe.Pointer(f)))
	tag := f.WFormatTag
	if tag == 65534 && f.CbSize >= 22 {
		tag = *(*uint16)(unsafe.Add(unsafe.Pointer(f), 24))
	}
	if f.NChannels == 0 || f.WBitsPerSample != 32 || tag != 3 || f.NBlockAlign != 4*f.NChannels {
		return
	}
	if audio.Initialize(0, wca.AUDCLNT_STREAMFLAGS_LOOPBACK, 1000000, 0, f, nil) != nil {
		return
	}
	var reader *wca.IAudioCaptureClient
	if audio.GetService(wca.IID_IAudioCaptureClient, &reader) != nil {
		return
	}
	defer reader.Release()
	if audio.Start() != nil {
		return
	}
	defer audio.Stop()
	ticker := time.NewTicker(32 * time.Millisecond)
	defer ticker.Stop()
	var samples [1024]float64
	cursor := 0
	for {
		select {
		case <-stop:
			return
		case <-ticker.C:
		}
		received := false
		for {
			var n, flags uint32
			var p *byte
			if reader.GetNextPacketSize(&n) != nil {
				frames.Store(nil)
				return
			}
			if n == 0 {
				break
			}
			if reader.GetBuffer(&p, &n, &flags, nil, nil) != nil {
				frames.Store(nil)
				return
			}
			channels := int(f.NChannels)
			var data []float32
			if p != nil && flags&2 == 0 {
				data = unsafe.Slice((*float32)(unsafe.Pointer(p)), int(n)*channels)
			}
			for i := 0; i < int(n); i++ {
				v := 0.
				if data != nil {
					for j := 0; j < channels; j++ {
						v += float64(data[i*channels+j])
					}
				}
				samples[cursor] = v / float64(channels)
				cursor = (cursor + 1) % 1024
			}
			if reader.ReleaseBuffer(n) != nil {
				return
			}
			received = true
		}
		var output spectrum
		if received {
			var ordered [1024]float64
			copy(ordered[:], samples[cursor:])
			copy(ordered[1024-cursor:], samples[:cursor])
			output = analyze(ordered)
		}
		select {
		case <-stop:
			return
		default:
			frames.Store(&output)
		}
	}
}

type metadata struct {
	Title, Artist, Art string
	Position, Duration int64
	Playing            bool
}

var track atomic.Pointer[metadata]
var seekRequest = make(chan float64, 1)

type inspect = ole.IInspectable

// Windows.Media.Control default interfaces start after the six IInspectable slots.
func method(o *inspect, slot int) uintptr {
	return *(*uintptr)(unsafe.Add(unsafe.Pointer(o.RawVTable), 8*slot))
}
func get[T any](o *inspect, slot int) (result T) {
	if o != nil {
		syscall.SyscallN(method(o, slot), uintptr(unsafe.Pointer(o)), uintptr(unsafe.Pointer(&result)))
	}
	return
}
func textOf(o *inspect, slot int) string {
	h := get[ole.HString](o, slot)
	if h == 0 {
		return ""
	}
	defer ole.DeleteHString(h)
	return h.String()
}
func awaitObject(task *inspect) *inspect {
	if task == nil {
		return nil
	}
	defer task.Release()
	var info *inspect
	if task.PutQueryInterface(ole.NewGUID("{00000036-0000-0000-C000-000000000046}"), &info) != nil {
		return nil
	}
	defer info.Release()
	for range 60 {
		switch get[int32](info, 7) {
		case 0:
			time.Sleep(20 * time.Millisecond)
		case 1:
			return get[*inspect](task, 8)
		default:
			return nil
		}
	}
	return nil
}
func art(meta *inspect) string {
	ref := get[*inspect](meta, 15)
	if ref == nil {
		return ""
	}
	defer ref.Release()
	src := awaitObject(get[*inspect](ref, 6))
	if src == nil {
		return ""
	}
	defer src.Release()
	var stream *inspect
	iid := ole.NewGUID("{0000000C-0000-0000-C000-000000000046}")
	hr, _, _ := windows.NewLazySystemDLL("shcore.dll").NewProc("CreateStreamOverRandomAccessStream").Call(uintptr(unsafe.Pointer(src)), uintptr(unsafe.Pointer(iid)), uintptr(unsafe.Pointer(&stream)))
	if hr != 0 || stream == nil {
		return ""
	}
	defer stream.Release()
	buf := make([]byte, 768*1024)
	var n uint32
	hr, _, _ = syscall.SyscallN(method(stream, 3), uintptr(unsafe.Pointer(stream)), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)), uintptr(unsafe.Pointer(&n)))
	if hr > 1 || n < 8 || int(n) >= len(buf) {
		return ""
	}
	mime := "image/jpeg"
	if buf[0] == 137 {
		mime = "image/png"
	} else if buf[0] != 255 {
		return ""
	}
	return "data:" + mime + ";base64," + base64.StdEncoding.EncodeToString(buf[:n])
}
func mediaThread() {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if ole.RoInitialize(1) != nil {
		return
	}
	defer windows.NewLazySystemDLL("combase.dll").NewProc("RoUninitialize").Call()
	f, err := ole.RoGetActivationFactory("Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager", ole.NewGUID("{2050C4EE-11A0-57DE-AED7-C97C70338245}"))
	if err != nil || f == nil {
		return
	}
	defer f.Release()
	manager := awaitObject(get[*inspect](f, 6))
	if manager == nil {
		return
	}
	defer manager.Release()
	tick := time.NewTicker(2 * time.Second)
	defer tick.Stop()
	for {
		fraction := -1.
		select {
		case fraction = <-seekRequest:
		case <-tick.C:
		}
		session := get[*inspect](manager, 6)
		if session == nil {
			track.Store(nil)
			continue
		}
		meta := awaitObject(get[*inspect](session, 7))
		if meta != nil {
			music := metadata{Title: textOf(meta, 6), Artist: textOf(meta, 9)}
			if old := track.Load(); old != nil && old.Title == music.Title && old.Artist == music.Artist {
				music.Art = old.Art
			} else {
				music.Art = art(meta)
			}
			meta.Release()
			timeline := get[*inspect](session, 8)
			if timeline != nil {
				music.Duration = get[int64](timeline, 7) / 10000
				music.Position = get[int64](timeline, 10) / 10000
				timeline.Release()
			}
			playback := get[*inspect](session, 9)
			if playback != nil {
				music.Playing = get[int32](playback, 7) == 4
				playback.Release()
			}
			track.Store(&music)
			if fraction >= 0 && fraction <= 1 && music.Duration > 0 {
				var task *inspect
				syscall.SyscallN(method(session, 24), uintptr(unsafe.Pointer(session)), uintptr(float64(music.Duration)*fraction*10000), uintptr(unsafe.Pointer(&task)))
				if task != nil {
					task.Release()
				}
			}
		} else {
			track.Store(nil)
		}
		session.Release()
	}
}

// Query on the WebView STA. Endpoint access is independent of audio capture.
func volume() int {
	var devices *wca.IMMDeviceEnumerator
	if wca.CoCreateInstance(wca.CLSID_MMDeviceEnumerator, 0, 1, wca.IID_IMMDeviceEnumerator, &devices) != nil {
		return -1
	}
	defer devices.Release()
	var device *wca.IMMDevice
	if devices.GetDefaultAudioEndpoint(wca.ERender, wca.EMultimedia, &device) != nil {
		return -1
	}
	defer device.Release()
	var ep *wca.IAudioEndpointVolume
	hr, _, _ := syscall.SyscallN(device.VTable().Activate, uintptr(unsafe.Pointer(device)), uintptr(unsafe.Pointer(wca.IID_IAudioEndpointVolume)), 1, 0, uintptr(unsafe.Pointer(&ep)))
	if hr != 0 || ep == nil {
		return -1
	}
	defer ep.Release()
	var x float32
	if ep.GetMasterVolumeLevelScalar(&x) != nil {
		return -1
	}
	var mute int32
	syscall.SyscallN(ep.VTable().GetMute, uintptr(unsafe.Pointer(ep)), uintptr(unsafe.Pointer(&mute)))
	if mute != 0 {
		return 0
	}
	return int(x*100 + .5)
}
