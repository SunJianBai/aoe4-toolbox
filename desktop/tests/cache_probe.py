"""Warm-cache integration regression, using real Qt pages and the production headers.

No windows, game input or hotkeys. It deliberately caches an old stylesheet,
then verifies cache-directory migration and subsequent no-store asset updates.
"""
import json
import faulthandler
from pathlib import Path
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse

ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
import main as desktop
from PyQt6.QtCore import QUrl,QTimer,Qt
from PyQt6.QtWidgets import QApplication
from PyQt6.QtWebEngineCore import QWebEnginePage,QWebEngineProfile

folder=Path(tempfile.mkdtemp(prefix='cache-probe-',dir=ROOT/'data'))
crash=(folder/'native-crash.log').open('w');faulthandler.enable(crash)
def exception_hook(kind,value,traceback):
    import traceback as tb
    tb.print_exception(kind,value,traceback,file=crash);crash.flush()
    tb.print_exception(kind,value,traceback)
sys.excepthook=exception_hook
state={'css':'#root{background:rgb(13,16,22)}','new_headers':False,'css_requests':0}
class FixtureHandler(desktop.Handler):
    def do_GET(self):
        css=urlparse(self.path).path.endswith('.css')
        payload=(state['css'] if css else '<html><head><link rel="stylesheet" href="/assets/toolbox-addons.css"></head><body><div id="root">cache regression</div></body></html>').encode()
        self.send_response(200);self.send_header('Content-Type','text/css' if css else 'text/html')
        if css:
            self.send_header('Last-Modified','Mon, 01 Jan 2024 00:00:00 GMT')
            if not state['new_headers']:self.send_header('Cache-Control','public, max-age=3600')
        else:self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload)
        if css:state['css_requests']+=1
    def end_headers(self):
        if state['new_headers']:desktop.Handler.end_headers(self)
        else:SimpleHTTPRequestHandler.end_headers(self)

server=ThreadingHTTPServer(('127.0.0.1',0),FixtureHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts)
print('CACHE PROBE '+str(folder),flush=True)
app=QApplication(sys.argv)
app.setQuitOnLastWindowClosed(False)
profiles=[];pages=[];results=[]
def profile(name,cache):
    result=QWebEngineProfile(name,app);result.setPersistentStoragePath(str(folder/name))
    result.setCachePath(str(folder/cache));profiles.append(result);return result
old=profile('old','web-cache')
new=profile('new',desktop.LOCAL_WEB_CACHE_FOLDER)
def load(profile,stage,done):
    page=QWebEnginePage(profile,app);pages.append(page)
    def loaded(ok):
        if not ok:raise RuntimeError('fixture failed to load')
        def captured(color):
            results.append(dict(stage=stage,root=color,css_requests=state['css_requests']));done()
        page.runJavaScript('getComputedStyle(document.querySelector("#root")).backgroundColor',captured)
    page.loadFinished.connect(loaded)
    page.setUrl(QUrl(f'http://127.0.0.1:{server.server_port}/?stage={stage}'))
def first():
    state['css']='#root{background:transparent}'
    load(old,'warm-old-cache',second)
def second():
    state['new_headers']=True
    load(new,'after-migration',third)
def third():
    state['css']='#root{background:rgb(20,40,60)}'
    load(new,'after-next-update',finish)
def finish():
    passed=(results[1]['root']=='rgb(13, 16, 22)' and
            results[2]['root']=='rgba(0, 0, 0, 0)' and
            results[3]['root']=='rgb(20, 40, 60)' and
            results[3]['css_requests']==3)
    report=dict(passed=passed,results=results,folder=str(folder))
    (folder/'result.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report),flush=True);app.exit(0 if passed else 2)
load(old,'prime',first)
QTimer.singleShot(20000,lambda:app.exit(3))
code=app.exec();server.shutdown()
raise SystemExit(code)
