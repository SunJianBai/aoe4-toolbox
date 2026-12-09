"""Production matchup page, isolated settings/profile/server; no game input."""
import faulthandler
import argparse
import json
import logging
from pathlib import Path
import sys
import tempfile

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--live-fixture',action='store_true');options=parser.parse_args()
sys.path.insert(0,str(ROOT));sys.argv=[sys.argv[0],'--safe-preview','--route','/']
import main as desktop
from PyQt6.QtCore import Qt,QTimer,QPoint
from PyQt6.QtWidgets import QApplication

folder=Path(tempfile.mkdtemp(prefix='matchup-probe-',dir=ROOT/'data'))
desktop.DATA=folder
crash=(folder/'native-crash.log').open('w');faulthandler.enable(crash)
logging.basicConfig(filename=folder/'desktop.log',level=logging.INFO)
QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts)
app=QApplication(sys.argv);host=desktop.Host(app,port=0)
host.timer.stop();host.overlays.update('training',{'visible':False});host.main.hide()
host.roster={'ok':True,'inGame':False,'phase':'idle','players':[]}
if options.live_fixture:
    host.remote=lambda *_:dict(ok=False,status=404,body='{}')
    host.roster=dict(ok=True,inGame=True,phase='playing',selfProfileId=1,matchId=123,map='干燥阿拉伯',players=[
        dict(profileId=1,name='测试玩家',civ='chinese',slot=0,team=1),
        dict(profileId=2,name='测试对手',civ='english',slot=1,team=2)])
host.overlays.update('matchup',dict(visible=True,locked=False,opacity=94))
window=host.open_window('matchup','/matchup')
report={'folder':str(folder),'states':[]};started=False
app.aboutToQuit.connect(host.shutdown)

def inspect(label,done):
    def receive(value):
        image=window.grab().toImage();image.save(str(folder/f'{label}.png'))
        state=json.loads(value)
        state.update(stage=label,size=[window.width(),window.height()],
                     empty_pixel_alpha=image.pixelColor(image.width()-3,image.height()-3).alpha(),
                     old_empty_area_intercepts=window.frameGeometry().contains(QPoint(window.x()+20,window.y()+(80 if label=='collapsed' else 300))))
        report['states'].append(state);done()
    window.page().runJavaScript('''JSON.stringify((()=>{
      const shell=document.querySelector('.matchup-overlay-shell');
      const card=shell?.firstElementChild?.tagName==='BUTTON'?shell.firstElementChild:shell?.querySelector(':scope > div > :first-child');
      const rect=card?.getBoundingClientRect();
      return {html:getComputedStyle(document.documentElement).backgroundColor,body:getComputedStyle(document.body).backgroundColor,root:getComputedStyle(document.querySelector('#root')).backgroundColor,text:shell?.innerText,
        contentWidth:rect?Math.ceil(rect.right+3):0,contentHeight:rect?Math.ceil(rect.bottom+3):0};
    })())''',receive)

def finish():
    # A few alpha levels at the corner are the button's intentional soft shadow,
    # not the old opaque full-window background.
    report['passed']=len(report['states'])==3 and all(s['empty_pixel_alpha']<=8 and not s['old_empty_area_intercepts'] and abs(s['size'][0]-s['contentWidth'])<=1 and abs(s['size'][1]-s['contentHeight'])<=1 for s in report['states'])
    (folder/'result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False),flush=True);host.shutdown()

def click_then(label,done):
    window.page().runJavaScript('document.querySelector(".matchup-overlay-shell button")?.click()')
    QTimer.singleShot(350,lambda:inspect(label,done))

def loaded(ok):
    global started
    if not ok or started:return
    started=True
    QTimer.singleShot(1300,lambda:inspect('expanded',lambda:click_then('collapsed',lambda:click_then('expanded-again',finish))))

window.loadFinished.connect(loaded)
QTimer.singleShot(20000,lambda:host.shutdown())
app.exec()
raise SystemExit(0 if report.get('passed') else 2)
