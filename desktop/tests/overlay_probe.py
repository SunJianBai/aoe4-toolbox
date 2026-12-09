"""Owned safe-preview reproducer/benchmark. Never enables game input or hotkeys.

Uses a fresh profile and settings folder for every run. The QApplication is real;
opacity and resize scenarios exercise the production Host and Window methods.
"""
import argparse
import faulthandler
import json
import logging
import os
from pathlib import Path
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
parser = argparse.ArgumentParser()
parser.add_argument('scenario', choices=['opacity', 'resize', 'interactive', 'visual', 'behavior', 'clock', 'placement'])
parser.add_argument('--steps', type=int, default=50)
parser.add_argument('--cycles', type=int, default=70)
parser.add_argument('--interval', type=int, default=140)
parser.add_argument('--minimal', action='store_true')
parser.add_argument('--initial-opacity', type=int, default=100)
parser.add_argument('--partial-updates', choices=['0', '1'])
parser.add_argument('--build', type=Path)
parser.add_argument('--visual-resize', action='store_true')
parser.add_argument('--x',type=int,default=900)
parser.add_argument('--y',type=int,default=100)
options = parser.parse_args()
sys.argv = [sys.argv[0], '--safe-preview', '--route', '/']
import main as desktop
if options.partial_updates is not None:
    os.environ['QSG_SOFTWARE_RENDERER_FORCE_PARTIAL_UPDATES'] = options.partial_updates
    desktop.RENDERING_CONFIG['partial_updates'] = options.partial_updates
from PyQt6.QtCore import QTimer, Qt
from PyQt6.QtWidgets import QApplication

