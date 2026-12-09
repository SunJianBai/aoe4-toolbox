from __future__ import annotations

import base64
import ctypes
import hashlib
import json
import logging
import os
import re
import sys
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from rendering import configure_rendering
from overlay_geometry import reachable_geometry
# Both graphics backends must be selected before Qt creates any scene or view.
RENDERING_CONFIG = configure_rendering()

from PyQt6.QtCore import QObject, QTimer, QUrl, Qt, pyqtSignal, pyqtSlot, QStandardPaths
from PyQt6.QtGui import QColor, QDesktopServices, QIcon
from PyQt6.QtWidgets import QApplication, QFileDialog, QMessageBox
from PyQt6.QtWebChannel import QWebChannel
from PyQt6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile, QWebEngineScript, QWebEngineSettings
from PyQt6.QtWebEngineWidgets import QWebEngineView
from training import TrainingService
from game_state import parse_state
from overlay_runtime import OverlayStore, native_move, native_resize, set_passthrough
from legacy.aoevillager.hotkeys import GlobalHotkeyManager, parse_hotkey

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
DATA = ROOT / 'data'
ICON_PATH = ROOT / 'legacy/assets/aoevillager.ico'
# One-time HTTP-cache migration. The web-profile directory (saved builds,
# preferences and localStorage) deliberately does not change.
LOCAL_WEB_CACHE_FOLDER = 'web-cache-v2'
DEFAULT_HOTKEYS = dict(zip(['prev','next','toggle','reset','interactive','visibility','mode','opacity','closeOverlay'],
                         [f'Shift+F{i}' for i in range(1,10)]))
DEFAULT_HOTKEYS['trainingToggle'] = 'F6'


def atomic_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + '.' + uuid.uuid4().hex + '.tmp')
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding='utf-8')
    temp.replace(path)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def log_message(self, *_):
        pass

    def end_headers(self):
        # Recovered/patched assets retain their original filenames. Without an
        # explicit policy Chromium can keep old CSS/JS across application restarts.
        path=urlparse(self.path).path
        if path=='/' or Path(path).suffix.lower() in ('.html','.js','.css','.json'):
            self.send_header('Cache-Control','no-store, max-age=0')
            self.send_header('Pragma','no-cache')
        super().end_headers()


class Bridge(QObject):
    response = pyqtSignal(str, str)
    event = pyqtSignal(str, str)

    def __init__(self, host, window):
        super().__init__(window)
        self.host, self.window = host, window

    @pyqtSlot(str, str, str)
    def request(self, rid, command, payload):
        try:
            args = json.loads(payload)
            if command in ('remote_fetch', 'remote_fetch_binary'):
                self.host.pool.submit(self.remote, rid, command, args)
            else:
                self.response.emit(rid, json.dumps({'value': self.host.dispatch(self.window, command, args)}, ensure_ascii=False))
        except Exception as exc:
            logging.exception('Bridge command %s', command)
            self.response.emit(rid, json.dumps({'error': str(exc)}, ensure_ascii=False))

    def remote(self, rid, command, args):
        try:
            result = self.host.remote(command, args)
            self.response.emit(rid, json.dumps({'value': result}, ensure_ascii=False))
        except Exception as exc:
            self.response.emit(rid, json.dumps({'error': str(exc)}, ensure_ascii=False))


class Page(QWebEnginePage):
    def acceptNavigationRequest(self, url, navigation_type, is_main_frame):
        origin=QUrl(self.parent().host.url)
        if is_main_frame and url.scheme() in ('http','https') and (
            url.host() != origin.host() or url.port() != origin.port()
        ):
            QDesktopServices.openUrl(url)
            return False
        return super().acceptNavigationRequest(url, navigation_type, is_main_frame)

    def javaScriptConsoleMessage(self, level, message, line, source):
        logging.info('JS %s:%s %s', source.rsplit('/',1)[-1], line, message)


