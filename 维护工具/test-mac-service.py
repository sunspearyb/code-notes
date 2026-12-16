"""Exercise an assembled Mac service with throwaway data only.

"$APP/Contents/Resources/AI/runtime/bin/python3" -IBS 维护工具/test-mac-service.py "$APP"
"""
import base64
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

bundle = Path(sys.argv.pop(1) if len(sys.argv) > 1 else '/Applications/法典笔记.app')
sys.path.insert(0, str(bundle / 'Contents/Resources/AI/demo'))
from native_service import Library, ServiceError, TOOLS
import local_service
import connections


class MacServiceTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.lib = Library(Path(tmp.name))
        self.open('cn-constitution')

    def open(self, book):
        self.book = book
        self.token = self.lib.app(dict(route='session', book=book))['token']
        self.send('ready', {})

    def send(self, route, body=None):
        message = dict(book=self.book, route=route, token=self.token)
        if body is not None:
            message['body'] = body
        return self.lib.app(message)

    def test_current_book_only(self):
        self.assertEqual(len(TOOLS), 11)
        self.assertTrue(self.send('status')['agentSupported'])
        self.send('settings', dict(aiAccess='read'))
        ref = {'ref': '33', 'code': 'constitution'}
        self.assertEqual(len(self.lib.tool('read_article', ref)['result']['paragraphs']), 4)
        old = dict(book=self.book, token=self.token, route='settings', body={'aiAccess': 'collab'})
        self.open('cn-cyber-law')
        self.assertEqual(self.send('status')['config']['aiAccess'], 'vault')
        with self.assertRaises(ServiceError):
            self.lib.app(old)
        self.send('settings', dict(aiAccess='read'))
        with self.assertRaises(ServiceError):
            self.lib.tool('read_article', ref)
        self.assertEqual(self.lib.tool('read_article', {'ref': '个保法13'})['result']['unitId'], 'pi13')
        self.open('cn-constitution')
        self.assertEqual(self.send('status')['config']['aiAccess'], 'read')

    def test_no_assistant_review_or_configuration(self):
        for name in ('settings', 'snapshot', 'resolve', 'agent', 'native-file', 'upload', 'restore', 'file-delete',
                     'assistant-status', 'assistant-profiles', 'assistant-check', 'assistant-configure'):
            with self.assertRaises(ServiceError):
                self.lib.tool(name, {})
        with self.assertRaises(ServiceError):
            self.lib.tool('read_article', {'ref': '33'})
        self.send('settings', {'aiAccess': 'read'})
        proposal = dict(ref='33', title='来源', text='待审正文', sourceText='摘录示例', excerpt='摘录')
        with self.assertRaises(ServiceError):
            self.lib.tool('propose_note', proposal)
        self.send('settings', {'aiAccess': 'collab'})
        for _ in range(2):
            self.lib.tool('propose_note', proposal)
        self.assertEqual([p['status'] for p in self.send('proposals')], ['pending'])
        self.assertIsNone(self.send('snapshot')['state'])
        with self.assertRaises(ServiceError):
            self.send('resolve', {'status': 'accepted', 'id': self.send('proposals')[0]['id']})
        with self.assertRaises(ServiceError):
            self.lib.tool('article_notes', {'ref': '33'})

    def test_attachment_backup_ids_and_collision(self):
        raw = b'old-text'
        record = dict(name='test.txt', content=base64.b64encode(raw).decode(), sha256=hashlib.sha256(raw).hexdigest())
        for ident in ['1' * 32, '2' * 32, '1' * 32]:
            self.send('native-import', dict(record, id=ident))
            self.assertEqual(self.send('native-file', {'id': ident})['content'], record['content'])
        self.assertEqual(len(self.send('attachments')), 2)
        with self.assertRaises(ServiceError):
            self.send('native-import', dict(record, id='1' * 32, content='YQ==', sha256=''))
        with self.assertRaises(ServiceError):
            self.lib.tool('read_attachment', {'id': '1' * 32})
        self.send('settings', dict(aiAccess='read', aiReadNotes=True))
        self.assertEqual(self.lib.tool('read_attachment', {'id': '1' * 32})['text'], 'old-text')

    def test_search_and_scheduled_analysis_with_local_fixtures(self):
        with self.assertRaises(ServiceError):
            self.send('search', {})
        s = self.lib.services['constitution']
        fixture = dict(url='https://example.invalid/test', name='样本', summary='核对材料文字。')
        note = dict(unitId='a33', text='模拟建议', question='问题', methods=['文义解释'], excerpt=fixture['summary'])
        def provider(url, body, key, *args):
            if url.endswith('web-search'):
                return {'data': {'webPages': {'value': [fixture]}}}
            return {'choices': [{'message': {'content': json.dumps({'notes': [note]})}}]}
        s.transport = provider
        self.send('settings', dict(searchKey='mock', apiKey='mock', searchHours=6, autoAnalyze=True, model='fixture'))
        with patch.object(local_service, 'public_url', side_effect=ServiceError('offline')):
            s.tick(s.last_search_tick + 6 * 3600 + 1)
            self.assertEqual(self.send('attachments')[0]['sourceKind'], 'search-summary')
            self.assertEqual(self.send('proposals')[0]['status'], 'pending')
            self.assertEqual(self.send('search', {})['added'], 0)
        self.assertNotIn('mock', (s.home / 'settings.json').read_text())
        self.send('settings', dict(clearSearchKey=True, clearApiKey=True))
        self.assertFalse(self.send('status')['searchConnected'])
        self.assertFalse(self.send('status')['aiConnected'])


class ConnectionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        env = patch.dict(os.environ, HOME=temp.name, CODEX_HOME=str(self.home/'.codex'))
        env.start()
        self.addCleanup(env.stop)

    def put(self, key, data):
        path = connections.location(key)
        self.assertIn(self.home, path.parents)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(data)
        return path

    def test_existing_servers_and_removal(self):
        for key, (_, _, root, _) in connections.PROFILES.items():
            original = ('# 原配置\n[mcp_servers.sample]\ncommand = "/demo"\n' if key == 'codex' else
                        json.dumps({'keep': True, root: {'sample': {'command': '/demo'}}}))
            path = self.put(key, original)
            self.assertEqual(connections.update(key, 'connect')['state'], 'configured')
            raw = path.read_bytes()
            connections.update(key, 'connect')
            self.assertEqual(path.read_bytes(), raw)
            connections.check_registration(key)
            self.assertEqual(connections.update(key, 'disconnect')['state'], 'new')
            with self.assertRaises(ServiceError):
                connections.check_registration(key)
            self.assertEqual(connections.parse(path.read_text(), root), connections.parse(original, root))
            if key == 'codex':
                self.assertEqual(path.read_text(), original)

    def test_legacy_upgrade_preserves_following_table(self):
        item = {'command': '/usr/bin/python3', 'args': ['-I', '-B', str(connections.HERE/'native_mcp.py')]}
        other = '# original\n[profiles.personal]\nmodel = "sample"\n'
        path = self.put('codex', connections.toml(item) + other)
        self.assertEqual(connections.info('codex')['state'], 'legacy')
        self.assertEqual(connections.update('codex', 'connect')['state'], 'configured')
        self.assertIn(other, path.read_text())
        connections.update('codex', 'disconnect')
        self.assertEqual(path.read_text(), other)

    def test_unsafe_configs_untouched(self):
        for key, data in [('codex', '[mcp_servers.fadian-mac]\ncommand = "someone-else"\n'),
                          ('codex', '[bad file'), ('claude', '{"mcpServers":{"fadian-mac":{}}}'),
                          ('cursor', '{"a":1,"a":2}'), ('vscode', '// comments\n{}'), ('workbuddy', '[]')]:
            path = self.put(key, data)
            self.assertEqual(connections.info(key)['state'], 'blocked')
            for act in ('connect', 'disconnect'):
                with self.assertRaises(ServiceError):
                    connections.update(key, act)
            self.assertEqual(path.read_text(), data)
        with self.assertRaises(ServiceError):
            connections.update('../other', 'connect')
        linked = connections.location('antigravity')
        linked.parent.mkdir(parents=True, exist_ok=True)
        linked.symlink_to(path)
        with self.assertRaises(ServiceError):
            connections.update('antigravity', 'connect')
        self.assertTrue(linked.is_symlink())

    def test_manual_formats_and_diagnostics(self):
        formats = connections.formats()
        for field in ('mcpServers', 'servers', 'toml'):
            root = 'mcp_servers' if field == 'toml' else field
            item = connections.parse(formats[field], root)[root]['fadian-mac']
            self.assertEqual(item['command'], formats['command'])
            self.assertEqual(item['args'], [formats['args']])
        path = self.put('cursor', formats['mcpServers'])
        self.assertEqual(connections.info('cursor')['state'], 'manual')
        with self.assertRaises(ServiceError):
            connections.update('cursor', 'disconnect')
        self.assertEqual(path.read_text(), formats['mcpServers'])
        with patch.object(connections.subprocess, 'run', side_effect=OSError):
            with self.assertRaises(ServiceError):
                connections.diagnose()


if __name__ == '__main__':
    unittest.main()
