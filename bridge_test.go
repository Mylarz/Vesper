package main

import (
	"errors"
	"testing"
)

func TestBridgeAccess(t *testing.T) {
	calls := 0
	get := guarded("local", func(i int) int { calls++; return i + 1 }).(func(string, int) (int, error))
	if _, err := get("wrong", 8); err == nil || calls != 0 {
		t.Fatal("untrusted call")
	}
	if v, err := get("local", 8); err != nil || v != 9 || calls != 1 {
		t.Fatal("binding result")
	}
	notify := guarded("local", func() { calls++ }).(func(string) error)
	if notify("local") != nil || calls != 2 || notify("") == nil || calls != 2 {
		t.Fatal("notification")
	}
	expected := errors.New("write")
	write := guarded("local", func() error { return expected }).(func(string) error)
	if write("local") != expected {
		t.Fatal("lost error")
	}
}
