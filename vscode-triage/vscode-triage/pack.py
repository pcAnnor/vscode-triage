"""Build a standalone page. Python 3.8+, no external modules."""
from pathlib import Path
root = Path(__file__).resolve().parent
html = (root/'index.html').read_text(encoding='utf-8')
for path in sorted((root/'src').iterdir()):
    if path.suffix not in ('.js','.css'):
        continue
    name = 'src/'+path.name
    source = path.read_text(encoding='utf-8')
    if path.suffix=='.js':
        tag, new = f'<script src="{name}"></script>', f'<script>\n{source}\n</script>'
    else:
        tag, new = f'<link rel="stylesheet" href="{name}">', f'<style>\n{source}\n</style>'
    assert html.count(tag)==1
    html=html.replace(tag,new)
(root/'VSCode-Triage.html').write_text(html,encoding='utf-8')
