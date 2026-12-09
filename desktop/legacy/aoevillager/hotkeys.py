from __future__ import annotations

import logging
import re
import sys
import threading

from PyQt6.QtCore import QObject, pyqtSignal
from pynput import keyboard


LOGGER = logging.getLogger(__name__)
MODIFIERS = {"CTRL", "ALT", "SHIFT", "WIN"}
SPECIAL_KEYS = {
    "SPACE",
    "TAB",
    "ENTER",
    "ESC",
    "BACKSPACE",
    "DELETE",
    "HOME",
    "END",
    "PAGEUP",
    "PAGEDOWN",
    "UP",
    "DOWN",
    "LEFT",
    "RIGHT",
    "INSERT", "CAPSLOCK", "NUMLOCK", "SCROLLLOCK", "PRINTSCREEN", "PAUSE",
    "MENU", "BACKQUOTE", "MINUS", "EQUALS", "BRACKETLEFT", "BRACKETRIGHT",
    "BACKSLASH", "SEMICOLON", "QUOTE", "COMMA", "PERIOD", "SLASH",
    "MULTIPLY", "ADD", "SUBTRACT", "DECIMAL", "DIVIDE",
    "VOLUMEMUTE", "VOLUMEDOWN", "VOLUMEUP", "MEDIANEXT", "MEDIAPREV",
    "MEDIASTOP", "MEDIAPLAYPAUSE",
}
SPECIAL_KEYS.update(f'NUMPAD{i}' for i in range(10))
VK_TOKENS = {
    8:'BACKSPACE', 9:'TAB', 13:'ENTER', 19:'PAUSE', 20:'CAPSLOCK', 27:'ESC',
    32:'SPACE', 33:'PAGEUP', 34:'PAGEDOWN', 35:'END', 36:'HOME', 37:'LEFT',
    38:'UP', 39:'RIGHT', 40:'DOWN', 44:'PRINTSCREEN', 45:'INSERT', 46:'DELETE',
    16:'SHIFT', 17:'CTRL', 18:'ALT', 91:'WIN', 92:'WIN', 93:'MENU',
    160:'SHIFT', 161:'SHIFT', 162:'CTRL', 163:'CTRL', 164:'ALT', 165:'ALT',
    106:'MULTIPLY', 107:'ADD', 109:'SUBTRACT', 110:'DECIMAL', 111:'DIVIDE',
    144:'NUMLOCK', 145:'SCROLLLOCK', 173:'VOLUMEMUTE', 174:'VOLUMEDOWN',
    175:'VOLUMEUP', 176:'MEDIANEXT', 177:'MEDIAPREV', 178:'MEDIASTOP', 179:'MEDIAPLAYPAUSE',
    186:'SEMICOLON', 187:'EQUALS', 188:'COMMA', 189:'MINUS', 190:'PERIOD',
    191:'SLASH', 192:'BACKQUOTE', 219:'BRACKETLEFT', 220:'BACKSLASH', 221:'BRACKETRIGHT', 222:'QUOTE',
}
VK_TOKENS.update({i:chr(i) for i in range(48,58)})
VK_TOKENS.update({i:chr(i) for i in range(65,91)})
VK_TOKENS.update({96+i:f'NUMPAD{i}' for i in range(10)})
VK_TOKENS.update({111+i:f'F{i}' for i in range(1,25)})


def parse_hotkey(text: str) -> frozenset[str]:
    """将 Qt 的 Ctrl+Alt+F6 形式转换为可匹配的键集合。"""

    aliases = {
        "CONTROL": "CTRL",
        "META": "WIN",
        "CMD": "WIN",
        "COMMAND": "WIN",
        "ESCAPE": "ESC",
        "RETURN": "ENTER",
        "PGUP": "PAGEUP",
        "PGDOWN": "PAGEDOWN",
        "DEL": "DELETE",
        "INS": "INSERT", "PRINT_SCREEN": "PRINTSCREEN", "CAPS_LOCK": "CAPSLOCK",
        "NUM_LOCK": "NUMLOCK", "SCROLL_LOCK": "SCROLLLOCK",
        "`":"BACKQUOTE", "-":"MINUS", "=":"EQUALS", "[":"BRACKETLEFT",
        "]":"BRACKETRIGHT", "\\":"BACKSLASH", ";":"SEMICOLON", "'":"QUOTE",
        ",":"COMMA", ".":"PERIOD", "/":"SLASH",
    }
    parts = [part.strip().upper() for part in text.split("+") if part.strip()]
    tokens = frozenset(aliases.get(part, part) for part in parts)
    if not tokens or any(not part.strip() for part in text.split('+')):
        raise ValueError("快捷键不能为空")
    if not 1 <= len(parts) <= 5 or len(tokens) != len(parts):
        raise ValueError('快捷键支持 1–5 个不重复的按键')
    for key in tokens:
        if not (key in MODIFIERS or key in SPECIAL_KEYS or
                (len(key)==1 and key.isascii() and key.isalnum()) or
                (re.fullmatch(r'VK_[0-9A-F]{2}',key) and 0 < int(key[3:],16) < 255) or
                (key.startswith('F') and key[1:].isdigit() and 1 <= int(key[1:]) <= 24)):
            raise ValueError(f'暂不支持键 {key}')
    if tokens == {'CTRL','ALT','DELETE'}:
        raise ValueError('Ctrl+Alt+Delete 由 Windows 保留，无法作为应用快捷键')
    return tokens


