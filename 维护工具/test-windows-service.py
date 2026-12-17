"""Run with FadianAI/runtime/python.exe -IBS -X utf8 test-windows-service.py <install-dir>.

Use a temporary Windows user profile. Never load a real book or write real client settings.
"""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from unittest.mock import patch


def check(ok, message):
    if not ok:
        raise AssertionError(message)


def configuration(home, exe):
    import connections as c
    check(Path.home() == home and c.PROGRAM == exe and c.SERVER == 'fadian-windows', 'profile')
    check(len(c.PROFILES) == 6, 'clients')
    for key, (_, _, group, _) in c.PROFILES.items():
        path = c.location(key)
        check(home in path.parents, 'unsafe path')
        path.parent.mkdir(parents=True, exist_ok=True)
        original = ('# 原配置\n[mcp_servers.sample]\ncommand = "example"\n' if key == 'codex'
                    else json.dumps({'keep': True, group: {'sample': {'command': 'example'}}}))
        path.write_text(original, encoding='utf-8-sig')
        check(c.update(key, 'connect')['state'] == 'configured', key)
        c.check_registration(key)
        first = path.read_bytes()
        doc = c.parse(first.decode('utf-8-sig'), group)
        entry = doc[group][c.SERVER]
        check(entry['command'] == str(exe) and entry['args'] == ['--mcp', key], key)
        if key == 'vscode':
            check(entry['type'] == 'stdio', key)
        c.update(key, 'connect')
        check(first == path.read_bytes(), 'duplicate')
        check(c.update(key, 'disconnect')['state'] == 'new', key)
        check(c.parse(path.read_text(encoding='utf-8-sig'), group) == c.parse(original, group), key)
        conflict = ('[mcp_servers.fadian-windows]\ncommand = "other"\n' if key == 'codex'
                    else json.dumps({group: {c.SERVER: {'command': 'other'}}}))
        for data in [conflict, '[invalid']:
            path.write_bytes(data.encode())
            for action in ['connect', 'disconnect']:
                try:
                    c.update(key, action)
                except c.ServiceError:
                    pass
                else:
                    raise AssertionError('unsafe edit')
                check(path.read_bytes() == data.encode(), 'overwritten')
        path.unlink()
    print('PASS 6 client configurations, retention, idempotence, conflicts, removal')


