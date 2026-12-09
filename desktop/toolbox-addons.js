import { r as React } from "./index-D5ybXYOu.js";
import {getFormInput} from './form-controls.js';

const h = (tag, props, ...children) =>
  React.createElement(tag, props, ...children);
const rpc = (name, args = {}) => window.boxNative.invoke(name, args);
function useAddonPage() {
  React.useEffect(() => {
    document.body.classList.add('box-addon-page');
    return () => document.body.classList.remove('box-addon-page');
  }, []);
}
function Button({ children, primary = false, ...props }) {
  return h(
    "button",
    {
      ...props,
      className:
        "box-button " +
        (primary ? "box-primary " : "") +
        (props.className || ""),
    },
    children,
  );
}
function Field({ title, children }) {
  return h(
    "label",
    { className: "box-field" },
    h("span", null, title),
    children,
  );
}
function NumberField({
  value,
  onChange,
  min = 0,
  max = 3600,
  step = 1,
  ...props
}) {
  return h(getFormInput(), {
    ...props,
    type: "number",
    min,
    max,
    step,
    value,
    onChange: (e) => onChange(e.target.value),
  });
}
function keyName(e) {
  let key = e.code.startsWith("Key")
    ? e.code.slice(3)
    : e.code.startsWith("Digit")
      ? e.code.slice(5)
      : e.key.toUpperCase();
  key =
    {
      ARROWUP: "UP",
      ARROWDOWN: "DOWN",
      ARROWLEFT: "LEFT",
      ARROWRIGHT: "RIGHT",
      ESCAPE: "ESC",
      " ": "SPACE",
    }[key] || key;
  if (["CONTROL", "ALT", "SHIFT", "META"].includes(key)) return null;
  return [
    e.ctrlKey && "CTRL",
    e.altKey && "ALT",
    e.shiftKey && "SHIFT",
    e.metaKey && "WIN",
    key,
  ]
    .filter(Boolean)
    .join("+");
}
function KeyField({ value, onChange, disabled = false }) {
  const [record, setRecord] = React.useState(false);
  const input = React.useRef(null);
  const chord = React.useRef([]);
  React.useEffect(() => {
    if (!record) return;
    input.current?.focus();
    rpc("training_recording", { active: true });
    return () => {
      rpc("training_recording", { active: false });
    };
  }, [record]);
  return h(
    "div",
    { className: "box-key-field" },
    h("input", {
      ref: input,
      value,
      disabled,
      placeholder: record ? "请按下按键或组合键…" : "例如 CTRL+ALT+0",
      onChange: (e) => onChange(e.target.value.toUpperCase()),
      onKeyDown: (e) => {
        if (!record) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        if (e.key === "Escape") {
          setRecord(false);
          return;
        }
        const name = keyName(e);
        if (name) {
          chord.current = [
            ...new Set([...chord.current, ...name.split("+")]),
          ].slice(0, 3);
          onChange(chord.current.join("+"));
        }
      },
      onKeyUp: (e) => {
        if (record && chord.current.length) {
          e.preventDefault();
          e.stopPropagation();
          setRecord(false);
        }
      },
      onBlur: () => setRecord(false),
    }),
    h(
      Button,
      {
        disabled,
        onClick: () => {
          chord.current = [];
          setRecord(!record);
        },
      },
      record ? "取消" : "录制",
    ),
  );
}

export function EnhancedTools({ children }) {
  return h(
    React.Fragment,
    null,
    h(
      "div",
      { className: "box-tools box-entry-grid" },
      h(
        "a",
        { href: "#/training", className: "box-entry" },
        h("span", { className: "box-entry-symbol" }, "↻"),
        h(
          "div",
          null,
          h("h2", null, "自动训练村民"),
          h("p", null, "循环按键 · 全局开关 · 状态悬浮窗"),
        ),
      ),
      h(
        "a",
        { href: "#/practice", className: "box-entry" },
        h("span", { className: "box-entry-symbol" }, "⌨"),
        h(
          "div",
          null,
          h("h2", null, "快捷键练习"),
          h("p", null, "文明建筑 · 学习与训练 · 错题记录"),
        ),
      ),
    ),
    children,
  );
}