class GlobalHotkeyManager(QObject):
    """使用 pynput 监听 Windows 全局键盘事件。"""

    triggered = pyqtSignal()
    error = pyqtSignal(str)

    def __init__(self, shortcut: str) -> None:
        super().__init__()
        self._lock = threading.Lock()
        self._required = parse_hotkey(shortcut)
        self._pressed: set[str] = set()
        self._latched = False
        self._modifier_pending = False
        self._suspensions: set[str] = set()
        self._listener: keyboard.Listener | None = None

    def start(self) -> None:
        try:
            self._listener = keyboard.Listener(
                on_press=self._on_press,
                on_release=self._on_release,
                **({'win32_event_filter':self._raw_event} if sys.platform=='win32' else {}),
            )
            self._listener.start()
            LOGGER.info("Global hotkey listener started")
        except Exception as exc:  # pragma: no cover - depends on OS input backend
            LOGGER.exception("Global hotkey listener failed")
            self.error.emit(f"无法注册全局快捷键：{exc}")

    def _raw_event(self, message, data):
        # Observe physical keys without translating Ctrl+letters into control characters.
        # Returning False filters only pynput's callbacks; it does NOT suppress OS input.
        vk=int(data.vkCode)
        if not (int(data.flags) & 1):
            keypad={0x52:96,0x4f:97,0x50:98,0x51:99,0x4b:100,0x4c:101,
                    0x4d:102,0x47:103,0x48:104,0x49:105,0x53:110}
            vk=keypad.get(int(data.scanCode),vk)
        key=keyboard.KeyCode.from_vk(vk)
        injected=bool(int(data.flags) & 0x12)
        if message in (0x100,0x104):
            self._on_press(key,injected)
        elif message in (0x101,0x105):
            self._on_release(key,injected)
        return False

    def set_shortcut(self, shortcut: str) -> None:
        required = parse_hotkey(shortcut)
        with self._lock:
            self._required = required
            self._latched = False
            self._modifier_pending = False
            self._pressed.clear()

    def set_suspended(self, suspended: bool, reason: str = "editor") -> None:
        with self._lock:
            if suspended:
                self._suspensions.add(reason)
            else:
                self._suspensions.discard(reason)
            if suspended:
                self._latched = False
                self._modifier_pending = False

    def _on_press(self, key: keyboard.Key | keyboard.KeyCode, injected: bool = False) -> None:
        if injected:
            return
        token = self._key_token(key)
        if token is None:
            return
        should_trigger = False
        with self._lock:
            self._pressed.add(token)
            if token not in self._required:
                self._modifier_pending = False
            matched = self._required.issubset(self._pressed) and (
                self._pressed & MODIFIERS
            ) == (self._required & MODIFIERS)
            if self._required <= MODIFIERS:
                if matched and self._pressed == self._required and not self._suspensions:
                    self._modifier_pending = True
            elif matched and not self._latched and not self._suspensions:
                self._latched = True
                should_trigger = True
        if should_trigger:
            self.triggered.emit()

    def _on_release(self, key: keyboard.Key | keyboard.KeyCode, injected: bool = False) -> None:
        if injected:
            return
        token = self._key_token(key)
        if token is None:
            return
        should_trigger = False
        with self._lock:
            if (self._modifier_pending and token in self._required and
                    self._required.issubset(self._pressed) and not self._suspensions):
                should_trigger = True
                self._modifier_pending = False
            self._pressed.discard(token)
            if not self._required.issubset(self._pressed):
                self._latched = False
        if should_trigger:
            self.triggered.emit()

    @staticmethod
    def _key_token(key: keyboard.Key | keyboard.KeyCode) -> str | None:
        vk = getattr(key, 'vk', None)
        if vk is None:
            vk = getattr(getattr(key, 'value', None), 'vk', None)
        if vk in VK_TOKENS:
            return VK_TOKENS[vk]
        if vk is not None and 0 < vk < 255:
            return f'VK_{vk:02X}'
        modifier_map = {
            keyboard.Key.ctrl: "CTRL",
            keyboard.Key.ctrl_l: "CTRL",
            keyboard.Key.ctrl_r: "CTRL",
            keyboard.Key.alt: "ALT",
            keyboard.Key.alt_l: "ALT",
            keyboard.Key.alt_r: "ALT",
            keyboard.Key.alt_gr: "ALT",
            keyboard.Key.shift: "SHIFT",
            keyboard.Key.shift_l: "SHIFT",
            keyboard.Key.shift_r: "SHIFT",
            keyboard.Key.cmd: "WIN",
            keyboard.Key.cmd_l: "WIN",
            keyboard.Key.cmd_r: "WIN",
        }
        if key in modifier_map:
            return modifier_map[key]
        if isinstance(key, keyboard.KeyCode):
            if key.char:
                return key.char.upper()
            return None
        name = getattr(key, "name", "")
        name_map = {
            "space": "SPACE",
            "tab": "TAB",
            "enter": "ENTER",
            "esc": "ESC",
            "backspace": "BACKSPACE",
            "delete": "DELETE",
            "home": "HOME",
            "end": "END",
            "page_up": "PAGEUP",
            "page_down": "PAGEDOWN",
            "up": "UP",
            "down": "DOWN",
            "left": "LEFT",
            "right": "RIGHT",
        }
        if name in name_map:
            return name_map[name]
        if name.startswith("f") and name[1:].isdigit():
            return name.upper()
        return None

    def stop(self) -> None:
        listener = self._listener
        self._listener = None
        if listener is not None:
            listener.stop()
            listener.join(timeout=0.5)
        LOGGER.info("Global hotkey listener stopped")
