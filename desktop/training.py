"""Adapt the copied training engine to the React desktop service."""
from dataclasses import asdict
from pathlib import Path
from PyQt6.QtCore import QObject, QSettings, pyqtSignal
from legacy.aoevillager.cycle import CycleEngine, normalize_cycle_step
from legacy.aoevillager.hotkeys import GlobalHotkeyManager, parse_hotkey
from legacy.aoevillager.settings import SettingsStore
from overlay_runtime import TrainingStrip


class TrainingService(QObject):
    changed = pyqtSignal(dict)

    def __init__(self, data: Path, overlays, enable_hotkeys=True):
        super().__init__()
        settings = QSettings(str(data / 'training.ini'), QSettings.Format.IniFormat)
        if not (data / 'training.ini').exists():
            old = QSettings('AOEvillager', 'AOEvillager')
            for key in old.allKeys():
                settings.setValue(key, old.value(key))
        self.store = SettingsStore.__new__(SettingsStore)
        self.store._settings = settings
        self.store.values = self.store._load()
        self.rounds = 0
        self.enable_hotkeys = enable_hotkeys
        self.overlays = overlays
        self.hotkeys = GlobalHotkeyManager(self.store.values.toggle_hotkey)
        self.engine = CycleEngine(suspend_hotkey=lambda s: self.hotkeys.set_suspended(s, 'cycle'))
        v = self.store.values
        self.overlay = TrainingStrip(overlays.get('training'))
        self.engine.state_changed.connect(lambda _: self.publish())
        self.engine.round_completed.connect(self.completed)
        self.engine.error.connect(lambda e: self.publish(e))
        self.hotkeys.error.connect(lambda e: self.publish(e))
        self.hotkeys.triggered.connect(self.hotkey_toggle)
        if enable_hotkeys:
            self.hotkeys.start()
        self.publish()
        self.overlay.setVisible(overlays.get('training')['visible'])

    def state(self):
        return dict(asdict(self.store.values), running=self.engine.is_running, rounds=self.rounds,
                    simple_gap_ms=int(self.store._settings.value('simple/gap_ms', 150)),overlay_visible=self.overlays.get('training')['visible'])

    def publish(self, error=''):
        v = self.store.values
        self.overlay.set_status(self.engine.is_running, v.mode, v.toggle_hotkey)
        self.changed.emit(dict(self.state(), error=error))

    def completed(self):
        self.rounds += 1
        self.publish()

    def save(self, v):
        if self.engine.is_running:
            raise ValueError('请先停止自动训练，再修改配置')
        gap = int(v.get('simple_gap_ms', 150))
        if not 0 <= gap <= 1000:
            raise ValueError('步骤间隔须在 0–1000 ms 之间')
        # Validate the complete form before any persistent setting is changed.
        if v['mode'] not in ('simple', 'custom'):
            raise ValueError('未知模式')
        normalize_cycle_step(v['tc_key'])
        normalize_cycle_step(v['train_key'])
        keys=tuple(normalize_cycle_step(key) for key in v['custom_keys'])
        if not keys:
            raise ValueError('至少保留一个按键步骤')
        if not 0 <= int(v['custom_gap_ms']) <= 1000 or not 0.1 <= float(v['custom_period_s']) <= 3600:
            raise ValueError('自定义时间超出允许范围')
        self.store.set_simple(v['tc_key'], v['train_key'], float(v['train_time_s']),
                              int(v['villagers_per_round']), v['simple_nation'])
        self.store.set_custom_keys(keys)
        self.store.set_custom_timing(int(v['custom_gap_ms']), float(v['custom_period_s']))
        self.store.set_mode(v['mode'])
        self.store._settings.setValue('simple/gap_ms', gap)
        self.store._settings.sync()
        self.publish()
        return self.state()

    def set_hotkey(self, shortcut):
        parse_hotkey(shortcut)
        self.hotkeys.set_shortcut(shortcut)
        self.store.set_hotkey(shortcut)
        self.store._settings.sync()
        self.publish()

    def toggle(self):
        if not self.enable_hotkeys:
            raise ValueError('当前为安全预览，不会发送键盘操作。正常启动请使用启动合并版.bat')
        if self.engine.is_running:
            self.engine.stop()
        else:
            v = self.store.values
            simple = v.mode == 'simple'
            self.engine.configure(v.simple_steps if simple else v.custom_keys,
                                  self.state()['simple_gap_ms'] if simple else v.custom_gap_ms,
                                  v.simple_period_s if simple else v.custom_period_s,
                                  anchor_step_index=2 if simple else min(1, len(v.custom_keys)-1))
            self.rounds = 0
            self.engine.start()
        return self.state()

    def hotkey_toggle(self):
        try:
            self.toggle()
        except Exception as exc:
            self.publish(str(exc))

    def set_visible(self, visible):
        self.store.set_overlay_visible(visible)
        self.overlays.update('training',{'visible':visible})
        self.publish()
        return self.state()

    def shutdown(self):
        self.engine.shutdown()
        self.hotkeys.stop()
        self.overlay.close()
