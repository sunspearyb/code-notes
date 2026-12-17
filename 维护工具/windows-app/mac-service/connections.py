"""Manage only the named local MCP entry, from the app's private UI pipe."""
import copy
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

from local_service import ServiceError

HERE = Path(__file__).resolve().parent
WINDOWS = os.name == 'nt'
SERVER = 'fadian-windows' if WINDOWS else 'fadian-mac'
PROGRAM = (Path(os.environ.get('FADIAN_WINDOWS_EXE', HERE.parents[1]/'法典笔记.exe'))
           if WINDOWS else HERE.parents[2] / 'MacOS/fadian-notes')
# config file relative to the user's home, root key, conventional app names
PROFILES = {
    'codex': ('Codex', '.codex/config.toml', 'mcp_servers', ('Codex', 'ChatGPT')),
    'claude': ('Claude Desktop', 'Library/Application Support/Claude/claude_desktop_config.json', 'mcpServers', ('Claude',)),
    'cursor': ('Cursor', '.cursor/mcp.json', 'mcpServers', ('Cursor',)),
    'vscode': ('VS Code', 'Library/Application Support/Code/User/mcp.json', 'servers', ('Visual Studio Code',)),
    'workbuddy': ('WorkBuddy', '.workbuddy/mcp.json', 'mcpServers', ('WorkBuddy',)),
    'antigravity': ('Antigravity', '.gemini/config/mcp_config.json', 'mcpServers', ('Antigravity',)),
}
LEGACY_PATHS = {'workbuddy': '.workbuddy/.mcp.json', 'antigravity': '.gemini/antigravity/mcp_config.json'}
CONFLICT = f'已有其他同名配置或自定义选项。请在助手里核对 {SERVER}，原文件已保留。'


def location(key):
    if key not in PROFILES:
        raise ServiceError('请选择列表中的助手。')
    home = Path.home()
    path = home / PROFILES[key][1]
    if WINDOWS and key in ('claude', 'vscode'):
        roaming = Path(os.environ.get('APPDATA', home/'AppData/Roaming'))
        path = roaming / ('Claude/claude_desktop_config.json' if key == 'claude' else 'Code/User/mcp.json')
    if key == 'codex' and os.environ.get('CODEX_HOME'):
        base = Path(os.environ['CODEX_HOME'])
        if base.is_absolute():
            path = base / 'config.toml'
    if key in LEGACY_PATHS and not path.exists() and (home / LEGACY_PATHS[key]).is_file():
        path = home / LEGACY_PATHS[key]
    return path


def entry(key='', root=None):
    root = root or PROFILES[key][2]
    item = {'command': str(PROGRAM), 'args': ['--mcp'] + ([key] if key else [])}
    if root == 'servers':
        item['type'] = 'stdio'
    return item


def dumps(value):
    return json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False)


def toml(item):
    return f'[mcp_servers.{SERVER}]\ncommand = ' + dumps(item['command']) + '\nargs = ' + json.dumps(item['args']) + '\n'


def formats():
    return {'mcpServers': dumps({'mcpServers': {SERVER: entry(root='mcpServers')}}),
            'servers': dumps({'servers': {SERVER: entry(root='servers')}}),
            'toml': toml(entry(root='mcp_servers')), 'command': str(PROGRAM), 'args': '--mcp'}


