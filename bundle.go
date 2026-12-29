package main

import (
	"crypto/rand"
	"embed"
	"fmt"
	"strings"
)

//go:embed ui/*
var files embed.FS

func read(name string) string {
	b, e := files.ReadFile("ui/" + name)
	if e != nil {
		panic(e)
	}
	return string(b)
}
func bundle(names string) string {
	var out strings.Builder
	for _, name := range strings.Fields(names) {
		out.WriteString(read(name))
		out.WriteByte('\n')
	}
	return out.String()
}
func bridgeScript(key, token string) string {
	return fmt.Sprintf("(function(raw){window[%q]=(...args)=>raw(%q,...args)})(window[%q]);\n", key, token, key)
}
func renderPage(mode, bootstrap string) string {
	html := strings.Replace(read("index.html"), "/*STYLE*/", bundle("style.css studio.css widgets.css visuals.css dock.css safety.css motion.css"), 1)
	nonce := rand.Text()
	html = strings.Replace(html, "script-src 'unsafe-inline'", "script-src 'nonce-"+nonce+"'; base-uri 'none'; form-action 'none'", 1)
	html = strings.Replace(html, "<script>", "<script nonce=\""+nonce+"\">", 1)
	script := bootstrap + fmt.Sprintf("const mode=%q;\n", mode) + bundle("app.js studio.js widgets.js visuals.js dock.js safety.js atmosphere.js motion.js release.js") + "\nstartVesper();"
	return strings.Replace(html, "/*SCRIPT*/", script, 1)
}