class Window(QWebEngineView):
    def __init__(self, host, label, route='/'):
        super().__init__()
        self.host, self.label = host, label
        kind={'overlay':'flow','matchup':'matchup'}.get(label)
        config=host.overlays.get(kind) if kind else None
        self.interactive = not config['locked'] if config else True
        self.hotspot = False
        self.rects = []
        self.content_ready = label!='matchup'
        flags = Qt.WindowType.Window | Qt.WindowType.FramelessWindowHint
        if label != 'main':
            flags = Qt.WindowType.Tool | Qt.WindowType.FramelessWindowHint | Qt.WindowType.WindowStaysOnTopHint
        self.setWindowFlags(flags)
        if label in ('overlay','matchup'):
            # A single top-level web surface. There is no QWidget/QPainter
            # background underneath the WebEngine composited surface anymore.
            self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
            self.setStyleSheet('background: transparent;')
        self.setWindowTitle('帝国时代 4 工具箱 · 流程' if label=='overlay' else '帝国时代 4 工具箱')
        self.setWindowIcon(QIcon(str(ICON_PATH)))
        # A webpage favicon must never replace the desktop application's icon.
        self.iconChanged.connect(lambda _:self.setWindowIcon(QIcon(str(ICON_PATH))))
        self.resize(1280, 860) if label == 'main' else self.resize(480, 260)
        self.setMinimumSize(680,500) if label == 'main' else self.setMinimumSize(80,24) if label=='matchup' else self.setMinimumSize(260,100)
        self.setPage(Page(host.profile, self))
        if label in ('overlay','matchup'):
            # Chromium's native background setter can fatal-CHECK on intermediate
            # alpha values. Keep its surface transparent for its entire lifetime.
            self.page().setBackgroundColor(QColor(0,0,0,0))
            if label=='overlay':self.apply_appearance(config)
        else:
            self.page().setBackgroundColor(QColor('#10131b') if label=='main' else QColor('#0d1016'))
        if config:
            self.setGeometry(config['x'],config['y'],config['width'],config['height'])
            if label != 'overlay':self.setWindowOpacity(config['opacity']/100)
        self.page().settings().setAttribute(QWebEngineSettings.WebAttribute.JavascriptCanOpenWindows, True)
        self.bridge = Bridge(host, self)
        self.channel = QWebChannel(self.page())
        self.channel.registerObject('desktop', self.bridge)
        self.page().setWebChannel(self.channel)
        script = QWebEngineScript()
        script.setName('window identity')
        script.setInjectionPoint(QWebEngineScript.InjectionPoint.DocumentCreation)
        script.setWorldId(QWebEngineScript.ScriptWorldId.MainWorld)
        script.setSourceCode('window.__BOX_LABEL__='+json.dumps(label)+';window.__BOX_OVERLAY_SETTINGS__='+json.dumps(config)+';')
        self.page().scripts().insert(script)
        self.page().newWindowRequested.connect(lambda request: QDesktopServices.openUrl(request.requestedUrl()))
        self.setUrl(QUrl(host.url + '/#' + route))

    def emit(self, name, value):
        self.bridge.event.emit(name, json.dumps(value, ensure_ascii=False))

    def apply_appearance(self, config):
        # Only CSS alpha is mutable. Never feed a partial alpha to the native
        # QWebEnginePage background API, including during live slider changes.
        values=(config['backgroundOpacity']/100,config['textOpacity']/100)
        if getattr(self,'_flow_appearance',None)==values:return
        self._flow_appearance=values
        self.page().runJavaScript('(()=>{const r=document.documentElement;if(!r)return;'
            'const a='+json.dumps(values)+';r.style.setProperty("--flow-background-opacity",a[0]);'
            'r.style.setProperty("--flow-text-opacity",a[1]);})()')

    def closeEvent(self, event):
        if self.label == 'main':
            self.host.shutdown()
        super().closeEvent(event)

    def moveEvent(self,event):
        super().moveEvent(event)
        if hasattr(self,'host'):self.host.queue_overlay_geometry(self.label)

    def resizeEvent(self,event):
        super().resizeEvent(event)
        if hasattr(self,'host'):self.host.queue_overlay_geometry(self.label)


