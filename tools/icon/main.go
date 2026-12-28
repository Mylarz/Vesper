// Build the multi-size Windows icon from Vesper's four-point star.
package main

import (
	"bytes"
	"encoding/binary"
	"math"
	"os"
)

func main() {
	sizes := []int{16, 24, 32, 48, 64, 128, 256}
	var header, pixels bytes.Buffer
	write := func(b *bytes.Buffer, values ...any) {
		for _, v := range values {
			if err := binary.Write(b, binary.LittleEndian, v); err != nil {
				panic(err)
			}
		}
	}
	write(&header, uint16(0), uint16(1), uint16(len(sizes)))
	for _, n := range sizes {
		mask := ((n + 31) / 32) * 4 * n
		write(&header, byte(n), byte(n), uint16(0), uint16(1), uint16(32), uint32(40+4*n*n+mask), uint32(6+16*len(sizes)+pixels.Len()))
		write(&pixels, uint32(40), int32(n), int32(n*2), uint16(1), uint16(32), uint32(0), uint32(4*n*n), [4]uint32{})
		for y := n - 1; y >= 0; y-- {
			for x := 0; x < n; x++ {
				var r, g, b, a float64
				for i := range 16 {
					u := (float64(x) + (float64(i%4)+.5)/4) / float64(n)
					v := (float64(y) + (float64(i/4)+.5)/4) / float64(n)
					if math.Pow(math.Abs(2*u-1), 4.5)+math.Pow(math.Abs(2*v-1), 4.5) > .96 {
						continue
					}
					a++
					glow := math.Exp(-8 * (math.Pow(u-.18, 2) + math.Pow(v-.84, 2)))
					purple := math.Exp(-7 * (math.Pow(u-.89, 2) + math.Pow(v-.07, 2)))
					if math.Pow(math.Abs(u-.5), .59)+math.Pow(math.Abs(v-.5), .59) < .56 {
						r += 231
						g += 255
						b += 252
					} else {
						r += 13 + 92*purple + 20*glow
						g += 19 + 49*purple + 145*glow
						b += 45 + 163*purple + 117*glow
					}
				}
				denom := max(1., a)
				pixels.Write([]byte{byte(b / denom), byte(g / denom), byte(r / denom), byte(a * 255 / 16)})
			}
		}
		pixels.Write(make([]byte, mask))
	}
	if err := os.WriteFile("Vesper.ico", append(header.Bytes(), pixels.Bytes()...), 0644); err != nil {
		panic(err)
	}
}
