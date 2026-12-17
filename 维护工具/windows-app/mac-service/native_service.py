"""Private app pipe for UI operations, separate permission-checked socket for MCP.
The parent owns stdin. EOF ends both the service and all in-memory credentials.
"""
import base64
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import socketserver
import sys
import threading

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
os.environ.pop('FADIAN_CODEX', None)
from native_mcp import mcp, storage, TOOLS, SERVER, EDITION, WINDOWS
from edition import load_codex, pack_names
from local_service import LocalService, MAX_FILE, ServiceError, atomic, write_json, stamp, extract_text
from agent_bridge import handle
import connections

PACKS = {name: load_codex(name) for name in pack_names()}
NAMES = {book['id']: name for name, book in PACKS.items()}


def import_file(service, item):
    """Keep pre-upgrade and restored IndexedDB ids, even for identical files."""
    key = item['id']
    if not re.fullmatch('[0-9a-f]{32}', key):
        raise ServiceError('原附件标识无效。')
    raw = base64.b64decode(item['content'], validate=True)
    digest = hashlib.sha256(raw).hexdigest()
    if not 0 < len(raw) <= MAX_FILE or (re.fullmatch('[0-9a-f]{64}', item.get('sha256', '')) and item['sha256'] != digest):
        raise ServiceError('原附件长度或校验值错误。')
    with service.lock:
        old = next((f for f in service.index if f['id'] == key), None)
        if old and old['sha256'] != digest:
            raise ServiceError('附件编号冲突，已保留原文件。')
        if not old:
            name = Path(item['name']).name[:180]
            try:
                text, extraction = extract_text(name, raw)
            except Exception:
                text, extraction = '', '原附件已保留，请补充文字摘记'
            old = dict(id=key, name=name, sha256=digest, size=len(raw), text=item.get('text') or text,
                       extraction=item.get('extraction') if item.get('text') else extraction,
                       url=item.get('url', ''), sourceKind='upload', createdAt=item.get('createdAt') or stamp())
        atomic(service.files / key, raw)
        if not any(f['id'] == key for f in service.index):
            index = [*service.index, old]
            write_json(service.home / 'attachments.json', index)
            service.index = index
        return old


def agent_tool(service, name, args):
    # Never dispatch a caller-supplied API path, action or review decision.
    invoke = lambda body: handle(service, body)
    if name == 'read_attachment':
        return invoke({'action': 'file', 'id': args['id']})
    if name == 'import_text':
        if not isinstance(args['text'], str) or not 0 < len(args['text']) <= 160000:
            raise ServiceError('请提供 1 至 160000 字的材料。')
        record = invoke({'action': 'upload', 'name': str(args['title'])[:150] + '.txt',
                         'content': base64.b64encode(args['text'].encode()).decode()})
        return {'imported': True, **({'id': record['id']} if service.config['aiReadNotes'] else {})}
    if name == 'propose_link':
        refs = args['refs']
        if not isinstance(refs, list) or not 2 <= len(refs) <= 20:
            raise ServiceError('请选择 2 至 20 个条文。')
        year = args.get('year', service.years[-1])
        ids = [invoke({'action': 'article', 'ref': ref, 'year': year})['unitId'] for ref in refs]
        if len(set(ids)) != len(ids):
            raise ServiceError('关联条文不能重复。')
        item = {k: args[k] for k in ('title', 'text', 'sourceText', 'excerpt')}
        item.update(kind='link', question=args.get('question', ''), methods=args.get('methods', []),
                    scope=dict(kind='articles', year=year, unitIds=ids))
        digest = hashlib.sha256(json.dumps(item, sort_keys=True).encode()).hexdigest()
        result = invoke(dict(action='propose', requestId='link-' + digest, proposals=[item],
                             assistant=args.get('assistant') or 'MCP AI助手'))
        return {'submitted': len(result['proposals']), 'status': '待本人审阅', 'reused': result['reused']}
    return mcp.perform(name, args, service.codex, invoke)


