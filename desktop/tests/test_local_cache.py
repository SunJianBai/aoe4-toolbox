"""Local asset cache policy; does not create GUI windows or touch user settings."""
from pathlib import Path
import sys
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.request import urlopen
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from main import Handler,LOCAL_WEB_CACHE_FOLDER


class LocalCacheTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()
        cls.url=f'http://127.0.0.1:{cls.server.server_port}'
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown();cls.server.server_close();cls.thread.join()
    def headers(self,path):
        with urlopen(self.url+path) as response:
            response.read();return response.headers
    def test_app_code_and_data_are_not_cached(self):
        for path in ('/','/index.html','/desktop-bridge.js','/assets/toolbox-addons.css','/practice/catalog.json','/assets/toolbox-addons.css?v=next'):
            with self.subTest(path=path):self.assertIn('no-store',self.headers(path).get('Cache-Control',''))
    def test_unchanged_images_keep_normal_cache_policy(self):
        headers=self.headers('/toolbox-icon.png')
        self.assertIsNone(headers.get('Cache-Control'))
        self.assertIsNotNone(headers.get('Last-Modified'))
    def test_legacy_http_cache_is_not_reused(self):
        self.assertNotEqual(LOCAL_WEB_CACHE_FOLDER,'web-cache')
        source=(Path(__file__).resolve().parents[1]/'main.py').read_text(encoding='utf-8')
        self.assertIn("setPersistentStoragePath(str(DATA/'web-profile'))",source)


if __name__=='__main__':unittest.main()
