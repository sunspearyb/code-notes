#!/usr/bin/env python3
"""Generate one portable HTML file from a clean build, without a server or external assets."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')


def build(source, target):
    demo = source.resolve() / 'demo'
    block = re.compile(r'<script id="content-data" type="application/json">(.*?)</script>', re.S)
    first = (demo / '法典笔记.html').read_text(encoding='utf-8')
    primary = json.loads(block.search(first)[1])
    names = sorted(primary['codes'], key=lambda c: c['id'] != primary['codex']['id'])
    ids = [c['id'] for c in names]
    if not ids or len(set(ids)) != len(ids) or ids[0] != primary['codex']['id']:
        raise ValueError('法典清单不完整或标识重复。')
    scripts = ['<script id="bundled-codes" type="application/json">'+encode(ids)+'</script>']
    # Store exactly one copy of the approved artwork across all laws.
    cards = json.loads((demo / 'games' / 'tarot.json').read_text(encoding='utf-8'))['cards']
    pictures = {}
    for card in cards:
        n = card['n']
        if type(n) is not int or n < 0 or str(n) in pictures:
            raise ValueError('牌面编号无效')
        raw = (demo / 'games' / 'tarot' / f'{n}.jpg').read_bytes()
        if hashlib.sha256(raw).hexdigest() != card['sha256'] or not raw.startswith(b'\xff\xd8'):
            raise ValueError('原始牌面校验失败')
        pictures[str(n)] = 'data:image/jpeg;base64,' + base64.b64encode(raw).decode('ascii')
    shared = {'tarot': pictures}
    scripts.append('<script id="bundled-art" type="application/json">'+encode(shared)+'</script>')
    for i, c in enumerate(names):
        path = (demo / c['page']).resolve()
        if path.parent != demo or path.suffix != '.html':
            raise ValueError('非法书目路径')
        item = json.loads(block.search(path.read_text(encoding='utf-8'))[1])
        if (item['codex']['id'] != c['id'] or item['edition']['storageKey'] != c['storageKey']
                or item['edition']['name'] != 'clean' or item.get('seedNotes') or item.get('importedNotes')
                or item.get('personalRecord') or item['codes'] != primary['codes']
                or item['edition'].get('tarotDeck') is not False
                or item['games']['tarot']['cards'] != cards or item.pop('gameImages', None) != shared):
            raise ValueError('只能从同一批无个人数据的纯净版页面构建。')
        ident = 'content-data' if i == 0 else 'bundled-code-'+str(i)
        scripts.append('<script id="'+ident+'" type="application/json">'+encode(item)+'</script>')
    page = block.sub(lambda m: '\n'.join(scripts), first, count=1)
    policy = ("default-src 'none'; connect-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
              "img-src data: blob:; font-src data:; media-src blob: data:; frame-src blob: data:; "
              "object-src blob:; base-uri 'none'; form-action 'none'")
    page = page.replace('<head>', '<head>\n  <meta http-equiv="Content-Security-Policy" content="'+policy+'">', 1)
    page = re.sub(r'<title>.*?</title>', '<title>法典笔记 · 单文件离线版</title>', page, count=1)
    page = page.replace('请使用项目中的「打开演示.command」启动网页版。','请在支持 JavaScript 的浏览器中打开完整的离线文件。')
    page = page.replace('请通过「打开演示.command」重新打开','请用浏览器重新打开完整的离线文件')
    if ('const OfflineShelf=' not in page or 'serviceWorker.register' in page
            or re.search(r'<(?:link|script|img|iframe)\b[^>]*(?:href|src)=["\'](?:https?:)?//', page, re.I)):
        raise ValueError('离线入口缺失或仍有外部资源。')
    if target.exists():
        raise FileExistsError('目标已存在，请使用新的版本名。')
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(page,encoding='utf-8')
    target.with_name(target.name+'.sha256').write_text(hashlib.sha256(target.read_bytes()).hexdigest()+'  '+target.name+'\n',encoding='utf-8')
    print(target, len(ids), '部法典，共',target.stat().st_size,'字节')


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--source',type=Path,required=True,help='纯净版根目录')
    parser.add_argument('--output',type=Path,required=True,help='目标 HTML 文件')
    args=parser.parse_args()
    build(args.source,args.output)
