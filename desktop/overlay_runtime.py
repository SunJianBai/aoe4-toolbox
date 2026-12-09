"""Floating-window settings and a small, native-painted training status strip."""
from __future__ import annotations
import ctypes
import json
import math
import time
from pathlib import Path
from PyQt6.QtCore import QObject, QTimer, Qt, QPoint, QRect, QRectF, pyqtSignal
from PyQt6.QtGui import QColor, QPainter, QPen, QFont
from PyQt6.QtWidgets import QWidget, QApplication

DEFAULTS={
 'flow':dict(width=480,height=420,x=80,y=100,backgroundOpacity=90,textOpacity=100,locked=True,visible=False,collapsed=False),
 'matchup':dict(width=900,height=440,x=100,y=80,opacity=94,locked=True,visible=False),
 'training':dict(width=260,height=36,x=None,y=18,backgroundOpacity=78,textOpacity=100,locked=True,visible=True,fontSize=12,style='pill',pulse=True),
}

def set_passthrough(window, transparent):
    if getattr(window,'_transparent',None)==transparent:return
    user=ctypes.windll.user32
    user.GetWindowLongPtrW.argtypes=[ctypes.c_void_p,ctypes.c_int]
    user.GetWindowLongPtrW.restype=ctypes.c_ssize_t
    user.SetWindowLongPtrW.argtypes=[ctypes.c_void_p,ctypes.c_int,ctypes.c_ssize_t]
    hwnd=int(window.winId());style=user.GetWindowLongPtrW(hwnd,-20)
    user.SetWindowLongPtrW(hwnd,-20,(style|0x20) if transparent else (style&~0x20))
    window._transparent=transparent

def native_move(window):
    if window.windowHandle() and window.windowHandle().startSystemMove():return True
    user=ctypes.windll.user32
    user.SendMessageW.argtypes=[ctypes.c_void_p,ctypes.c_uint,ctypes.c_size_t,ctypes.c_ssize_t]
    user.ReleaseCapture()
    user.SendMessageW(int(window.winId()),0xA1,2,0)
    return True

def native_resize(window, edge):
    edges=Qt.Edge(0)
    for name,value in [('left',Qt.Edge.LeftEdge),('right',Qt.Edge.RightEdge),('top',Qt.Edge.TopEdge),('bottom',Qt.Edge.BottomEdge)]:
        if name in edge:edges|=value
    if edges and window.windowHandle():return window.windowHandle().startSystemResize(edges)
    return False

class OverlayStore(QObject):
    changed=pyqtSignal(str,dict)
    def __init__(self,folder):
        super().__init__();self.path=Path(folder)/'overlays.json'
        self.values={k:dict(v) for k,v in DEFAULTS.items()}
        if self.path.exists():
            try:
                saved=json.loads(self.path.read_text(encoding='utf8'))
                for k in self.values:
                    if isinstance(saved.get(k),dict):
                        old=dict(saved[k])
                        if k in ('flow','training'):
                            old.setdefault('backgroundOpacity',old.get('opacity',DEFAULTS[k]['backgroundOpacity']))
                            old.setdefault('textOpacity',100)
                            for obsolete in ('opacity',):old.pop(obsolete,None)
                            if k=='flow':
                                old.pop('steps',None);old.pop('fontSize',None)
                        self.values[k].update({key:value for key,value in old.items() if key in DEFAULTS[k]})
            except (ValueError,OSError):pass
        self.flush_timer=QTimer(self);self.flush_timer.setSingleShot(True);self.flush_timer.timeout.connect(self.flush)
    def get(self,kind):return dict(self.values[kind])
    def update(self,kind,patch,notify=True):
        c=self.values[kind]
        limits={'width':(180 if kind=='training' else 260,650 if kind=='training' else 1600),'height':(28 if kind=='training' else 100,90 if kind=='training' else 1400),'opacity':(20,100),'backgroundOpacity':(0,100),'textOpacity':(0,100),'fontSize':(10,24),'x':(-20000,20000),'y':(-20000,20000)}
        for key,value in patch.items():
            if key not in c:continue
            if key in limits:
                lo,hi=limits[key];value=max(lo,min(hi,int(value)))
            elif key in ('locked','visible','collapsed','pulse'):value=bool(value)
            elif key=='style' and value not in ('pill','bar'):continue
            c[key]=value
        self.flush_timer.start(160)
        if notify:self.changed.emit(kind,self.get(kind))
        return self.get(kind)
    def flush(self):
        self.path.parent.mkdir(exist_ok=True)
        temp=self.path.with_suffix('.tmp');temp.write_text(json.dumps(self.values,ensure_ascii=False,indent=2),encoding='utf8');temp.replace(self.path)

