"""本機預覽：把 AndroMoney CSV 轉成 dev/devdata.js（window.AM_DEV_DATA），並產生 dev/preview.html。
用法：python -I dev/build_preview.py <csv 路徑>
devdata.js 與 preview.html 已列入 .gitignore，不會進公開 repo。"""
import csv, json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1])
KIND = {'a': 'income', 'b': 'transfer', 'c': 'expense'}
FX = {'TWD': 1, 'USD': 32.0, 'JPY': 0.21, 'KRW': 0.023, 'HKD': 4.1, 'THB': 0.95, 'EUR': 35.0, 'CNY': 4.45}
recs = []
with src.open(encoding='utf-8-sig', newline='') as f:
    for o in csv.DictReader(f):
        m = re.match(r'^\[(.*?)\](.*)$', o['category'])
        acc, to = (o['account'].split('»') + [''])[:2] if '»' in o['account'] else (o['account'], '')
        recs.append({'id': int(o['id']), 'kind': KIND.get(o['type'], ''), 'cat_group': m.group(1) if m else '',
                     'category': m.group(2) if m else o['category'], 'currency': o['currency'] or 'TWD',
                     'amount': float(o['amount']), 'date': o['date'].replace('/', '-'), 'account': acc.strip(),
                     'account_to': to.strip(), 'project': o['project'], 'merchant': o['merchant'], 'note': o.get('note', '')})
(root / 'dev' / 'devdata.js').write_text('window.AM_DEV_DATA=' + json.dumps({'records': recs, 'fx': FX}, ensure_ascii=False) + ';', encoding='utf-8')
html = (root / 'index.html').read_text(encoding='utf-8')
html = html.replace('href="assets/', 'href="../assets/').replace('src="assets/', 'src="../assets/')
html = html.replace('<script src="../assets/charts.js">', '<script src="devdata.js"></script>\n<script src="../assets/charts.js">')
(root / 'dev' / 'preview.html').write_text(html, encoding='utf-8')
print(len(recs), 'records ->', root / 'dev' / 'devdata.js')