folder = Path(tempfile.mkdtemp(prefix='overlay-probe-', dir=ROOT / 'data'))
desktop.DATA = folder
crash_log = (folder / 'native-crash.log').open('w', encoding='utf-8')
faulthandler.enable(crash_log, all_threads=True)
logging.basicConfig(filename=folder / 'desktop.log', level=logging.INFO, encoding='utf-8')
print(json.dumps({'folder': str(folder), 'rendering': desktop.RENDERING_CONFIG}), flush=True)
QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts)
app = QApplication(sys.argv)
host = desktop.Host(app, port=0)
host.overlays.update('training', {'visible': False})
app.aboutToQuit.connect(host.shutdown)
started = False
report = {'scenario': options.scenario, 'steps': options.steps, 'minimal': options.minimal}
fixture = dict(id='overlay-probe', name='悬浮窗稳定性测试', civilization='chinese',
               createdAt=1, updatedAt=1, steps=[dict(id=f'step-{i}', age=min(4, 1+i//15),
               villagerCount=6+i, timeSeconds=i*30,
               resources=dict(food=6+i//2, wood=i//3, gold=i//5, stone=0, builder=0),
               notes=[dict(id=f'note-{i}', text=f'第 {i+1} 步：村民采集食物和木材，保持生产。完成建筑后返回资源点，按时间执行下一项。')])
               for i in range(options.steps)])
if options.build:
    fixture=json.loads(options.build.read_text(encoding='utf-8'))
    fixture['id']='overlay-probe'
    report.update(steps=len(fixture['steps']),build_name=fixture['name'])
if options.scenario=='clock':
    for index,step in enumerate(fixture['steps']):step['timeSeconds']=index*.4

def finish(extra=None):
    if extra: report.update(extra)
    (folder / 'result.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    frames = sorted(v for v in report.get('frame_ms', []) if v > 0)
    summary = {key:value for key,value in report.items() if not key.endswith('_ms')}
    if frames:summary.update(frames=len(frames),frame_median_ms=frames[len(frames)//2],frame_p95_ms=frames[min(len(frames)-1,int(len(frames)*.95))])
    print('RESULT '+json.dumps(summary, ensure_ascii=False), flush=True)
    host.shutdown()

def scenario():
    window = host.windows['overlay']
    if options.scenario=='placement':
        rect=window.frameGeometry()
        reachable=any(rect.intersects(screen.availableGeometry()) for screen in app.screens())
        finish({'window_geometry':rect.getRect(),'screens':[s.availableGeometry().getRect() for s in app.screens()],
                'passed':reachable})
        return
    window.grab().save(str(folder/'initial.png'))
    host.main.grab().save(str(folder/'main.png'))
    window.page().runJavaScript('''window.__probeFrames=[];window.__probeLast=performance.now();window.__probeStop=false;
      (function sample(t){if(window.__probeStop)return;window.__probeFrames.push(t-window.__probeLast);window.__probeLast=t;requestAnimationFrame(sample)})(performance.now());''')
    if options.scenario == 'interactive':
        QTimer.singleShot(300000, lambda: finish({'timeout': True}))
        return
    if options.scenario == 'visual':
        baseline=window.grab().toImage()
        index=0;timer=QTimer(app)
        def visual_tick():
            nonlocal index
            index+=1
            delta=450 if index<=12 else -450 if index<24 else -1000000
            if options.visual_resize and index in (3,7,12):
                window.resize(*{3:(720,420),7:(320,700),12:(480,650)}[index])
            window.page().runJavaScript('document.querySelector(".flow-step-list")?.dispatchEvent(new WheelEvent("wheel",{deltaY:'+str(delta)+',bubbles:true,cancelable:true}))')
            if index in (6,12,18):
                QTimer.singleShot(50,lambda n=index:window.grab().save(str(folder/f'scroll-{n}.png')))
            if index==24:
                timer.stop()
                def check():
                    final=window.grab().toImage();final.save(str(folder/'roundtrip.png'))
                    equal=baseline==final
                    window.page().runJavaScript('JSON.stringify({cards:document.querySelectorAll(".flow-card").length,top:document.querySelector(".flow-step-content")?.style.top,bg:getComputedStyle(document.querySelector("#root")).backgroundColor})',
                        lambda value:finish({'roundtrip_pixels_equal':equal,'dom':value}))
                QTimer.singleShot(300,check)
        timer.timeout.connect(visual_tick);timer.start(90);app.probe_timer=timer
        return
    if options.scenario == 'behavior':
        script='''(async()=>{
          const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
          const checks=[];const check=(name,pass)=>{checks.push({name,pass:!!pass});if(!pass)throw Error(name)};
          const list=document.querySelector('.flow-step-list');
          const selected=()=>Number(document.querySelector('.flow-card.is-selected')?.dataset.stepIndex);
          try{
            check('all steps rendered',document.querySelectorAll('.flow-card').length===50);
            list.dispatchEvent(new WheelEvent('wheel',{deltaY:1200,bubbles:true,cancelable:true}));await wait(150);
            check('wheel does not select',selected()===0);
            check('wheel moves viewport',parseFloat(document.querySelector('.flow-step-content').style.top)<0);
            document.querySelector('[data-step-index="10"]').click();await wait(180);
            check('step selection',selected()===10);
            const top=document.querySelector('[data-step-index="10"]').getBoundingClientRect().top-list.getBoundingClientRect().top;
            check('selection aligns at top',Math.abs(top-6)<2);
            await window.boxNative.invoke('overlay_settings_set',{kind:'flow',patch:{backgroundOpacity:35,textOpacity:55,collapsed:true}});await wait(200);
            check('background alpha CSS',getComputedStyle(document.documentElement).getPropertyValue('--flow-background-opacity').trim()==='0.35');
            check('text alpha CSS',getComputedStyle(document.documentElement).getPropertyValue('--flow-text-opacity').trim()==='0.55');
            await window.boxNative.invoke('overlay_settings_set',{kind:'flow',patch:{locked:true}});await wait(200);
            const position=document.querySelector('.flow-step-content').style.top;
            list.dispatchEvent(new WheelEvent('wheel',{deltaY:500,bubbles:true,cancelable:true}));await wait(100);
            check('locked wheel does not move',position===document.querySelector('.flow-step-content').style.top);
            await window.boxNative.invoke('overlay_settings_set',{kind:'flow',patch:{locked:false,collapsed:false,backgroundOpacity:70,textOpacity:100}});await wait(200);
            document.querySelector('[data-step-index="49"]').click();await wait(180);
            check('last step selected',selected()===49);
            const content=document.querySelector('.flow-step-content');
            check('last step clamps at bottom',Math.abs(-parseFloat(content.style.top)-(content.scrollHeight-list.clientHeight))<2);
            window.__probeResult={checks,passed:checks.every(c=>c.pass)};
          }catch(error){window.__probeResult={checks,passed:false,error:String(error)}}
        })()'''
        window.page().runJavaScript(script)
        timer=QTimer(app)
        def poll_result():
            def captured(value):
                if not value:return
                timer.stop();window.grab().save(str(folder/'behavior.png'));finish(json.loads(value))
            window.page().runJavaScript('window.__probeResult?JSON.stringify(window.__probeResult):null',captured)
        timer.timeout.connect(poll_result);timer.start(250);app.probe_timer=timer
        return
    if options.scenario=='clock':
        host.overlay_action('toggle')
        QTimer.singleShot(750,lambda:window.page().runJavaScript('document.querySelector("[data-step-index=\\"20\\"]").click()'))
        def check_time():
            def captured(value):
                state=json.loads(value);report['time_state']=state
                report['automatic_boundary_passed']=state['selected']!=20 and state['selected']>=2 and state['isCurrent']
                host.overlay_action('toggle')
                host.overlay_action('reset')
                def check_reset():
                    def done(index):
                        finish({'reset_passed':index==0,'passed':report['automatic_boundary_passed'] and index==0})
                    window.page().runJavaScript('Number(document.querySelector(".flow-card.is-selected")?.dataset.stepIndex)',done)
                QTimer.singleShot(200,check_reset)
            window.page().runJavaScript('JSON.stringify({selected:Number(document.querySelector(".flow-card.is-selected")?.dataset.stepIndex),isCurrent:document.querySelector(".flow-card.is-selected")?.classList.contains("is-current")})',captured)
        QTimer.singleShot(1850,check_time)
        return
    clock = time.perf_counter(); cpu = time.process_time(); samples = []; index = 0
    timer = QTimer(app)
    def tick():
        nonlocal index
        index += 1
        begin = time.perf_counter()
        if options.scenario == 'opacity':
            value = [99, 90, 50, 0, 1, 75, 100][(index-1)%7]
            print(f'OPACITY before {index}: {value}', flush=True)
            host.overlays.update('flow', {'backgroundOpacity': value})
            print(f'OPACITY after {index}', flush=True)
        else:
            phase = (index%80)/80
            factor = phase*2 if phase<.5 else (1-phase)*2
            window.resize(round(400+factor*400), round(350+factor*400))
        samples.append((time.perf_counter()-begin)*1000)
        if index >= (options.cycles if options.scenario == 'opacity' else 240):
            timer.stop()
            def captured(frames):
                finish(dict(elapsed_s=time.perf_counter()-clock, cpu_s=time.process_time()-cpu,
                    native_call_ms=samples, frame_ms=frames))
            window.page().runJavaScript('window.__probeStop=true;window.__probeFrames', captured)
    timer.timeout.connect(tick); timer.start(options.interval if options.scenario == 'opacity' else 16)
    app.probe_timer = timer

def seed(ok):
    global started
    if started or not ok:return
    started = True
    script = "localStorage.setItem('aoe4bo:bo:overlay-probe',"+json.dumps(json.dumps(fixture, ensure_ascii=False))+'); true'
    def ready(_):
        host.overlays.update('flow', dict(visible=True, locked=False, width=480, height=650,
                                         x=options.x, y=options.y, backgroundOpacity=options.initial_opacity, textOpacity=100))
        window = host.open_window('overlay', '/build/overlay-probe/run')
        fired = [False]
        def loaded(ok):
            if ok and not fired[0]:
                fired[0] = True
                QTimer.singleShot(1600, scenario)
        window.loadFinished.connect(loaded)
        if options.minimal:
            window.setHtml('<html><body style="background:transparent;color:#fff;font-size:24px">Minimal transparent page — no React</body></html>')
    host.main.page().runJavaScript(script, ready)
host.main.loadFinished.connect(seed)
QTimer.singleShot(60000 if options.scenario != 'interactive' else 310000,
                  lambda: finish({'timeout': True}))
result=app.exec()
raise SystemExit(2 if report.get('passed') is False or report.get('timeout') else result)
