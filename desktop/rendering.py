"""Process-local graphics policy, applied before importing Qt/WebEngine.

Chromium and the Qt Quick scene graph have separate graphics backends. Turning
off only Chromium's GPU does not select Qt Quick's software renderer.

References:
https://doc.qt.io/qt-6.8/qtwebengine-features.html#hardware-acceleration
https://doc.qt.io/qt-6.8/qtquick-visualcanvas-adaptations-software.html
"""
import os


def configure_rendering(env=None):
    env = os.environ if env is None else env
    mode = env.get('AOE4_RENDERER', 'auto').strip().lower()
    if mode not in ('auto', 'hardware', 'software'):
        mode = 'auto'
    if mode == 'software':
        flags = env.get('QTWEBENGINE_CHROMIUM_FLAGS', '')
        if '--disable-gpu' not in flags.split():
            env['QTWEBENGINE_CHROMIUM_FLAGS'] = (flags + ' --disable-gpu').strip()
        env['QT_QUICK_BACKEND'] = 'software'
        # Full scene redraw when a frame changes; not a permanent repaint timer.
        # Compatibility mode only. The default allows Qt/Chromium to choose their
        # accelerated backends; forcing CPU rendering made live resizing costly.
        env['QSG_SOFTWARE_RENDERER_FORCE_PARTIAL_UPDATES'] = '0'
    return dict(mode=mode, chromium_flags=env.get('QTWEBENGINE_CHROMIUM_FLAGS', ''),
                quick_backend=env.get('QT_QUICK_BACKEND', 'default'),
                partial_updates=env.get('QSG_SOFTWARE_RENDERER_FORCE_PARTIAL_UPDATES', 'default'))
