import { r as React } from "./index-D5ybXYOu.js";
import { StyledNumberInput } from './form-controls.js';
const h = (...a) => React.createElement(...a);
const rpc = (command, args = {}) => window.boxNative.invoke(command, args);
export function openOverlaySettings(kind) {
  window.dispatchEvent(
    new CustomEvent("box:open-overlay-settings", { detail: { kind } }),
  );
}
export function OverlaySettingsButton() {
  return h(
    "button",
    {
      type: "button",
      className: "box-overlay-entry",
      onClick: () => openOverlaySettings("flow"),
    },
    "悬浮窗设置",
  );
}
export function useRunnerSettings() {
  const pick=c=>({backgroundOpacity:c?.backgroundOpacity??90,textOpacity:c?.textOpacity??100,
    locked:c?.locked??true,collapsed:c?.collapsed??false});
  const [config, setConfig] = React.useState(()=>pick(window.__BOX_OVERLAY_SETTINGS__));
  React.useEffect(() => {
    let alive = true;
    const update=c=>setConfig(old=>{
      const next=pick(c);
      return Object.keys(next).every(key=>next[key]===old[key])?old:next;
    });
    rpc("overlay_settings_get", { kind: "flow" }).then((c) => {
      if (alive) update(c);
    });
    const off = window.boxNative.subscribe("box:overlay-settings", (e) => {
      if (e.kind === "flow") update(e.settings);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  return config;
}
function NumericSetting({ title, value, min, max, commit }) {
  const [text, setText] = React.useState(String(value ?? 0)),
    focused = React.useRef(false);
  React.useEffect(() => {
    if (!focused.current) setText(String(value ?? 0));
  }, [value]);
  return h(
    "label",
    { className: "box-overlay-field" },
    h("span", null, title),
    h(StyledNumberInput, {
      value: text,
      min,
      max,
      onFocus: () => {
        focused.current = true;
      },
      onChange: (e) => setText(e.target.value),
      onStep: value => { setText(value); if(value!==''&&Number.isFinite(Number(value)))commit(Number(value)); },
      onBlur: () => {
        focused.current = false;
        const n = Number(text);
        if (text !== "" && Number.isFinite(n)) {
          const v = Math.max(min, Math.min(max, Math.round(n)));
          setText(String(v));
          commit(v);
        } else setText(String(value ?? 0));
      },
      onKeyDown: (e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      },
    }),
  );
}
export function OverlaySettingsPanel({ kind }) {
  const [config, setConfig] = React.useState(null),
    [error, setError] = React.useState("");
  const pending = React.useRef({}),
    timer = React.useRef(null),
    alive = React.useRef(true);
  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = {};
    if (!Object.keys(patch).length) return Promise.resolve();
    return rpc("overlay_settings_set", { kind, patch }).catch((e) => {
      if (alive.current) setError(e.message);
    });
  };
  React.useEffect(() => {
    alive.current = true;
    rpc("overlay_settings_get", { kind })
      .then((c) => {
        if (alive.current) setConfig(c);
      })
      .catch((e) => setError(e.message));
    rpc("overlay_settings_edit", { kind, active: true });
    const off = window.boxNative.subscribe("box:overlay-settings", (e) => {
      if (e.kind === kind)
        setConfig((c) => ({ ...c, ...e.settings, ...pending.current }));
    });
    return () => {
      alive.current = false;
      off();
      flush().finally(() =>
        rpc("overlay_settings_edit", { kind, active: false }),
      );
    };
  }, [kind]);
  if (!config) return h("p", { className: "box-muted" }, "正在读取设置…");
  const change = (key, value) => {
    setError("");
    setConfig((c) => ({ ...c, [key]: value }));
    pending.current[key] = value;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 140);
  };
  const check = (key, title) =>
    h(
      "label",
      { className: "box-overlay-check" },
      h("input", {
        type: "checkbox",
        checked: !!config[key],
        disabled: key === 'visible' && kind === 'flow' && !config.opened,
        onChange: (e) => change(key, e.target.checked),
      }),
      title,
    );
  const number = (key, title, min, max) =>
    h(NumericSetting, {
      key,
      title,
      value: config[key],
      min,
      max,
      commit: (v) => change(key, v),
    });
  const training = kind === "training";
  const range=(key,title)=>h('label',{className:'box-overlay-range'},h('span',null,title),h('input',{type:'range',min:0,max:100,value:config[key]??100,onChange:e=>change(key,Number(e.target.value))}),h('output',null,(config[key]??100)+'%'));
  return h(
    "div",
    { className: "box-overlay-settings" },
    h(
      "div",
      { className: "box-overlay-checks" },
      training && check("visible", "显示悬浮窗"),
      !training && check("locked", "锁定穿透"),
    ),
    training &&
      h(
        "p",
        { className: "box-muted" },
        "设置打开时可拖动和拉伸，关闭后鼠标点击穿透。",
      ),
    training && h(
      "div",
      { className: "box-overlay-grid" },
      number(
        "width",
        "宽度（px）",
        training ? 180 : 260,
        training ? 650 : 1600,
      ),
      number("height", "高度（px）", training ? 28 : 100, training ? 90 : 1400),
      number("x", "X 位置", -20000, 20000),
      number("y", "Y 位置", -20000, 20000),
    ),
    range('backgroundOpacity','背景不透明度'),
    range('textOpacity','文本不透明度'),
    kind === "flow" && check("collapsed", "折叠播放控制栏"),
    training &&
      h(
        React.Fragment,
        null,
        h(
          "div",
          { className: "box-overlay-grid" },
          number("fontSize", "字号", 10, 24),
          h(
            "label",
            { className: "box-overlay-field" },
            h("span", null, "外观"),
            h(
              "select",
              {
                value: config.style,
                onChange: (e) => change("style", e.target.value),
              },
              h("option", { value: "pill" }, "灵动岛"),
              h("option", { value: "bar" }, "状态栏"),
            ),
          ),
        ),
        check("pulse", "运行时绿色边框呼吸"),
      ),
    error && h("p", { className: "box-shortcut-error", role: "alert" }, error),
    training && h(
      "div",
      { className: "box-shortcut-actions" },
      h(
        "button",
        {
          type: "button",
          className: "box-button",
          onClick: async () => {
            await flush();
            const c = await rpc("overlay_settings_reset_position", { kind });
            setConfig(c);
          },
        },
        "移到屏幕顶部中央",
      ),
    ),
  );
}