class Library:
    def __init__(self, home):
        self.home = home
        self.services = {}
        self.sessions = {}
        self.active = None
        self.ready = False
        self.lock = threading.RLock()

    def open(self, book_id, payload):
        self.ready = False
        self.active = None
        if book_id in NAMES:
            name = NAMES[book_id]
            codex = PACKS[name]
            path = HERE / 'codes' / name / codex['files']['history']
            book = {'codex': codex, 'history': json.loads(path.read_bytes())}
        elif re.fullmatch('mine-[0-9a-f]{24}', book_id) and payload['codex']['id'] == book_id:
            name = book_id
            book = payload
        else:
            raise ServiceError('无法识别当前法典。')
        if name in self.services and name == book_id and self.services[name].units != book['history']['units']:
            raise ServiceError('此自建法典的条文已更改，请先核对原文。')
        if name not in self.services:
            service = LocalService(HERE.parent, self.home / 'books' / name, export_dir=False, book=book)
            service.keys = {'ai': '', 'search': ''}
            service.shared_home = self.home
            self.services[name] = service
        self.active = name
        return {'token': self.services[name].token, 'bookId': book_id}

    def app(self, message):
        path, book_id = message['route'], message['book']
        body = message.get('body') or {}
        with self.lock:
            if path == 'session':
                return self.open(book_id, body)
            s = self.services.get(self.active)
            if not s or book_id != s.book_id or message.get('token') != s.token:
                raise ServiceError('当前法典已切换，请重新打开。')
            if path == 'ready':
                self.ready = True
                return True
        if path == 'assistant-status':
            with self.lock:
                clients = sorted({name for _, name in self.sessions.values()})
                return {'clients': clients, 'book': s.codex['short'], 'access': s.config['aiAccess'],
                        'notes': s.config['aiAccess'] != 'vault' and s.config['aiReadNotes']}
        if path == 'assistant-profiles':
            return connections.profiles()
        if path == 'assistant-configure':
            key, action = body.get('key'), body.get('action')
            result = connections.update(key, action)
            if action == 'disconnect':
                with self.lock:
                    self.sessions = {client: item for client, item in self.sessions.items() if item[0] != key}
            return result
        if path == 'assistant-check':
            return connections.diagnose()
        if path == 'status':
            return {**s.status(), 'defaultBackupDirectory': str(self.home.parent / '法典笔记备份' / self.active),
                    'agentProject': SERVER, 'nativeBook': s.book_id}
        if path == 'native-file':
            record, raw = s.attachment(body['id'])
            if hashlib.sha256(raw).hexdigest() != record['sha256']:
                raise ServiceError('本机附件校验失败。')
            return {**record, 'content': base64.b64encode(raw).decode()}
        if path == 'native-import':
            return import_file(s, body)
        if path == 'attachments':
            with s.lock:
                return copy.deepcopy(s.index)
        if path == 'proposals':
            with s.lock:
                return copy.deepcopy(s.proposals)
        operations = {'snapshot': s.save_snapshot, 'settings': s.settings, 'device-settings': s.save_device_settings,
                      'upload': s.upload, 'analyze': s.analyze, 'resolve': s.resolve,
                      'restore': lambda x: s.restore(x.get('name')), 'file-delete': lambda x: s.remove_file(x['id'])}
        if path in operations and 'body' in message:
            return operations[path](body)
        return {'snapshot': s.current_snapshot, 'backups': s.backups, 'backup': s.backup,
                'search': s.search, 'device-settings': s.device_settings, 'conflicts': lambda: []}[path]()

    def tool(self, name, args):
        if name not in {t['name'] for t in TOOLS} or not isinstance(args, dict):
            raise ServiceError('没有此工具，或参数格式不正确。')
        with self.lock:
            active = self.active if self.ready else None
            s = self.services.get(active)
            if name == 'list_codes':
                codes = []
                catalog = dict(PACKS)
                if s and active not in catalog and s.config['aiAccess'] != 'vault':
                    catalog[active] = s.codex
                for key, c in catalog.items():
                    entry = dict(name=key, short=c['short'], fullName=c['name'], open=key == active)
                    if key == active:
                        mode = s.config['aiAccess']
                        entry.update(access=mcp.LEVELS[mode], notesReadable=mode != 'vault' and s.config['aiReadNotes'])
                    codes.append(entry)
                return {'codes': codes, 'howToAsk': mcp.METHOD_NOTE, 'edition': EDITION}
            if not s:
                raise ServiceError(f'请先在 {EDITION}打开要使用的法典。')
            code = str(args.get('code') or '').strip(' 《》')
            if code and code not in (active, s.book_id, s.codex['short'], s.codex['name']):
                raise ServiceError(f'请先在 {EDITION}切换到指定的法典。')
            with s.lock:
                return agent_tool(s, name, args)


