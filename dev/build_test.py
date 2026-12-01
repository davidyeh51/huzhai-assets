"""產生自包含測試頁 dev/test.html（內嵌 CSS／JS／devdata／測試腳本），供無頭 Chrome --dump-dom 執行。"""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')
html = re.sub(r'<link[^>]+fonts[^>]*>', '', html)
css = (root / 'assets/style.css').read_text(encoding='utf-8')
html = re.sub(r'<link rel="stylesheet" href="assets/style.css[^"]*">', '<style>' + css + '</style>', html)
def inline(m):
    name = m.group(1)
    return '<script>' + (root / 'assets' / name).read_text(encoding='utf-8') + '</script>'
html = re.sub(r'<script src="assets/([a-z]+\.js)[^"]*"></script>', inline, html)
dev = (root / 'dev/devdata.js').read_text(encoding='utf-8'); runner = (root / 'dev/test_runner.js').read_text(encoding='utf-8')
html = html.replace('<script src="https://cdn.jsdelivr.net', '<script>' + dev + '</script><script>' + runner + '</script><script src="https://cdn.jsdelivr.net', 1)
html = html.replace('</body>', '<pre id="result">PENDING</pre></body>')
(root / 'dev/test.html').write_text(html, encoding='utf-8'); print('dev/test.html', len(html))