def unique(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError('duplicate key')
    return obj


def parse(text, root):
    if root == 'mcp_servers':
        import tomllib
        doc = tomllib.loads(text)
    else:
        doc = json.loads(text or '{}', object_pairs_hook=unique)
    if not isinstance(doc, dict) or not isinstance(doc.get(root, {}), dict):
        raise ValueError('expected an object')
    return doc


def load(key):
    path = location(key)
    if path.is_symlink() or (path.exists() and (not path.is_file() or path.stat().st_size > 4194304)):
        raise ServiceError('配置文件有特殊格式、链接或过大。请使用通用配置。')
    raw = path.read_bytes() if path.exists() else None
    text = (raw or b'').decode('utf-8-sig')
    root = PROFILES[key][2]
    doc = parse(text, root)
    group = doc.get(root, {})
    old = group.get(SERVER)
    if SERVER not in group:
        state = 'new'
    elif old == entry(key):
        state = 'configured'
    elif not WINDOWS and old == {'command': '/usr/bin/python3', 'args': ['-I', '-B', str(HERE/'native_mcp.py')]}:
        state = 'legacy'
    elif old == entry(root=root):
        state = 'manual'
    else:
        raise ServiceError(CONFLICT)
    return path, raw, text, doc, state


def info(key):
    title, _, _, apps = PROFILES[key]
    path = location(key)
    result = {'key': key, 'title': title, 'path': str(path)}
    try:
        if WINDOWS:
            programs = Path(os.environ.get('LOCALAPPDATA', Path.home()/'AppData/Local')) / 'Programs'
            result['detected'] = path.is_file() or any((base/app).is_dir() for app in apps
                for base in (programs, Path(os.environ.get('ProgramFiles', 'C:/Program Files'))))
        else:
            result['detected'] = path.is_file() or any((folder/(app+'.app')).is_dir()
                for app in apps for folder in (Path('/Applications'), Path.home()/'Applications'))
        result['state'] = load(key)[-1] if path.exists() or path.is_symlink() else 'new'
    except (OSError, ValueError, ImportError, RecursionError, ServiceError) as exc:
        result.update(state='blocked', reason=str(exc) if isinstance(exc, ServiceError) else
                      '无法安全读取此配置，请用通用配置手动添加。')
    return result


def profiles():
    return dict(clients=[info(k) for k in PROFILES], formats=formats())


def check_registration(key):
    if key and (key not in PROFILES or info(key)['state'] != 'configured'):
        raise ServiceError('本次接入已解除或配置已更改，请在法典笔记中重新接入。')


def rewrite_toml(text, remove_old, item):
    # Modify only a standalone table. Reject edits that would touch other settings.
    if remove_old:
        match = re.search(rf'(?m)^[ \t]*\[mcp_servers\.{re.escape(SERVER)}\][ \t]*\r?$', text)
        if not match:
            raise ServiceError(CONFLICT)
        tail = text[match.end():]
        next_table = re.search(r'(?m)^[ \t]*\[', tail)
        stop = next_table.start() if next_table else len(tail)
        keep = ''.join(line for line in tail[:stop].splitlines(keepends=True) if line.lstrip().startswith('#'))
        text = text[:match.start()] + keep + tail[stop:]
    if item:
        text += ('' if not text or text.endswith('\n') else '\n') + toml(item)
    return text


def update(key, action):
    if not isinstance(key, str) or action not in ('connect', 'disconnect'):
        raise ServiceError('操作无效。')
    try:
        path, raw, text, doc, state = load(key)
        add = action == 'connect'
        if add and 'AppTranslocation' in PROGRAM.parts:
            raise ServiceError('请先退出应用，将法典笔记移到「应用程序」再打开，以免路径失效。')
        if state == 'manual':
            raise ServiceError('此项由助手手动配置，请在助手中管理。')
        if (add and state == 'configured') or (not add and state == 'new'):
            return info(key)
        root = PROFILES[key][2]
        target = copy.deepcopy(doc)
        group = target.setdefault(root, {})
        if add:
            group[SERVER] = entry(key)
        else:
            del group[SERVER]
            if not group and root == 'mcp_servers':
                target.pop(root)
        if root == 'mcp_servers':
            output = rewrite_toml(text, state != 'new', group.get(SERVER))
        else:
            output = dumps(target) + '\n'
        check = parse(output, root)
        if root == 'mcp_servers' and check.get(root) == {} and root not in target:
            del check[root]
        if check != target:
            raise ServiceError(CONFLICT)
        path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        # On Windows a still-open NamedTemporaryFile cannot be moved over the destination.
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
            tmp = Path(temp.name)
        try:
            with tmp.open('wb') as staged:
                staged.write(output.encode('utf-8'))
                staged.flush()
                os.fsync(staged.fileno())
            if path.is_symlink() or (path.read_bytes() if path.exists() else None) != raw:
                raise ServiceError('助手刚修改了配置，请重新打开接入窗口后再试。')
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)
        return info(key)
    except (OSError, ValueError, ImportError, RecursionError):
        raise ServiceError('无法安全更新配置。请检查文件格式和权限，或选用通用配置。')


def diagnose():
    # Real executable -> stdio -> private socket. No note, credential or write access.
    methods = [('initialize', {'protocolVersion': '2025-06-18', 'clientInfo': {'name': 'self-check', 'version': '1'}, 'capabilities': {}}),
               ('notifications/initialized', {}), ('tools/list', {}),
               ('tools/call', {'name': 'list_codes', 'arguments': {}})]
    data = ''.join(json.dumps(dict(jsonrpc='2.0', method=name, params=params, **({} if i == 1 else {'id': i})))+'\n'
                   for i, (name, params) in enumerate(methods))
    try:
        proc = subprocess.run([PROGRAM, '--mcp'], input=data, text=True, encoding='utf-8', capture_output=True,
                              creationflags=subprocess.CREATE_NO_WINDOW if WINDOWS else 0,
                              env={**os.environ, 'FADIAN_DIAGNOSTIC': '1'}, timeout=10, check=True)
        init, tools, reply = [json.loads(line)['result'] for line in proc.stdout.splitlines()]
        if (init['serverInfo']['name'] == SERVER and 'list_codes' in [t['name'] for t in tools['tools']]
                and not reply['isError'] and 'codes' in json.loads(reply['content'][0]['text'])):
            return {'count': len(tools['tools'])}
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, IndexError, TypeError):
        pass
    raise ServiceError('未能从 MCP 读取书库列表，请重新打开完整安装的法典笔记。')