def assistant_packet(lib, peer, read, wait):
    try:
        packet = json.loads(read())
        name, args, profile = [*packet, ''] if len(packet) == 2 else packet
        connections.check_registration(profile)
        if name == '@presence':
            label = connections.PROFILES[profile][0] if profile else str(args.get('name', ''))[:64] or 'MCP 助手'
            with lib.lock:
                lib.sessions[peer] = (profile, label)
            try:
                wait()
            finally:
                with lib.lock:
                    lib.sessions.pop(peer, None)
            return
        result = {'result': lib.tool(name, args)}
    except (EOFError, ConnectionError):
        return
    except (ServiceError, mcp.Problem) as error:
        result = {'error': str(error)}
    except Exception:
        result = {'error': '参数无效或本机操作未完成。'}
    return json.dumps(result, ensure_ascii=False).encode()


class Assistant(socketserver.StreamRequestHandler):
    def handle(self):
        self.request.settimeout(10)
        def wait():
            self.request.settimeout(None)
            self.rfile.read(1)
        response = assistant_packet(self.server.library, self, lambda: self.rfile.readline(4 * 1024 * 1024), wait)
        if response:
            self.wfile.write(response + b'\n')


if not WINDOWS:
    class Server(socketserver.ThreadingUnixStreamServer):
        daemon_threads = True


class PipeServer:
    def __init__(self, path, library):
        from multiprocessing.connection import Listener
        import secrets
        self.library = library
        self.key = secrets.token_bytes(32)
        suffix = secrets.token_hex(16)
        self.pipe = Listener('\\\\.\\pipe\\fadian-' + suffix, family='AF_PIPE')
        write_json(path, {'id': suffix, 'key': self.key.hex()})

    def serve_forever(self):
        while True:
            try:
                peer = self.pipe.accept()
            except (OSError, TypeError):
                return
            threading.Thread(target=self.handle, args=(peer,), daemon=True).start()

    def handle(self, peer):
        from multiprocessing.connection import deliver_challenge, answer_challenge
        from multiprocessing import AuthenticationError
        with peer:
            try:
                deliver_challenge(peer, self.key)
                answer_challenge(peer, self.key)
                if not peer.poll(10):
                    return
                response = assistant_packet(self.library, peer, lambda: peer.recv_bytes(4194304),
                                            lambda: peer.recv_bytes(4096))
                if response:
                    peer.send_bytes(response)
            except (AuthenticationError, OSError, EOFError, ValueError):
                return

    def server_close(self):
        self.pipe.close()


def main():
    os.umask(0o077)
    home = storage()
    home.mkdir(parents=True, exist_ok=True, mode=0o700)
    guard = (home / 'app.lock').open('a+b')
    lib = Library(home)
    if WINDOWS:
        import msvcrt
        guard.seek(0)
        msvcrt.locking(guard.fileno(), msvcrt.LK_NBLCK, 1)
        path = home / 'agent.json'
        server = PipeServer(path, lib)
    else:
        import fcntl
        fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
        path = home / 'agent.sock'
        if path.is_socket():
            path.unlink()
        server = Server(str(path), Assistant)
        server.library = lib
    threading.Thread(target=server.serve_forever, daemon=True).start()
    output = threading.Lock()

    def answer(message):
        try:
            result = {'value': lib.app(message)}
        except ServiceError as e:
            result = {'error': str(e), 'status': e.status, 'data': e.data}
        except Exception:
            result = {'error': '本机操作失败，请检查书库格式、文件权限及磁盘空间。'}
        line = json.dumps(dict(result, id=message['id']), ensure_ascii=False).encode() + b'\n'
        with output:
            sys.stdout.buffer.write(line)
            sys.stdout.buffer.flush()

    def schedule():
        tick = threading.Event()
        while not tick.wait(10):
            with lib.lock:
                current = lib.services.get(lib.active) if lib.ready else None
            if current:
                current.tick()

    threading.Thread(target=schedule, daemon=True).start()
    try:
        for line in sys.stdin.buffer:
            message = json.loads(line)
            if message['route'] in ('analyze', 'search'):
                threading.Thread(target=answer, args=(message,), daemon=True).start()
            else:
                answer(message)
    finally:
        path.unlink(missing_ok=True)
        server.server_close()


if __name__ == '__main__':
    main()
