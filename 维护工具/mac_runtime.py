"""Build-time only. Run python3 维护工具/mac_runtime.py to prepare the offline Mac runtime."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import zipfile

ROOT = Path(os.environ.get('FADIAN_MAC_RUNTIME', Path.home() / 'Library/Caches/fadian-mac/runtime-20260718'))
TARGETS = {
    'cpython-3.12.13-macos-aarch64-none': 'f1c4ad59c4adf1e5dfb5e9f558f7b95e4d7a62387d4bb4572fcf84f42648fee3',
    'cpython-3.12.13-macos-x86_64-none': 'd711c1587f2c7e8e4f549ed998802c447b58e379d79562992f4650ef5eed34f3',
}
LICENSE_URL = 'https://codeload.github.com/astral-sh/python-build-standalone/zip/refs/tags/20260718'


def prepare():
    ROOT.mkdir(parents=True, exist_ok=True)
    subprocess.run(['uv', 'python', 'install', '--no-bin', '--install-dir', ROOT/'python', *TARGETS], check=True)
    subprocess.run(['curl', '-fsSL', LICENSE_URL, '-o', ROOT/'pbs.zip'], check=True)


def bundle_runtime(app):
    runtimes = [ROOT / 'python' / name for name in TARGETS]
    binaries = [p/'bin/python3.12' for p in runtimes]
    for p, digest in zip(binaries, TARGETS.values()):
        if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest() != digest:
            raise SystemExit('缺少匹配的 Mac 运行环境。请先用 uv 准备 20260718 版 CPython，运行 python3 维护工具/mac_runtime.py。')
    target = app/'Contents/Resources/AI/runtime'
    for folder in ('bin', 'lib', 'licenses'):
        (target / folder).mkdir(parents=True, exist_ok=True)
    python = target / 'bin/python3'
    subprocess.run(['lipo', '-create', *binaries, '-output', python], check=True)
    subprocess.run(['lipo', python, '-verify_arch', 'arm64', 'x86_64'], check=True)
    subprocess.run(['codesign', '--force', '--sign', '-', python], check=True)
    lib = runtimes[0] / 'lib/python3.12'
    # Both architectures have the required C extensions statically linked.
    omit = {'site-packages', 'ensurepip', 'idlelib', 'tkinter', 'turtledemo', 'lib2to3', 'venv', 'lib-dynload'}
    with zipfile.ZipFile(target / 'lib/python312.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for path in sorted(lib.rglob('*.py')):
            name = path.relative_to(lib)
            if name.parts[0] not in omit and not name.name.startswith('_sysconfigdata_'):
                z.write(path, name)
    extensions = target / 'lib/python3.12/lib-dynload'
    extensions.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(lib / 'LICENSE.txt', extensions / 'Python-LICENSE.txt')
    with zipfile.ZipFile(ROOT/'pbs.zip') as z:
        for name in z.namelist():
            if name.startswith('python-build-standalone-20260718/LICENSE'):
                (target / 'licenses' / Path(name).name).write_bytes(z.read(name))
    if not (target / 'licenses/LICENSE.openssl-3.txt').exists():
        raise ValueError('缺少随附的许可文本。')
    subprocess.run([python, '-IBS', '-c', 'import ssl,urllib.request,sqlite3,tomllib,socketserver,subprocess,zipfile'], check=True)


if __name__ == '__main__':
    prepare()
