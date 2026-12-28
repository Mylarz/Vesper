from pathlib import Path
p=Path('ui')
Path('Vesper.html').write_text((p/'index.html').read_text().replace('/*STYLE*/',(p/'style.css').read_text()).replace('/*SCRIPT*/',(p/'app.js').read_text()))
