from pathlib import Path
p = Path(__file__).parent / "ui"
def read(filename):
    return (p / filename).read_text(encoding="utf-8")
def bundle(files):
    return "\n".join(read(name) for name in files.split() if (p / name).exists())
script = '"use strict"; const mode="editor";\n' + bundle("app.js studio.js widgets.js visuals.js dock.js safety.js atmosphere.js motion.js release.js") + "\nstartVesper();"
css = bundle("style.css studio.css widgets.css visuals.css dock.css safety.css motion.css")
Path("Vesper.html").write_text(read("index.html").replace("/*STYLE*/", css).replace("/*SCRIPT*/", script), encoding="utf-8")