export function TrainingTool() {
  useAddonPage();
  const [config, setConfig] = React.useState(null),
    [state, setState] = React.useState({ running: false, rounds: 0 }),
    [message, setMessage] = React.useState(""),
    [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    rpc("training_state")
      .then((s) => {
        if (alive) {
          setConfig(s);
          setState(s);
        }
      })
      .catch((e) => setMessage(e.message));
    const off = window.boxNative.subscribe("box:training", (s) => {
      setState(s);
      if (s.error) setMessage(s.error);
    });
    return () => {
      alive = false;
      off();
      rpc("training_recording", { active: false });
    };
  }, []);
  if (!config)
    return h(
      "section",
      { className: "box-tools" },
      "正在连接自动训练服务…",
      message,
    );
  const set = (key, value) => setConfig((c) => ({ ...c, [key]: value }));
  const call = async (fn) => {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    rpc("training_save", config).then((s) => {
      setConfig(s);
      setState(s);
      return s;
    });
  const custom = config.mode === "custom",
    disabled = state.running || busy;
  const period = custom
    ? Number(config.custom_period_s)
    : Number(config.train_time_s) * Number(config.villagers_per_round);
  return h(
    "section",
    { className: "box-tools" },
    h(
      "header",
      { className: "box-page-heading" },
      h(
        "div",
        null,
        h("h1", null, "自动训练村民"),
        h("p", null, "定时发送训练按键，切换页面后继续运行。"),
      ),
      h(
        "span",
        { className: "box-status " + (state.running ? "box-on" : "") },
        state.running ? "正在训练" : "已停止",
      ),
    ),
    h(
      "div",
      { className: "box-tabs" },
      ...["simple", "custom"].map((mode, i) =>
        h(
          Button,
          {
            key: mode,
            disabled: state.running,
            primary: config.mode === mode,
            onClick: () => set("mode", mode),
          },
          i ? "自定义模式" : "简单模式",
        ),
      ),
    ),
    message && h("div", { className: "box-error", role: "alert" }, message),
    h(
      "fieldset",
      { disabled, className: "box-fieldset" },
      custom
        ? h(
            "div",
            { className: "box-panel" },
            h(
              "div",
              { className: "box-panel-heading" },
              h("h2", null, "按键顺序"),
              h(
                Button,
                {
                  onClick: () =>
                    set("custom_keys", [...config.custom_keys, "Q"]),
                },
                "＋ 添加步骤",
              ),
            ),
            h(
              "div",
              { className: "box-sequence" },
              ...config.custom_keys.map((key, index) =>
                h(
                  "div",
                  { className: "box-step", key: index },
                  h(
                    "span",
                    { className: "box-muted" },
                    String(index + 1).padStart(2, "0"),
                  ),
                  h(KeyField, {
                    value: key,
                    onChange: (value) =>
                      set(
                        "custom_keys",
                        config.custom_keys.map((k, j) =>
                          j === index ? value : k,
                        ),
                      ),
                  }),
                  h(
                    Button,
                    {
                      disabled: index === 0,
                      onClick: () => {
                        const keys = [...config.custom_keys];
                        [keys[index - 1], keys[index]] = [
                          keys[index],
                          keys[index - 1],
                        ];
                        set("custom_keys", keys);
                      },
                    },
                    "↑",
                  ),
                  h(
                    Button,
                    {
                      disabled: config.custom_keys.length === 1,
                      onClick: () =>
                        set(
                          "custom_keys",
                          config.custom_keys.filter((_, j) => j !== index),
                        ),
                    },
                    "删除",
                  ),
                ),
              ),
            ),
            h(
              "div",
              { className: "box-grid box-timing" },
              h(
                Field,
                { title: "相邻步骤间隔（ms）" },
                h(NumberField, {
                  value: config.custom_gap_ms,
                  max: 1000,
                  onChange: (v) => set("custom_gap_ms", v),
                }),
              ),
              h(
                Field,
                { title: "循环时间（秒）" },
                h(NumberField, {
                  value: config.custom_period_s,
                  min: 0.1,
                  step: 0.1,
                  onChange: (v) => set("custom_period_s", v),
                }),
              ),
            ),
            h(
              "p",
              { className: "box-muted" },
              "每轮按顺序发送全部步骤；从第 2 步开始计时。",
            ),
          )
        : h(
            "div",
            { className: "box-grid" },
            h(
              "div",
              { className: "box-panel" },
              h("h2", null, "快捷指令"),
              h(
                Field,
                { title: "选中城镇中心" },
                h(KeyField, {
                  value: config.tc_key,
                  onChange: (v) => set("tc_key", v),
                }),
              ),
              h(
                Field,
                { title: "训练村民" },
                h(KeyField, {
                  value: config.train_key,
                  onChange: (v) => set("train_key", v),
                }),
              ),
            ),
            h(
              "div",
              { className: "box-panel" },
              h("h2", null, "训练周期"),
              h(
                Field,
                { title: "国家预设" },
                h(
                  "select",
                  {
                    value: config.simple_nation,
                    onChange: (e) => {
                      const nation = e.target.value;
                      setConfig((c) => ({
                        ...c,
                        simple_nation: nation,
                        train_time_s:
                          { regular: 20, golden_horde: 37, france: 17 }[
                            nation
                          ] ?? c.train_time_s,
                      }));
                    },
                  },
                  h("option", { value: "regular" }, "常规 · 20 秒"),
                  h("option", { value: "golden_horde" }, "金帐汗国 · 37 秒"),
                  h("option", { value: "france" }, "法兰西 · 17 秒"),
                  h("option", { value: "custom" }, "自定义"),
                ),
              ),
              h(
                "div",
                { className: "box-grid" },
                h(
                  Field,
                  { title: "单个村民训练时间（秒）" },
                  h(NumberField, {
                    value: config.train_time_s,
                    min: 0.1,
                    step: 0.1,
                    onChange: (v) =>
                      setConfig((c) => ({
                        ...c,
                        train_time_s: v,
                        simple_nation: "custom",
                      })),
                  }),
                ),
                h(
                  Field,
                  { title: "每轮训练数量" },
                  h(NumberField, {
                    value: config.villagers_per_round,
                    min: 1,
                    max: 100,
                    onChange: (v) => set("villagers_per_round", v),
                  }),
                ),
              ),
              h(
                Field,
                { title: "相邻步骤间隔（ms）" },
                h(NumberField, {
                  value: config.simple_gap_ms,
                  max: 1000,
                  onChange: (v) => set("simple_gap_ms", v),
                }),
              ),
            ),
          ),
    ),
    h(
      "div",
      { className: "box-period" },
      h(
        "div",
        null,
        h("span", null, "每轮启动间隔"),
        h(
          "small",
          null,
          custom
            ? "顺序执行全部按键"
            : "Ctrl+0 → 选中 TC → 训练 × n → 0 → Ctrl+Alt+0",
        ),
      ),
      h(
        "strong",
        null,
        Number.isFinite(period) ? period.toFixed(period % 1 ? 1 : 0) : "—",
        h("small", null, " 秒"),
      ),
    ),
    h(
      "div",
      { className: "box-panel box-command" },
      h(
        "div",
        { className: "box-command-row" },
        h("span", null, `已完成 ${state.rounds || 0} 轮`),
      ),
      h(
        "div",
        { className: "box-actions" },
        h(
          Button,
          {
            primary: true,
            disabled: busy,
            onClick: () =>
              call(async () => {
                if (!state.running) await save();
                setState(await rpc("training_toggle"));
              }),
          },
          state.running ? "停止自动训练" : "开始自动训练",
        ),
        h(
          Button,
          {
            disabled,
            onClick: () =>
              call(async () => {
                await save();
                setMessage("设置已保存");
              }),
          },
          "保存设置",
        ),
        h(
          Button,
          {
            onClick: () =>
              window.dispatchEvent(new CustomEvent('box:open-overlay-settings',{detail:{kind:'training'}})),
          },
          "悬浮窗设置",
        ),
      ),
      h(
        "label",
        { className: "box-checkbox" },
        h("input", {
          type: "checkbox",
          checked: state.overlay_visible ?? config.overlay_visible,
          onChange: (e) =>
            call(async () =>
              setState(
                await rpc("training_overlay", { visible: e.target.checked }),
              ),
            ),
        }),
        "显示训练状态悬浮窗",
      ),
    ),
  );
}