class Host(QObject):
    def __init__(self, app, port=58435):
        super().__init__()
        self.app = app
        self.stopping = False
        DATA.mkdir(exist_ok=True)
        self.pool = ThreadPoolExecutor(max_workers=6, thread_name_prefix='box-network')
        self.stats_urls = set()
        self.server = ThreadingHTTPServer(('127.0.0.1',port), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.server.server_port}'
        self.profile = QWebEngineProfile('Age4GameBox-Merged', self)
        self.profile.setPersistentStoragePath(str(DATA/'web-profile'))
        self.profile.setCachePath(str(DATA/LOCAL_WEB_CACHE_FOLDER))
        self.profile.setPersistentCookiesPolicy(QWebEngineProfile.PersistentCookiesPolicy.NoPersistentCookies)
        self.profile.downloadRequested.connect(self.download)
        self.windows = {}
        self.overlays=OverlayStore(DATA)
        self.geometry_timers={}
        self.safe_preview = '--safe-preview' in sys.argv
        self.training = TrainingService(DATA, self.overlays, enable_hotkeys=not self.safe_preview)
        self.training.overlay.geometry_changed.connect(lambda:self.queue_overlay_geometry('training'))
        self.overlays.changed.connect(self.overlay_changed)
        QTimer.singleShot(0,lambda:self.queue_overlay_geometry('training'))
        self.training.changed.connect(lambda s: self.broadcast('box:training',s))
        self.hotkeys = dict(DEFAULT_HOTKEYS)
        self.hotkeys['trainingToggle'] = self.training.store.values.toggle_hotkey
        config = DATA/'hotkeys.json'
        if config.exists():
            saved=json.loads(config.read_text(encoding='utf-8'))
            self.hotkeys.update({key:value for key,value in saved.items() if key in DEFAULT_HOTKEYS})
        self.training.set_hotkey(self.hotkeys['trainingToggle'])
        self.key_managers = []
        if not self.safe_preview:
            self.register_hotkeys()
        self.last_start = 0
        self.last_paused = False
        self.match = {'found':False, 'startedAt':0, 'paused':False, 'elapsedMs':0}
        self.roster = {'ok':True,'inGame':False,'phase':'idle','players':[]}
        self.timer = QTimer(self)
        self.timer.timeout.connect(self.poll_match)
        self.timer.start(2000)
        self.hit_timer = QTimer(self)
        self.hit_timer.timeout.connect(self.update_hit_testing)
        self.hit_timer.start(50)
        route = sys.argv[sys.argv.index('--route')+1] if '--route' in sys.argv else '/'
        self.main = self.open_window('main',route)
        self.app.screenRemoved.connect(lambda _:QTimer.singleShot(0,self.recover_overlay_positions))

    def download(self, request):
        filename, _ = QFileDialog.getSaveFileName(self.main, '保存文件', request.downloadFileName())
        if filename:
            request.setDownloadDirectory(str(Path(filename).parent))
            request.setDownloadFileName(Path(filename).name)
            request.accept()
        else:
            request.cancel()

    def open_window(self, label, route):
        kind={'overlay':'flow','matchup':'matchup'}.get(label)
        if kind:self.ensure_overlay_reachable(kind)
        window = self.windows.get(label)
        if window is None:
            window = Window(self,label,route)
            self.windows[label]=window
        else:
            desired=QUrl(self.url+'/#'+route)
            if window.url()!=desired:window.setUrl(desired)
        if label=='matchup' and not window.content_ready:set_passthrough(window,True)
        window.showNormal() if window.isMinimized() else window.show()
        window.raise_()
        return window

    def ensure_overlay_reachable(self,kind):
        config=self.overlays.get(kind)
        rect=tuple(config[key] for key in ('x','y','width','height'))
        screens=[screen.availableGeometry().getRect() for screen in self.app.screens()]
        main=getattr(self,'main',None)
        preferred=main.screen() if main else self.app.primaryScreen()
        preferred=preferred.availableGeometry().getRect() if preferred else None
        corrected=reachable_geometry(rect,screens,preferred)
        if corrected!=rect:
            logging.info('Recover off-screen %s overlay: %s -> %s',kind,rect,corrected)
            self.overlays.update(kind,dict(zip(('x','y','width','height'),corrected)))

    def recover_overlay_positions(self):
        if self.stopping:return
        for kind in ('flow','matchup'):
            if self.overlay_window(kind):self.ensure_overlay_reachable(kind)

    def overlay_window(self,kind):
        return self.training.overlay if kind=='training' else self.windows.get({'flow':'overlay','matchup':'matchup'}[kind])

    def queue_overlay_geometry(self,label):
        if not hasattr(self,'geometry_timers') or self.stopping:return
        kind={'overlay':'flow','matchup':'matchup','training':'training'}.get(label)
        if not kind:return
        if kind not in self.geometry_timers:
            timer=QTimer(self);timer.setSingleShot(True)
            timer.timeout.connect(lambda k=kind:self.save_overlay_geometry(k));self.geometry_timers[kind]=timer
        self.geometry_timers[kind].start(180)

    def save_overlay_geometry(self,kind):
        window=self.overlay_window(kind)
        if window:
            patch=dict(x=window.x(),y=window.y())
            # Matchup dimensions belong to the card's content-fit report, not
            # a user-resized viewport. Preserve its configured expanded width.
            if kind!='matchup':patch.update(width=window.width(),height=window.height())
            self.overlays.update(kind,patch)

    def overlay_changed(self,kind,c):
        window=self.overlay_window(kind)
        if window:
            if kind=='training':
                window.apply(c)
                window.set_status(self.training.engine.is_running,self.training.store.values.mode,self.training.store.values.toggle_hotkey)
            else:
                window.interactive=not c['locked']
                if kind=='matchup':window.move(c['x'],c['y'])
                else:window.setGeometry(c['x'],c['y'],c['width'],c['height'])
                if kind=='flow':window.apply_appearance(c)
                elif abs(window.windowOpacity()-c['opacity']/100)>.001:window.setWindowOpacity(c['opacity']/100)
                window.setVisible(c['visible'])
        self.broadcast('box:overlay-settings',dict(kind=kind,settings=c))
        if kind=='training':self.training.publish()

    def broadcast(self, event, value):
        for w in self.windows.values():
            w.emit(event,value)

    def register_hotkeys(self):
        # Construct replacements first, so an invalid shortcut does not discard working bindings.
        replacements=[]
        for action, shortcut in self.hotkeys.items():
            if action == 'trainingToggle':
                continue  # The training service owns this listener, including cycle suspension.
            manager=GlobalHotkeyManager(shortcut.replace('Meta','Win').replace('CommandOrControl','Ctrl'))
            manager.triggered.connect(lambda a=action:self.overlay_action(a))
            replacements.append(manager)
        for old in self.key_managers: old.stop()
        self.key_managers=replacements
        for manager in self.key_managers: manager.start()

    def overlay_action(self, action):
        w=self.windows.get('overlay')
        if not w:return
        if action=='closeOverlay':self.overlays.update('flow',{'visible':False});return
        if action=='visibility':self.overlays.update('flow',{'visible':not w.isVisible()});return
        if action=='interactive':self.overlays.update('flow',{'locked':w.interactive})
        if action=='opacity':
            c=self.overlays.get('flow');self.overlays.update('flow',{'backgroundOpacity':100 if c['backgroundOpacity']<=0 else max(0,c['backgroundOpacity']-10)});return
        w.emit('aoe:overlay-action',{'type':action,'interactive':w.interactive,'hotspot':w.hotspot})

    def dispatch(self,w,command,a):
        if command=='set_matchup_content_size':
            if w.label!='matchup':raise ValueError('Only the matchup window can size its card')
            stage=a.get('stage','full')
            if stage!=getattr(w,'_stage','full'):return {'ok':True,'stale':True}
            width=max(80,min(1600,int(a['width'])))
            height=max(24,min(1400,int(a['height'])))
            if (w.width(),w.height())!=(width,height):w.resize(width,height)
            w.content_ready=True
            return {'ok':True}
        if command.startswith('overlay_settings_'):
            kind=a.get('kind','flow')
            if kind not in ('flow','matchup','training'):raise ValueError('未知悬浮窗')
            action=command[17:]
            if action=='get':
                c=self.overlays.get(kind);target=self.overlay_window(kind)
                return dict(c,opened=bool(target),visible=bool(target and target.isVisible()))
            if action=='set':
                patch=a.get('patch',{})
                if kind=='flow' and patch.get('visible') and not self.windows.get('overlay'):
                    raise ValueError('请先选择一篇流程并打开跟练悬浮窗')
                return self.overlays.update(kind,patch)
            if action=='edit':
                if kind=='training':self.training.overlay.set_editable(bool(a.get('active')))
                return {'ok':True}
            if action=='reset_position':
                target=self.overlay_window(kind);area=self.app.primaryScreen().availableGeometry()
                c=self.overlays.get(kind)
                return self.overlays.update(kind,{'x':area.center().x()-c['width']//2,'y':area.top()+18})
        if command=='overlay_begin_resize':
            if w.interactive:native_resize(w,str(a.get('edge','')))
            return {'ok':True}
        if command.startswith('training_'):
            action=command[9:]
            if action=='state':return self.training.state()
            if action=='save':return self.training.save(a)
            if action=='toggle':return self.training.toggle()
            if action=='overlay':return self.training.set_visible(bool(a['visible']))
            if action=='settings':
                self.main.emit('box:open-overlay-settings',{'kind':'training'});return {'ok':True}
            if action=='recording':
                self.training.hotkeys.set_suspended(bool(a.get('active')),'web-editor')
                for manager in self.key_managers:
                    manager.set_suspended(bool(a.get('active')),'web-editor')
                return {'ok':True}
        if command=='open_overlay':
            self.open_window('overlay',f'/build/{a["id"]}/run')
            self.overlays.update('flow',{'visible':True})
            return {'ok':True}
        if command=='close_current_window':w.close();return {'ok':True}
        if command=='window_minimize':w.showMinimized();return {}
        if command=='window_toggle_maximize':
            w.showNormal() if w.isMaximized() else w.showMaximized()
            w.emit('aoe:window-state',{'maximized':w.isMaximized()})
        if command in ('window_state','window_toggle_maximize'):return {'maximized':w.isMaximized()}
        if command=='start_drag':
            if w.label=='main' or w.interactive:native_move(w)
            return {}
        if command in ('set_overlay_size','set_overlay_height'):
            if w.label=='overlay':return {'ok':True,'nativeGeometry':True}
            width=max(260,min(1600,round(a.get('width',w.width()))))
            height=max(100,min(1400,round(a.get('height',w.height()))))
            if a.get('fromLeft'):w.move(w.x()+w.width()-width,w.y())
            if a.get('fromTop'):w.move(w.x(),w.y()+w.height()-height)
            w.resize(width,height);return {'ok':True}
        if command in ('set_interactive','set_matchup_interactive'):
            kind='matchup' if 'matchup' in command else 'flow'
            self.overlays.update(kind,{'locked':not bool(a['on'])});return {'ok':True}
        if command=='set_hotspot':w.hotspot=bool(a['on']);return {'ok':True}
        if command in ('set_hotspot_rect','set_matchup_hotspot'):
            rect=a.get('rect',a.get('rects',[]))
            w.rects=rect if isinstance(rect,list) else ([rect] if rect else [])
            w.hotspot=bool(w.rects);return {'ok':True}
        if command=='get_overlay_state':return {'interactive':w.interactive,'hotspot':w.hotspot}
        if command=='get_match_state':return self.match
        if command=='matchup_roster':return self.roster
        if command=='open_matchup_overlay':
            self.open_window('matchup','/matchup');self.overlays.update('matchup',{'visible':True});return {'ok':True}
        if command in ('close_matchup_overlay','close_postgame'):
            target=self.windows.get('matchup' if 'matchup' in command else 'postgame')
            if target:target.hide()
            if 'matchup' in command:self.overlays.update('matchup',{'visible':False})
            return {'ok':True}
        if command=='set_matchup_stage':
            target=self.windows.get('matchup')
            if target:
                full=a.get('stage')=='full';target._stage='full' if full else 'edge'
                c=self.overlays.get('matchup')
                # Height/compact width come from the visible content, never the
                # old fixed 900x440 / 340x100 transparent input rectangles.
                if full and target.width()!=c['width']:target.resize(c['width'],target.height())
            return {'ok':True}
        if command in ('open_matchup_route','postgame_open_detail'):
            self.main.showNormal();self.main.raise_();self.main.activateWindow()
            if command=='open_matchup_route':self.main.emit('aoe:matchup-open-route',{'path':a['path']})
            else:self.main.emit('aoe:postgame-open',{})
            return {'ok':True}
        if command in ('open_external','open_url_window'):
            url=QUrl(a['url'])
            if url.scheme() not in ('http','https'):raise ValueError('不支持的链接类型')
            return {'ok':QDesktopServices.openUrl(url)}
        if command=='export_file':
            path,_=QFileDialog.getSaveFileName(w,'导出流程',str(DATA/Path(a['defaultName']).name),'JSON (*.json);;全部文件 (*)')
            if not path:return {'canceled':True}
            Path(path).write_text(a['contents'],encoding='utf-8');return {'ok':True,'path':path}
        if command.startswith('sync_'):
            folder=DATA/'builds';folder.mkdir(exist_ok=True)
            if command=='sync_scan':return {'ok':True,'dir':str(folder),'files':[{'fileName':p.name,'contents':p.read_text(encoding='utf-8')} for p in folder.glob('*.json')]}
            ident=hashlib.sha256(str(a['id']).encode()).hexdigest()
            path=folder/(ident+'.json')
            if command=='sync_write':atomic_json(path,json.loads(a['contents']))
            elif command=='sync_delete':
                if path.exists():path.replace(path.with_suffix('.deleted'))
            return {'ok':True}
        if command=='get_hotkeys':return {'hotkeys':self.hotkeys,'ok':True}
        if command=='hotkeys_recording':
            active=bool(a.get('active'))
            self.training.hotkeys.set_suspended(active,'global-shortcut-editor')
            for manager in self.key_managers:
                manager.set_suspended(active,'global-shortcut-editor')
            return {'ok':True}
        if command in ('set_hotkey','reset_hotkeys'):
            proposed=dict(DEFAULT_HOTKEYS) if command=='reset_hotkeys' else dict(self.hotkeys)
            if command=='set_hotkey':
                action=a['action'];shortcut=a['accelerator']
                if action not in proposed:raise ValueError('未知快捷键动作')
                owner=next((key for key,value in proposed.items() if key!=action and parse_hotkey(value)==parse_hotkey(shortcut)),None)
                if owner:return {'ok':False,'error':'conflict','owner':owner}
                proposed[action]=shortcut
            # Validate the complete map before rebuilding any listeners.
            for shortcut in proposed.values():parse_hotkey(shortcut)
            old=self.hotkeys;self.hotkeys=proposed
            try:
                if not self.safe_preview:self.register_hotkeys()
                self.training.set_hotkey(proposed['trainingToggle'])
                # Rebuilt listeners must remain suspended until recording exits.
                if a.get('recording'):
                    for manager in self.key_managers:
                        manager.set_suspended(True,'global-shortcut-editor')
            except ValueError:
                self.hotkeys=old
                raise
            atomic_json(DATA/'hotkeys.json',self.hotkeys)
            self.broadcast('aoe:hotkeys-changed',self.hotkeys)
            return {'ok':True,'hotkeys':self.hotkeys}
        if command=='legacy_settings':return {}
        if command=='timer_trace':logging.info('Timer %s',a.get('message'));return {}
        if command.startswith('plugin:window|'):
            method=command.split('|')[1]
            if method=='start_dragging':
                if w.interactive:native_move(w)
                return None
            if method=='is_maximized':return w.isMaximized()
            if method in ('inner_size','outer_size'):return {'width':w.width(),'height':w.height()}
            if method=='scale_factor':return w.devicePixelRatioF()
            if method=='set_ignore_cursor_events':w.interactive=not a.get('ignore',False);return None
            return None
        raise ValueError('未实现的桌面接口：'+command)

    def remote(self,command,a):
        url=str(a.get('url',''));parsed=urlparse(url)
        allowed=('aoe4world.com','worldsedgelink.com','aoe4guides.com','liquipedia.net','myqcloud.com','aoe4.club','githubusercontent.com')
        trusted_stats = command == 'remote_fetch_binary' and url in self.stats_urls
        if parsed.scheme!='https' or not (trusted_stats or any(parsed.hostname==h or (parsed.hostname or '').endswith('.'+h) for h in allowed)):
            raise ValueError('不支持的数据来源')
        folder=DATA/'remote-cache';folder.mkdir(exist_ok=True)
        key=hashlib.sha256((command+url).encode()).hexdigest();cache=folder/(key+'.json')
        old=json.loads(cache.read_text(encoding='utf-8')) if cache.exists() else None
        ttl=max(0,min(86400000,int(a.get('ttlMs') or 600000)))
        if old and not a.get('force') and time.time()*1000-old['fetchedAt']<ttl:
            self.authorize_stats_files(parsed, old)
            return dict(old,cached=True)
        try:
            req=Request(url,headers={'User-Agent':'Age4GameBox-Merged/0.1 (AoE4 companion)','Accept':'application/json,text/html,*/*','Accept-Encoding':'identity'})
            with urlopen(req,timeout=20) as response:
                raw=response.read(32*1024*1024+1)
                if len(raw)>32*1024*1024:raise ValueError('响应过大')
                value={'ok':True,'status':response.status,'fetchedAt':int(time.time()*1000),'cached':False}
                if command.endswith('binary'):value['base64']=base64.b64encode(raw).decode()
                else:value['body']=raw.decode('utf-8-sig',errors='replace')
            self.authorize_stats_files(parsed, value)
            atomic_json(cache,value);return value
        except Exception as exc:
            if old:
                self.authorize_stats_files(parsed, old)
                return dict(old,cached=True,stale=True)
            return {'ok':False,'status':getattr(exc,'code',0),'body':'','error':str(exc),'fetchedAt':int(time.time()*1000)}

    def authorize_stats_files(self, source, response):
        # Permit exact signed statistics URLs issued by the official API, not arbitrary binary hosts.
        if source.hostname != 'aoe-api.worldsedgelink.com' or not source.path.endswith('/getReplayFiles'):
            return
        try:
            for item in json.loads(response.get('body','{}')).get('replayFiles',[]):
                url = str(item.get('url',''))
                if item.get('datatype') == 1 and urlparse(url).scheme == 'https':
                    self.stats_urls.add(url)
        except (ValueError, TypeError, AttributeError):
            pass

    def update_hit_testing(self):
        if sys.platform!='win32':return
        from PyQt6.QtGui import QCursor
        cursor=QCursor.pos()
        for w in self.windows.values():
            if w.label=='main' or not w.isVisible():continue
            point=w.mapFromGlobal(cursor);inside=False
            for rect in w.rects:
                x=rect.get('x',rect.get('left',0));y=rect.get('y',rect.get('top',0))
                inside |= x<=point.x()<=x+rect.get('width',0) and y<=point.y()<=y+rect.get('height',0)
            compact=w.label=='matchup' and getattr(w,'_stage','full')=='edge'
            if compact:inside |= 3<=point.x()<w.width()-3 and 3<=point.y()<w.height()-3
            transparent=(not w.content_ready) or (not w.interactive and not ((w.hotspot or compact) and inside))
            set_passthrough(w,transparent)

    def poll_match(self):
        try:
            docs=Path(QStandardPaths.writableLocation(QStandardPaths.StandardLocation.DocumentsLocation))
            game=docs/'My Games'/'Age of Empires IV'
            log=Path(os.environ.get('AOE_MATCH_LOG',str(game/'warnings.log')))
            if not log.exists():
                self.match,self.roster,_=parse_state('',0,game)
                return
            with log.open('rb') as stream:
                stream.seek(max(0,log.stat().st_size-262144));text=stream.read().decode('utf-8',errors='replace')
            self.match,self.roster,signature=parse_state(text,log.stat().st_mtime,game)
            if getattr(self,'_match_signature',None)!=signature:
                self._match_signature=signature
                if self.match['found']:self.broadcast('aoe:match-started',{'startedAt':self.match['startedAt']})
            paused=self.match['paused']
            if paused!=self.last_paused:
                self.last_paused=paused;self.broadcast('aoe:match-pause',dict(self.match,at=int(time.time()*1000)))
            ended=not self.match['found']
            if ended and not getattr(self,'_ended',True):self.open_window('postgame','/postgame')
            self._ended=ended
        except Exception:
            logging.exception('Game log polling')

    def shutdown(self):
        if self.stopping:return
        self.stopping=True;self.timer.stop();self.hit_timer.stop()
        for timer in self.geometry_timers.values():timer.stop()
        for kind in self.geometry_timers:self.save_overlay_geometry(kind)
        self.overlays.flush()
        self.training.shutdown()
        for manager in self.key_managers:manager.stop()
        for w in self.windows.values():
            if w.label!='main':w.hide()
        self.server.shutdown();self.pool.shutdown(wait=False,cancel_futures=True)
        QTimer.singleShot(0,self.app.quit)


def main():
    DATA.mkdir(exist_ok=True)
    logging.basicConfig(filename=DATA/'desktop.log',level=logging.INFO,encoding='utf-8',format='%(asctime)s %(levelname)s %(message)s')
    logging.info('Renderer configuration (single web surface): %s', json.dumps(RENDERING_CONFIG))
    QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts)
    if sys.platform == 'win32':
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID('AOE4Toolbox.Merged')
    app=QApplication(sys.argv);app.setApplicationName('Age4GameBox-Merged')
    app.setWindowIcon(QIcon(str(ICON_PATH)))
    try:host=Host(app)
    except OSError as exc:
        QMessageBox.information(None,'帝国时代 4 工具箱','合并版可能已经在运行。\n'+str(exc));return 1
    app.aboutToQuit.connect(host.shutdown)
    return app.exec()


if __name__=='__main__':raise SystemExit(main())
