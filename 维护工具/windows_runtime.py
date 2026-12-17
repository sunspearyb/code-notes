"""Bundle the official x64 embeddable Python in the Windows folder, never the builder's interpreter."""
import hashlib
from pathlib import Path
import os
import zipfile

# https://www.python.org/downloads/release/python-31312/ (Windows embeddable package, 64-bit)
URL = 'https://www.python.org/ftp/python/3.13.12/python-3.13.12-embed-amd64.zip'
SHA256 = '76f238f606250c87c6beac75dccd35ee99070a13490555936abb6cb64ecce3d0'


def bundle_windows_runtime(directory):
    bundle = Path(os.environ.get('FADIAN_WINDOWS_PYTHON', URL.rsplit('/', 1)[-1]))
    if not bundle.is_file() or hashlib.sha256(bundle.read_bytes()).hexdigest() != SHA256:
        raise ValueError('请将 FADIAN_WINDOWS_PYTHON 指向校验匹配的官方运行环境 ' + URL)
    with zipfile.ZipFile(bundle) as z:
        z.extractall(directory)
    # Isolated mode, with no current directory, user site or system interpreter on sys.path.
    (directory/'python313._pth').write_bytes(b'python313.zip\r\n.\r\n..\\demo\r\n')


def removal_list(directory, target):
    # Enumerate only files in this build. Never recursively remove an install directory.
    names = sorted(directory.rglob('*'), reverse=True) + [directory]
    commands = []
    for file in names:
        rel = file.relative_to(directory.parent).as_posix().replace('/', '\\')
        if any(x in rel for x in '"$\r\n'):
            raise ValueError('安装文件名不受支持')
        commands.append(('RMDir' if file.is_dir() else 'Delete') + ' "$INSTDIR\\' + rel + '"')
    target.write_text('\n'.join(commands) + '\n', encoding='utf-8-sig')