def transport(exe, demo):
    import connections
    from native_service import PACKS
    book = 'cn-constitution'
    token = ''
    with subprocess.Popen([sys.executable, '-IBS', '-X', 'utf8', '-u', demo/'native_service.py'],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as service:
        def ui(route, body=None):
            req = dict(id=1, book=book, token=token, route=route)
            if body is not None:
                req['body'] = body
            service.stdin.write(json.dumps(req).encode() + b'\n')
            service.stdin.flush()
            response = json.loads(service.stdout.readline())
            check('value' in response, response.get('error'))
            return response['value']

        def call(name, args, error='', profile=''):
            messages = [('initialize', {'protocolVersion': '2024-11-05', 'capabilities': {},
                                        'clientInfo': {'name': 'test', 'version': '1'}}),
                        ('notifications/initialized', {}), ('tools/list', {}),
                        ('tools/call', {'name': name, 'arguments': args})]
            lines = [dict(jsonrpc='2.0', method=m, params=p, **({} if i == 1 else {'id': i}))
                     for i, (m, p) in enumerate(messages)]
            raw = ''.join(json.dumps(line) + '\n' for line in lines).encode()
            result = subprocess.run([exe, '--mcp'] + ([profile] if profile else []), input=raw,
                                    stdout=subprocess.PIPE, check=True, timeout=25)
            replies = {r['id']: r['result'] for r in map(json.loads, result.stdout.splitlines())}
            check(len(replies[2]['tools']) == 11, 'tools')
            data = json.loads(replies[3]['content'][0]['text'])
            check(bool(replies[3].get('isError')) == bool(error) and error in data.get('error', ''), data)
            return data

        try:
            token = ui('session')['token']
            args = dict(code='constitution', ref='33', year=2018)
            call('read_article', args, '打开')
            ui('ready')
            call('read_article', args, '保险箱')
            ui('settings', dict(aiAccess='read'))
            call('article_notes', args, '没有允许')
            call('propose_note', dict(args, title='标题', text='建议', sourceText='测试', excerpt='测试'), '只读')
            connections.update('codex', 'connect')
            check(call('read_article', args, profile='codex')['result']['unitId'] == 'a33', 'read')
            connections.update('codex', 'disconnect')
            call('read_article', args, '解除', 'codex')
            for key, codex in PACKS.items():
                if key == 'constitution':
                    continue
                book = codex['id']
                token = ui('session')['token']
                ui('ready')
                check(ui('status')['config']['aiAccess'] == 'vault', key)
                call('read_article', args, '切换')
            print('PASS release exe, named pipe, read limits, revocation, book isolation', len(PACKS))
        finally:
            service.stdin.close()
            service.wait(timeout=12)



def material_and_analysis(home):
    import io
    import zipfile
    import local_service
    from native_service import Library, ServiceError
    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject as Name

    writer = PdfWriter()
    page = writer.add_blank_page(220, 120)
    font = DictionaryObject({Name('/Type'): Name('/Font'), Name('/Subtype'): Name('/Type1'),
                             Name('/BaseFont'): Name('/Helvetica')})
    page[Name('/Resources')] = DictionaryObject({Name('/Font'): DictionaryObject({Name('/F1'): font})})
    stream = DecodedStreamObject()
    stream.set_data(b'BT /F1 12 Tf 10 25 Td (Sample 33) Tj ET')
    page[Name('/Contents')] = stream
    pdf = io.BytesIO()
    writer.write(pdf)
    check('Sample 33' in local_service.extract_text('example.pdf', pdf.getvalue())[0], 'PDF')
    word = io.BytesIO()
    with zipfile.ZipFile(word, 'w') as docx:
        docx.writestr('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/'
                      'wordprocessingml/2006/main"><w:p><w:t>第三十三条</w:t></w:p></w:document>')
    check('第三十三条' in local_service.extract_text('test.docx', word.getvalue())[0], 'DOCX')

    lib = Library(home/'library')
    lib.app(dict(route='session', book='cn-constitution'))
    service = lib.services['constitution']
    fixture = dict(url='https://example.invalid/test', name='测试', summary='测试摘录')
    note = dict(unitId='a33', text='模拟建议', question='问题', methods=['文义解释'], excerpt=fixture['summary'])

    def provider(url, *args):
        if url.endswith('web-search'):
            return {'data': {'webPages': {'value': [fixture]}}}
        return {'choices': [{'message': {'content': json.dumps({'notes': [note]})}}]}

    service.transport = provider
    service.settings(dict(searchKey='sample-key', apiKey='sample-key', searchHours=6, autoAnalyze=True, model='fixture'))
    with patch.object(local_service, 'public_url', side_effect=ServiceError('offline')):
        service.tick(service.last_search_tick + 6 * 3600 + 1)
    check(service.proposals[0]['status'] == 'pending', 'review gate')
    check('sample-key' not in (service.home/'settings.json').read_text(encoding='utf-8'), 'plain text key')
    service.settings(dict(clearSearchKey=True, clearApiKey=True))
    print('PASS PDF, DOCX, scheduled search and AI suggestions using offline fixtures')



def main(root):
    if os.name != 'nt' or not (root/'法典笔记.exe').is_file():
        raise SystemExit('请提供 Windows 原生版安装目录。')
    demo = root/'FadianAI/demo'
    sys.path.insert(0, str(demo))
    with tempfile.TemporaryDirectory() as tmp:
        home = Path(tmp)/'测试 用户'
        env = dict(USERPROFILE=str(home), APPDATA=str(home/'Roaming'), LOCALAPPDATA=str(home/'Local'),
                   CODEX_HOME=str(home/'.codex'), FADIAN_WINDOWS_EXE=str(root/'法典笔记.exe'))
        with patch.dict(os.environ, env):
            configuration(home, root/'法典笔记.exe')
            material_and_analysis(home)
            transport(root/'法典笔记.exe', demo)


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve())
