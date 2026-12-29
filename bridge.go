package main

import (
	"errors"
	"reflect"
)

// Bindings are installed on every navigation. Only the embedded page gets
// the per-process ticket. Reject other callers before invoking the handler.
func guarded(token string, fn any) any {
	f := reflect.ValueOf(fn)
	t := f.Type()
	in := []reflect.Type{reflect.TypeOf("")}
	for i := 0; i < t.NumIn(); i++ {
		in = append(in, t.In(i))
	}
	errType := reflect.TypeOf((*error)(nil)).Elem()
	out := []reflect.Type{}
	if t.NumOut() > 0 && t.Out(0) != errType {
		out = append(out, t.Out(0))
	}
	out = append(out, errType)
	return reflect.MakeFunc(reflect.FuncOf(in, out, false), func(args []reflect.Value) []reflect.Value {
		if token == "" || args[0].String() != token {
			r := make([]reflect.Value, len(out))
			for i, typ := range out {
				r[i] = reflect.Zero(typ)
			}
			r[len(r)-1] = reflect.ValueOf(errors.New("access denied"))
			return r
		}
		r := f.Call(args[1:])
		if len(r) < len(out) {
			r = append(r, reflect.Zero(errType))
		}
		return r
	}).Interface()
}