function readWrong() {
  try {
    return JSON.parse(localStorage.getItem("box:practice:wrong") || "{}");
  } catch {
    return {};
  }
}
function readHistory() {
  try {
    return JSON.parse(localStorage.getItem("box:practice:history") || "[]");
  } catch {
    return [];
  }
}

export function PracticeTool() {
  useAddonPage();
  const [catalog, setCatalog] = React.useState(null),
    [civ, setCiv] = React.useState(null),
    [query, setQuery] = React.useState(""),
    [mode, setMode] = React.useState("learn"),
    [selected, setSelected] = React.useState([]),
    [count, setCount] = React.useState(10),
    [session, setSession] = React.useState(null),
    [wrong, setWrong] = React.useState(readWrong),
    [history, setHistory] = React.useState(readHistory),
    [now, setNow] = React.useState(Date.now()),
    [error, setError] = React.useState("");
  const active = React.useRef(null);
  active.current = session;
  React.useEffect(() => {
    fetch("/practice/catalog.json")
      .then((r) => r.json())
      .then(data => {
        setCatalog(data);
        const requested = new URLSearchParams(location.hash.split('?')[1] || '').get('civ');
        if(requested) setCiv(data.civilizations.find(c => c.id === requested) || null);
      })
      .catch((e) => setError(e.message));
  }, []);
  React.useEffect(() => {
    localStorage.setItem("box:practice:wrong", JSON.stringify(wrong));
  }, [wrong]);
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const available = React.useMemo(
    () => (catalog && civ ? catalog.available[civ.id] || [] : []),
    [catalog, civ],
  );
  const choose = (items) => items[Math.floor(Math.random() * items.length)];
  const start = (mistakesOnly = false) => {
    let pool = available.filter(
      (b) => !selected.length || selected.includes(b.id),
    );
    if (mistakesOnly)
      pool = available.filter((b) => (wrong[civ.id + ":" + b.id] || 0) > 0);
    if (!pool.length) {
      setError("请先选择要练习的建筑");
      return;
    }
    setError("");
    setSession({
      pool,
      target: choose(pool),
      total: Math.max(1, Math.min(500, Number(count) || 10)),
      progress: 0,
      correct: 0,
      errors: 0,
      first: false,
      paused: false,
      done: false,
      revealed: false,
      streak: 0,
      feedback: "按时代键，再按建筑键",
      start: Date.now(),
      pauseAt: 0,
      pauseTotal: 0,
    });
  };
  React.useEffect(() => {
    const handler = (e) => {
      const s = active.current;
      if (
        !s ||
        s.paused ||
        s.done ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      )
        return;
      const key = e.code.startsWith("Key") ? e.code.slice(3) : null;
      if (!key) return;
      e.preventDefault();
      const parts = s.target.key.split("-"),
        expected = parts[s.first ? 1 : 0];
      if (s.revealed) {
        if (key === expected) {
          if (s.first) advance(s, false);
          else setSession({ ...s, first: true });
        } else setSession({ ...s, first: false });
        return;
      }
      if (key === expected) {
        if (!s.first)
          setSession({
            ...s,
            first: true,
            feedback: "时代键正确，继续按建筑键",
          });
        else {
          setWrong((w) => ({
            ...w,
            [civ.id + ":" + s.target.id]: Math.max(
              0,
              (w[civ.id + ":" + s.target.id] || 0) - 1,
            ),
          }));
          advance(s, true);
        }
      } else {
        const streak = s.streak + 1;
        setWrong((w) => ({
          ...w,
          [civ.id + ":" + s.target.id]:
            (w[civ.id + ":" + s.target.id] || 0) + 1,
        }));
        setSession({
          ...s,
          errors: s.errors + 1,
          first: false,
          streak,
          revealed: streak >= 3,
          feedback:
            streak >= 3
              ? "已显示答案，按对应键进入下一题"
              : "按键错误，请从时代键重试",
        });
      }
    };
    function advance(s, correct) {
      const next = {
        ...s,
        progress: s.progress + 1,
        correct: s.correct + (correct ? 1 : 0),
        first: false,
        streak: 0,
        revealed: false,
        feedback: "按时代键，再按建筑键",
      };
      if (next.progress >= s.total) {
        next.done = true;
        next.end = Date.now();
        const row = {
          date: new Date().toISOString(),
          civilization: civ.name,
          total: s.total,
          correct: next.correct,
          errors: next.errors,
          seconds: Math.round((next.end - s.start - s.pauseTotal) / 1000),
        };
        setHistory((old) => {
          const rows = [row, ...old].slice(0, 50);
          localStorage.setItem("box:practice:history", JSON.stringify(rows));
          return rows;
        });
      } else next.target = choose(s.pool);
      setSession(next);
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [civ]);
  if (error && !catalog)
    return h("section", { className: "box-tools box-error" }, error);
  if (!catalog)
    return h("section", { className: "box-tools" }, "正在加载练习素材…");
  if (!civ)
    return h(
      "section",
      { className: "box-tools" },
      h(
        "header",
        { className: "box-page-heading" },
        h(
          "div",
          null,
          h("h1", null, "建筑快捷键练习"),
          h("p", null, "选择文明，练习时代键与建筑键。"),
        ),
        h("input", {
          className: "box-search",
          placeholder: "搜索文明…",
          value: query,
          onChange: (e) => setQuery(e.target.value),
        }),
      ),
      h(
        "div",
        { className: "box-civ-grid" },
        ...catalog.civilizations
          .filter(
            (c) => c.name.includes(query) || c.id.includes(query.toLowerCase()),
          )
          .map((c) =>
            h(
              "button",
              {
                className: "box-civ-card",
                key: c.id,
                onClick: () => {
                  setCiv(c);
                  setSelected([]);
                  setSession(null);
                },
              },
              h("img", { src: "/practice/" + c.icon, alt: "" }),
              h("strong", null, c.name),
            ),
          ),
      ),
    );
  const target = session?.target,
    elapsed = session
      ? Math.floor(
          ((session.done
            ? session.end
            : session.paused
              ? session.pauseAt
              : now) -
            session.start -
            session.pauseTotal) /
            1000,
        )
      : 0;
  const pause = () => {
    if (!session) return;
    if (session.paused)
      setSession({
        ...session,
        paused: false,
        pauseTotal: session.pauseTotal + Date.now() - session.pauseAt,
      });
    else setSession({ ...session, paused: true, pauseAt: Date.now() });
  };
  const wrongBuildings = available.filter(
    (b) => (wrong[civ.id + ":" + b.id] || 0) > 0,
  );
  return h(
    "section",
    { className: "box-tools box-practice" },
    h(
      "header",
      { className: "box-page-heading" },
      h(
        "div",
        null,
        h("h1", null, "建筑快捷键练习"),
        h("p", null, "按时代键 → 建筑键"),
      ),
      h(
        Button,
        {
          onClick: () => {
            setCiv(null);
            setSession(null);
          },
        },
        civ.name + " · 更换文明",
      ),
    ),
    h(
      "div",
      { className: "box-tabs" },
      ...[
        ["learn", "学习模式"],
        ["train", "训练模式"],
        ["wrong", "错题本"],
      ].map(([id, name]) =>
        h(
          Button,
          {
            key: id,
            primary: mode === id,
            onClick: () => {
              setMode(id);
              setSession(null);
            },
          },
          name,
        ),
      ),
    ),
    error && h("div", { className: "box-error" }, error),
    mode === "wrong"
      ? h(
          "div",
          { className: "box-panel" },
          h(
            "div",
            { className: "box-panel-heading" },
            h("h2", null, "易错建筑"),
            h(
              Button,
              {
                primary: true,
                onClick: () => {
                  setMode("train");
                  start(true);
                },
              },
              "练习错题",
            ),
          ),
          wrongBuildings.length
            ? h(
                "div",
                { className: "box-building-grid" },
                ...wrongBuildings.map((b) =>
                  h(
                    "div",
                    { className: "box-building", key: b.id },
                    h("img", { src: "/practice/" + b.icon, alt: "" }),
                    h("span", null, b.name),
                    h("kbd", null, b.key.split("-").slice(0, 2).join(" → ")),
                    h("small", null, `${wrong[civ.id + ":" + b.id]} 次`),
                  ),
                ),
              )
            : h("p", { className: "box-muted" }, "暂无错题"),
          h("h2", { className: "box-history-heading" }, "最近练习"),
          ...history
            .slice(0, 10)
            .map((row, index) =>
              h(
                "div",
                { className: "box-history", key: index },
                `${new Date(row.date).toLocaleDateString()} · ${row.civilization} · ${row.correct}/${row.total} · 错误 ${row.errors} 次 · ${row.seconds} 秒`,
              ),
            ),
        )
      : h(
          React.Fragment,
          null,
          h(
            "div",
            { className: "box-panel box-practice-controls" },
            h(Button, { primary: true, onClick: () => start() }, "开始练习"),
            h(
              Button,
              { disabled: !session || session.done, onClick: pause },
              session?.paused ? "继续" : "暂停",
            ),
            h(Button, { onClick: () => setSession(null) }, "重置"),
            h(
              "label",
              { className: "box-count" },
              "练习次数",
              h(NumberField, {
                value: count,
                min: 1,
                max: 500,
                onChange: setCount,
              }),
            ),
          ),
          h(
            "div",
            { className: "box-target" },
            target && h("img", { src: "/practice/" + target.icon, alt: "" }),
            h(
              "div",
              null,
              h(
                "span",
                { className: "box-muted" },
                session?.done
                  ? "练习完成"
                  : session?.paused
                    ? "已暂停"
                    : session?.feedback || "选择建筑，点击开始练习",
              ),
              h(
                "h2",
                null,
                session?.done ? "本轮已完成" : target?.name || "等待开始",
              ),
              h(
                "div",
                { className: "box-answer" },
                target && (mode === "learn" || session.revealed)
                  ? target.key.split("-").slice(0, 2).join(" → ")
                  : "时代键 → 建筑键",
              ),
            ),
          ),
          h(
            "div",
            { className: "box-stats" },
            ...[
              [`正确 ${session?.correct || 0}`],
              [`错误 ${session?.errors || 0}`],
              [`用时 ${Math.max(0, elapsed)} 秒`],
              [`进度 ${session?.progress || 0}/${session?.total || 0}`],
            ].map(([text]) => h("span", { key: text }, text)),
          ),
          h(
            "div",
            { className: "box-panel" },
            h(
              "div",
              { className: "box-panel-heading" },
              h("h2", null, "建筑选择"),
              h("span", { className: "box-muted" }, "未勾选时练习全部建筑"),
            ),
            ...["Q", "W", "E", "R"].map((age, index) => {
              const buildings = available.filter((b) =>
                b.key.startsWith(age + "-"),
              );
              if (!buildings.length) return null;
              const all = buildings.every((b) => selected.includes(b.id));
              return h(
                "div",
                { className: "box-age-group", key: age },
                h(
                  "div",
                  { className: "box-panel-heading" },
                  h(
                    "h3",
                    null,
                    `时代 ${["I", "II", "III", "IV"][index]} / ${age}`,
                  ),
                  h(
                    Button,
                    {
                      onClick: () =>
                        setSelected(
                          all
                            ? selected.filter(
                                (id) => !buildings.some((b) => b.id === id),
                              )
                            : [
                                ...new Set([
                                  ...selected,
                                  ...buildings.map((b) => b.id),
                                ]),
                              ],
                        ),
                    },
                    all ? "取消选择" : "全选",
                  ),
                ),
                h(
                  "div",
                  { className: "box-building-grid" },
                  ...buildings.map((b) =>
                    h(
                      "label",
                      { className: "box-building", key: b.id },
                      h("input", {
                        type: "checkbox",
                        checked: selected.includes(b.id),
                        onChange: (e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, b.id]
                              : selected.filter((id) => id !== b.id),
                          ),
                      }),
                      h("img", { src: "/practice/" + b.icon, alt: "" }),
                      h("span", null, b.name),
                      h("kbd", null, b.key.split("-").slice(0, 2).join(" → ")),
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
  );
}