class TrainingStrip(QWidget):
    geometry_changed=pyqtSignal()
    def __init__(self,settings):
        super().__init__();self.settings=settings;self.running=False;self.hotkey='F6';self.editing=False
        self.setWindowTitle('自动训练村民 · 状态')
        self.setWindowFlags(Qt.WindowType.Tool|Qt.WindowType.FramelessWindowHint|Qt.WindowType.WindowStaysOnTopHint)
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating)
        self.setMinimumSize(180,28);self.setMaximumSize(650,90);self.setMouseTracking(True)
        self.timer=QTimer(self);self.timer.timeout.connect(self.update)
        self.apply(settings)
    def apply(self,c):
        self.settings=dict(c);self.resize(c['width'],c['height'])
        screen=QApplication.primaryScreen().availableGeometry()
        x=c['x'] if c['x'] is not None else screen.center().x()-self.width()//2
        self.move(x,c['y']);self.setVisible(c['visible']);self.set_editable(self.editing);self.update()
    def set_status(self,running,mode,hotkey):
        self.running=running;self.hotkey=hotkey
        if running and self.settings['pulse']:self.timer.start(40)
        else:self.timer.stop()
        self.update()
    def set_editable(self,editable):
        self.editing=editable;set_passthrough(self,not editable)
    def paintEvent(self,event):
        p=QPainter(self);p.setRenderHint(QPainter.RenderHint.Antialiasing)
        p.setCompositionMode(QPainter.CompositionMode.CompositionMode_Source);p.fillRect(self.rect(),Qt.GlobalColor.transparent)
        p.setCompositionMode(QPainter.CompositionMode.CompositionMode_SourceOver)
        rect=QRectF(self.rect()).adjusted(2,2,-2,-2);radius=min(rect.height()/2,20) if self.settings['style']=='pill' else 6
        p.setBrush(QColor(8,11,16,round(self.settings['backgroundOpacity']*2.55)))
        alpha=round(165+90*math.sin(time.monotonic()*math.tau/1.6)) if self.running and self.settings['pulse'] else 210
        border=QColor(40,235,153,alpha) if self.running else QColor(116,127,143,110)
        p.setPen(QPen(border,2 if self.running else 1));p.drawRoundedRect(rect,radius,radius)
        p.setFont(QFont('Microsoft YaHei UI',self.settings['fontSize']))
        foreground=QColor('#75f4b6' if self.running else '#d3dae3')
        foreground.setAlpha(round(self.settings['textOpacity']*2.55));p.setPen(foreground)
        text=f'自动训练 · {"运行中" if self.running else "已停止"}   {self.hotkey} {"停止" if self.running else "启动"}'
        p.drawText(rect.adjusted(10,0,-10,0),Qt.AlignmentFlag.AlignCenter,p.fontMetrics().elidedText(text,Qt.TextElideMode.ElideRight,int(rect.width()-20)))
    def mousePressEvent(self,e):
        if not self.editing or e.button()!=Qt.MouseButton.LeftButton:return
        pt=e.position();edge=''
        if pt.x()<7:edge+='left'
        elif pt.x()>self.width()-7:edge+='right'
        if pt.y()<7:edge+='top'
        elif pt.y()>self.height()-7:edge+='bottom'
        native_resize(self,edge) if edge else native_move(self)
    def moveEvent(self,e):super().moveEvent(e);self.geometry_changed.emit()
    def resizeEvent(self,e):super().resizeEvent(e);self.geometry_changed.emit()
