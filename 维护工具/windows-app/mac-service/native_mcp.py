"""Standard local MCP transport. The private socket only exposes the reviewed assistant tools."""
import json
import os
import threading
from pathlib import Path
import plistlib
import socket
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import mcp_server as mcp


def storage():
    info = plistlib.loads((HERE.parents[2] / 'Info.plist').read_bytes())
    bundle = info['CFBundleIdentifier']
    name = 'native' if bundle == 'cn.fadian.notes' else bundle
    return Path.home() / 'Library/Application Support/FadianNotes' / name


TOOLS = mcp.TOOLS + [
    mcp.tool('read_attachment', '读取任务指定的附件文字。须先允许读取笔记和材料。', {
        'code': mcp.CODE, 'id': {'type': 'string', 'description': '任务所附材料编号'}}, ['id']),
    mcp.tool('import_text', '协作模式下向材料库导入一份文字材料，保留来源标题。', {
        'code': mcp.CODE, 'title': {'type': 'string'}, 'text': {'type': 'string'}}, ['title', 'text']),
    mcp.tool('propose_link', '提交多个条文间的关联建议，等待使用者审阅。引文须逐字来自 sourceText。', {
        'code': mcp.CODE, 'year': mcp.YEAR, 'refs': {'type': 'array', 'items': mcp.REF, 'minItems': 2, 'maxItems': 20},
        **{k: v for k, v in mcp.TOOLS[-1]['inputSchema']['properties'].items() if k not in ('code', 'ref', 'year')}},
        ['refs', 'title', 'text', 'sourceText', 'excerpt']),
]


PROFILE = sys.argv[1] if __name__ == '__main__' and len(sys.argv) == 2 else ''
CLIENT = ''
watching = False


def presence():
    # The socket exists for as long as the client keeps its initialized stdio session.
    # On app restarts the same client can reconnect without a second handshake.
    while True:
        try:
            with socket.socket(socket.AF_UNIX) as session:
                session.connect(str(storage() / 'agent.sock'))
                session.sendall(json.dumps(['@presence', {'name': CLIENT}, PROFILE]).encode() + b'\n')
                session.recv(1)
        except OSError:
            pass
        threading.Event().wait(2)


def observe(message):
    global CLIENT, watching
    if watching or os.environ.get('FADIAN_DIAGNOSTIC') == '1':
        return
    method = message.get('method')
    params = message.get('params')
    if method == 'initialize' and isinstance(params, dict):
        info = params.get('clientInfo')
        name = info.get('name') if isinstance(info, dict) else ''
        CLIENT = ' '.join(name.split())[:64] if isinstance(name, str) else ''
    if method in ('notifications/initialized', 'tools/list', 'tools/call'):
        watching = True
        threading.Thread(target=presence, daemon=True).start()


def request(name, arguments):
    try:
        with socket.socket(socket.AF_UNIX) as client:
            client.settimeout(20)
            client.connect(str(storage() / 'agent.sock'))
            client.sendall(json.dumps([name, arguments, PROFILE], ensure_ascii=False).encode() + b'\n')
            with client.makefile('rb') as stream:
                reply = json.loads(stream.readline())
    except (OSError, ValueError):
        raise mcp.Problem('请先打开 Mac 原生版「法典笔记」，等本机服务连接后重试。')
    if 'error' in reply:
        raise mcp.Problem(reply['error'])
    return reply['result']


if __name__ == '__main__':
    mcp.main(request, TOOLS, 'fadian-mac', observe)
