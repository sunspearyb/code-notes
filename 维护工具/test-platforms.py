"""Regression checks for Android asset names and every generated web menu target.

Run after demo/build.py: python3 维护工具/test-platforms.py [pure-source-folder]
No Android SDK, signing key, browser, or personal data required.
"""
import importlib.util
import json
from html import unescape
from pathlib import Path
import os
import re
import struct
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
import zipfile

sys.dont_write_bytecode = True
ROOT = Path(sys.argv.pop(1)).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
edition_spec = importlib.util.spec_from_file_location('package_edition', ROOT / 'demo/edition.py')
edition = importlib.util.module_from_spec(edition_spec)
edition_spec.loader.exec_module(edition)
PACKS = edition.pack_names()
spec = importlib.util.spec_from_file_location('editions', Path(__file__).with_name('制作各终端版本.py'))
editions = importlib.util.module_from_spec(spec)
spec.loader.exec_module(editions)


class PlatformTests(unittest.TestCase):
    def test_android_lambda_compiler_path(self):
        with tempfile.TemporaryDirectory() as tmp:
            tools = Path(tmp) / 'Build Tools'
            tools.mkdir()
            sdk = Path(tmp) / 'android.jar'
            stubs = tools / 'core-lambda-stubs.jar'
            with self.assertRaisesRegex(FileNotFoundError, 'core-lambda-stubs'):
                editions.android.javac_bootclasspath(tools, sdk)
            stubs.touch()
            self.assertEqual(editions.android.javac_bootclasspath(tools, sdk).split(os.pathsep),
                             [str(stubs), str(sdk)])

    def test_android_upgrade_sequence(self):
        import datetime as dt
        code = editions.android.android_version_code
        t = dt.datetime(2026, 12, 13, 1, 0, tzinfo=dt.timezone.utc)
        self.assertGreater(code(t), 26111218)
        self.assertEqual(code(t.astimezone(dt.timezone(dt.timedelta(hours=8)))), code(t))
        self.assertEqual(code(t+dt.timedelta(seconds=1), code(t)), code(t)+1)
        for prev in (code(t), code(t)+10000):
            with self.assertRaises(ValueError):
                code(t, prev)
        with self.assertRaises(ValueError):
            code(t.replace(year=2090))

    def test_android_local_only_and_explicit_file_and_share_actions(self):
        manifest = ET.fromstring(editions.android.MANIFEST)
        self.assertEqual([e.get('{http://schemas.android.com/apk/res/android}name') for e in manifest.findall('uses-permission')],
                         ['android.permission.INTERNET'])
        self.assertEqual(manifest.find('application').get('{http://schemas.android.com/apk/res/android}usesCleartextTraffic'), 'false')
        self.assertIn('mobile.navigating()', editions.android.JAVA)
        self.assertEqual(manifest.find('application').get('{http://schemas.android.com/apk/res/android}allowBackup'), 'false')
        src = editions.android.JAVA
        for item in ('@JavascriptInterface public void shareText', 'Intent.ACTION_SEND', 'Intent.EXTRA_TEXT', 'Intent.ACTION_SENDTO', 'mailto:codesnote@163.com',
                     'Intent.createChooser(send,', 'Intent.ACTION_CREATE_DOCUMENT', 'MediaStore.MediaColumns.IS_PENDING',
                     'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                     'HOST.equals(u.getAuthority())', 'setAllowFileAccess(false)'):
            self.assertIn(item, src)
        self.assertNotIn('setPackage("com.tencent', src)

    def test_android_aapt_utf8_names_survive_dex(self):
        with tempfile.TemporaryDirectory() as tmp:
            apk, dex = Path(tmp) / 'base.apk', Path(tmp) / 'classes.dex'
            expected = {'assets/index.html': b'home', **{
                'assets/' + edition.page_name(name): name.encode('utf-8') for name in PACKS}}
            with zipfile.ZipFile(apk, 'w', zipfile.ZIP_DEFLATED) as archive:
                for name, data in expected.items():
                    archive.writestr(name, data)
            # Reproduce AAPT's valid UTF-8 bytes without its UTF-8 flag.
            raw = bytearray(apk.read_bytes())
            with zipfile.ZipFile(apk) as archive:
                for info in archive.infolist():
                    struct.pack_into('<H', raw, info.header_offset + 6, info.flag_bits & ~0x800)
                offset = archive.start_dir
                for _ in archive.infolist():
                    flags = struct.unpack_from('<H', raw, offset + 8)[0]
                    struct.pack_into('<H', raw, offset + 8, flags & ~0x800)
                    name_len, extra_len, comment_len = struct.unpack_from('<HHH', raw, offset + 28)
                    offset += 46 + name_len + extra_len + comment_len
            apk.write_bytes(raw)
            dex.write_bytes(b'dex-test')
            editions.android.append_dex(apk, dex)
            with zipfile.ZipFile(apk) as archive:
                self.assertIsNone(archive.testzip())
                for name, data in expected.items():
                    self.assertEqual(archive.read(name), data)
                self.assertEqual(archive.read('classes.dex'), b'dex-test')

    def check_routes(self, folder):
        pages = list(folder.rglob('index.html'))
        self.assertEqual(len(pages), len(PACKS))
        for page in pages:
            html = page.read_text(encoding='utf-8')
            routes = json.loads(unescape(re.search(r'<meta name="fadian-web-routes" content="(.*?)">', html)[1]))
            self.assertEqual(set(routes), {edition.load_codex(name)['id'] for name in PACKS})
            for code_id, href in routes.items():
                target = (page.parent / href).resolve()
                self.assertTrue(target.is_relative_to(folder.resolve()))
                data = json.loads(re.search(r'<script id="content-data" type="application/json">(.*?)</script>', target.read_text(encoding='utf-8'), re.S)[1])
                self.assertEqual(data['codex']['id'], code_id)

    def test_standalone_web_archives_have_all_destinations(self):
        with tempfile.TemporaryDirectory() as tmp:
            original = editions.DIST
            try:
                editions.DIST = Path(tmp)
                for name in PACKS:
                    pack = editions.Pack(ROOT, name)
                    folder, archive = editions.make_web(pack.page, 'regression', pack)
                    self.check_routes(folder)
                    extracted = Path(tmp) / ('unzipped-' + name)
                    with zipfile.ZipFile(archive) as z:
                        z.extractall(extracted)
                    self.check_routes(extracted / folder.name)
            finally:
                editions.DIST = original

    def test_hosted_urls_remain_unchanged(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for name in PACKS:
                pack = editions.Pack(ROOT, name)
                editions.make_web(pack.page, 'regression', pack, folder)
            for path in [str(Path(editions.Pack(ROOT, name).web) / 'index.html') for name in PACKS]:
                self.assertTrue((folder / path).is_file())
            self.check_routes(folder)


if __name__ == '__main__':
    unittest.main()
