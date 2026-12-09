"""Configuration/structure tests only; no QApplication, windows or game input."""
import ast
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from rendering import configure_rendering


class RenderingConfigurationTests(unittest.TestCase):
    def test_software_compatibility_aligns_both_renderers_and_disables_partial_updates(self):
        env = {'AOE4_RENDERER': 'software'}
        config = configure_rendering(env)
        self.assertEqual(config['mode'], 'software')
        self.assertIn('--disable-gpu', env['QTWEBENGINE_CHROMIUM_FLAGS'].split())
        self.assertEqual(env['QT_QUICK_BACKEND'], 'software')
        self.assertEqual(env['QSG_SOFTWARE_RENDERER_FORCE_PARTIAL_UPDATES'], '0')
        self.assertNotIn('--no-sandbox', env['QTWEBENGINE_CHROMIUM_FLAGS'])

    def test_process_configuration_is_idempotent_and_preserves_other_flags(self):
        env = {'QTWEBENGINE_CHROMIUM_FLAGS': '--lang=zh-CN --disable-gpu',
               'AOE4_RENDERER': 'software',
               'QT_QUICK_BACKEND': 'opengl',
               'QSG_SOFTWARE_RENDERER_FORCE_PARTIAL_UPDATES': '1'}
        once = configure_rendering(env)
        twice = configure_rendering(env)
        self.assertEqual(once, twice)
        self.assertEqual(env['QTWEBENGINE_CHROMIUM_FLAGS'], '--lang=zh-CN --disable-gpu')
        self.assertEqual(env['QT_QUICK_BACKEND'], 'software')
        self.assertEqual(env['QSG_SOFTWARE_RENDERER_FORCE_PARTIAL_UPDATES'], '0')

    def test_hardware_opt_out_leaves_external_graphics_options_untouched(self):
        env = {'AOE4_RENDERER': 'hardware', 'QTWEBENGINE_CHROMIUM_FLAGS': '--lang=zh-CN',
               'QSG_RHI_BACKEND': 'opengl'}
        before = env.copy()
        self.assertEqual(configure_rendering(env)['mode'], 'hardware')
        self.assertEqual(env, before)

    def test_default_and_invalid_modes_allow_acceleration(self):
        for env in ({}, {'AOE4_RENDERER': 'typo'}):
            self.assertEqual(configure_rendering(env)['mode'], 'auto')
            self.assertNotIn('QT_QUICK_BACKEND', env)
            self.assertNotIn('QTWEBENGINE_CHROMIUM_FLAGS', env)

    def test_flow_has_one_web_surface_without_native_background_wrapper(self):
        tree = ast.parse((ROOT / 'main.py').read_text(encoding='utf-8'))
        classes = {node.name: node for node in tree.body if isinstance(node, ast.ClassDef)}
        self.assertNotIn('FlowFrame', classes)
        self.assertEqual(ast.unparse(classes['Window'].bases[0]), 'QWebEngineView')
        init = next(node for node in classes['Window'].body if isinstance(node, ast.FunctionDef) and node.name == '__init__')
        self.assertNotIn('frame', [arg.arg for arg in init.args.args])
        configure_line = next(node.lineno for node in tree.body if isinstance(node, ast.Assign)
                              and any(isinstance(target, ast.Name) and target.id == 'RENDERING_CONFIG' for target in node.targets))
        qt_import = min(node.lineno for node in tree.body if isinstance(node, ast.ImportFrom)
                        and node.module.startswith('PyQt6.'))
        self.assertLess(configure_line, qt_import)

    def test_live_appearance_never_calls_native_background_setter(self):
        tree = ast.parse((ROOT / 'main.py').read_text(encoding='utf-8'))
        window = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == 'Window')
        method = next(n for n in window.body if isinstance(n, ast.FunctionDef) and n.name == 'apply_appearance')
        self.assertNotIn('setBackgroundColor', ast.unparse(method))
        self.assertIn('--flow-background-opacity', ast.unparse(method))

    def test_matchup_native_surface_is_transparent_too(self):
        tree=ast.parse((ROOT/'main.py').read_text(encoding='utf-8'))
        window=next(n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=='Window')
        init=next(n for n in window.body if isinstance(n,ast.FunctionDef) and n.name=='__init__')
        conditions=[n for n in ast.walk(init) if isinstance(n,ast.If) and ast.unparse(n.test)=="label in ('overlay', 'matchup')"]
        self.assertTrue(any('WA_TranslucentBackground' in ast.unparse(n) for n in conditions))
        self.assertTrue(any('setBackgroundColor(QColor(0, 0, 0, 0))' in ast.unparse(n) for n in conditions))


if __name__ == '__main__':
    unittest.main()
