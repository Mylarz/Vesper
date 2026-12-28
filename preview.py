from pathlib import Path
p=Path(__file__).parent/'ui'
def read(filename):
    return (p/filename).read_text(encoding="utf-8")
script='"use strict"; const mode="editor";\n'+read("app.js")+"\n"+read("studio.js")
Path('Vesper.html').write_text(read("index.html").replace("/*STYLE*/",read("style.css")+read("studio.css")).replace("/*SCRIPT*/",script),encoding="utf-8")
