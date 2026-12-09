import {
  c as Z,
  r as n,
  Y as Ze,
  d as qe,
  at as Je,
  au as Qe,
  av as et,
  u as tt,
  Z as rt,
  aw as nt,
  ax as st,
  ay as ot,
  az as at,
  aA as xe,
  aB as we,
  aC as it,
  aD as ct,
  aE as ae,
  j as r,
  a1 as ut,
  a9 as lt,
  b as C,
  X as dt,
  aF as ht,
  T as P,
  k as z,
  aG as ft,
  aH as mt,
  l as I,
  aI as pt,
  f as gt,
  ai as xt,
  aJ as wt,
  aK as bt,
  aL as yt,
  aM as vt,
  aN as St,
  aO as Nt,
  aP as kt,
  aQ as jt,
} from "./index-D5ybXYOu.js";
import { a as Mt, L as Et } from "./lock-DUC4Ym_u.js";
const Me = {
  name: "chevron-left",
  size: 24,
  node: [["path", { d: "m15 18-6-6 6-6", key: "1wnfg3" }]],
};
Me.node;
const Ct = Z(Me);
const Ee = {
  name: "mouse-pointer",
  size: 24,
  node: [
    ["path", { d: "M12.586 12.586 19 19", key: "ea5xo7" }],
    [
      "path",
      {
        d: "M3.688 3.037a.497.497 0 0 0-.651.651l6.5 15.999a.501.501 0 0 0 .947-.062l1.569-6.083a2 2 0 0 1 1.448-1.479l6.124-1.579a.5.5 0 0 0 .063-.947z",
        key: "277e5u",
      },
    ],
  ],
};
Ee.node;
const Rt = Z(Ee);
const Ce = {
  name: "pause",
  size: 24,
  node: [
    [
      "rect",
      { x: "14", y: "3", width: "5", height: "18", rx: "1", key: "kaeet6" },
    ],
    [
      "rect",
      { x: "5", y: "3", width: "5", height: "18", rx: "1", key: "1wsw3u" },
    ],
  ],
};
Ce.node;
const At = Z(Ce);
const Re = {
  name: "rotate-ccw",
  size: 24,
  node: [
    [
      "path",
      { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", key: "1357e3" },
    ],
    ["path", { d: "M3 3v5h5", key: "1xhq8a" }],
  ],
};
Re.node;
const Pt = Z(Re),
  Ae = "aoe4bo:overlay:opacity",
  ce = 10,
  R = 100,
  U = 10,
  ie = Array.from({ length: (R - ce) / U + 1 }, (c, s) => R - s * U);
function le(c) {
  const s = typeof c == "number" ? c : Number.parseInt(String(c ?? ""), 10);
  if (!Number.isFinite(s)) return R;
  const a = Math.min(R, Math.max(ce, s)),
    m = Math.round(a / U) * U;
  return Math.min(R, Math.max(ce, m));
}
function zt(c) {
  const s = ie.indexOf(le(c));
  return ie[(s + 1) % ie.length];
}
function It() {
  if (typeof window > "u") return R;
  try {
    return le(window.localStorage.getItem(Ae));
  } catch {
    return R;
  }
}
function Ot(c) {
  if (!(typeof window > "u"))
    try {
      window.localStorage.setItem(Ae, String(le(c)));
    } catch {}
}
function Ht() {
  const [c, s] = n.useState(() => It()),
    a = n.useCallback(() => {
      s((m) => zt(m));
    }, []);
  return (
    n.useEffect(() => {
      Ot(c);
    }, [c]),
    { opacity: c, cycle: a }
  );
}
function Tt(c) {
  const [s, a] = n.useState(0),
    [m, l] = n.useState(!1),
    [g, q] = n.useState(!1),
    N = n.useRef(0),
    E = n.useRef(0),
    k = n.useRef(null),
    b = n.useRef(null);
  n.useEffect(() => {
    if (!m) {
      b.current !== null &&
        (window.clearInterval(b.current), (b.current = null));
      return;
    }
    k.current = performance.now();
    const x = () => {
      const y = k.current;
      if (y === null) return;
      const h = N.current + (performance.now() - y) / 1e3;
      ((E.current = h), a(Math.round(h * 10) / 10));
    };
    return (
      x(),
      (b.current = window.setInterval(x, 100)),
      () => {
        (b.current !== null &&
          (window.clearInterval(b.current), (b.current = null)),
          k.current !== null && ((N.current = E.current), (k.current = null)));
      }
    );
  }, [m]);
  const O = n.useCallback(() => l((x) => !x), []),
    A = n.useCallback((x) => l(x), []),
    d = n.useCallback(() => {
      ((N.current = 0), (E.current = 0), (k.current = null), l(!1), a(0));
    }, []),
    D = n.useCallback(() => q((x) => !x), []),
    J = n.useCallback((x, y) => {
      const h = Math.max(0, x);
      ((N.current = h),
        (E.current = h),
        (k.current = y ? performance.now() : null),
        a(Math.round(h * 10) / 10),
        l(y));
    }, []),
    Q = c !== void 0 && s >= c - 3 && s < c;
  return {
    elapsed: s,
    isRunning: m,
    isAutoAdvance: g,
    isApproachingNext: Q,
    toggle: O,
    reset: d,
    setClock: J,
    setRunning: A,
    toggleMode: D,
  };
}
const be = "aoe4bo:runner:collapsed",
  ye = 720 * 60,
  Lt = "aoe4bo:overlay:steps",
  _t = 2,
  ve = 5,
  ue = "aoe4bo:overlay:size",
  Se = "aoe4bo:overlay:size-rev",
  Ne = "2",
  Pe = 260,
  ke = 900,
  ze = 140,
  Wt = 480,
  Dt = 0.6,
  Ft = 4;
function je(c) {
  return !Number.isFinite(c) || c <= 0 ? 1 : Math.min(Ft, Math.max(Dt, c / Wt));
}
const $t = [
  { edge: "top", className: "left-2 right-2 top-0 h-2 cursor-ns-resize" },
  { edge: "bottom", className: "left-2 right-2 bottom-0 h-2 cursor-ns-resize" },
  { edge: "left", className: "top-2 bottom-2 left-0 w-2 cursor-ew-resize" },
  { edge: "right", className: "top-2 bottom-2 right-0 w-2 cursor-ew-resize" },
  { edge: "top-left", className: "left-0 top-0 h-3 w-3 cursor-nwse-resize" },
  { edge: "top-right", className: "right-0 top-0 h-3 w-3 cursor-nesw-resize" },
  {
    edge: "bottom-left",
    className: "bottom-0 left-0 h-3 w-3 cursor-nesw-resize",
  },
  {
    edge: "bottom-right",
    className: "bottom-0 right-0 h-3 w-3 cursor-nwse-resize",
  },
];
function Yt() {
  try {
    if (window.localStorage.getItem(Se) !== Ne)
      return (
        window.localStorage.removeItem(ue),
        window.localStorage.setItem(Se, Ne),
        null
      );
    const c = window.localStorage.getItem(ue);
    if (!c) return null;
    const s = JSON.parse(c),
      a = Number(s.width),
      m = Number(s.height);
    if (Number.isFinite(a) && Number.isFinite(m) && a >= Pe && m >= ze)
      return { width: Math.round(a), height: Math.round(m) };
  } catch {}
  return null;
}
function Bt() {
  try {
    const c = window.location.hash.includes("?")
        ? window.location.hash.slice(window.location.hash.indexOf("?") + 1)
        : "",
      s = Number(new URLSearchParams(window.location.search || c).get("steps"));
    if (Number.isFinite(s) && s > 0)
      return Math.min(ve, Math.max(1, Math.round(s)));
    const a = Number(window.localStorage.getItem(Lt));
    if (Number.isFinite(a) && a > 0)
      return Math.min(ve, Math.max(1, Math.round(a)));
  } catch {}
  return _t;
}
function Vt() {
  const { id: c } = Ze(),
    s = vt(),
    [a, m] = n.useState(void 0),
    [l, g] = n.useState(0),
    [q] = n.useState(Bt),
    { fontSize: N } = qe(),
    [E, k] = n.useState(() => je(window.innerWidth));
  (n.useEffect(() => {
    const e = () => k(je(window.innerWidth));
    return (
      window.addEventListener("resize", e),
      () => window.removeEventListener("resize", e)
    );
  }, []),
    n.useEffect(() => {
      const e = Math.round(N * E * 10) / 10;
      return (
        (document.documentElement.style.fontSize = `${e}px`),
        () => {
          document.documentElement.style.fontSize = `${N}px`;
        }
      );
    }, [N, E]));
  const b = n.useRef(s ? Yt() : null),
    O = n.useRef(!b.current),
    A = n.useRef(null),
    [d, D] = n.useState(!1),
    [J, Q] = n.useState(!1),
    [x, y] = n.useState(!1),
    [h, Ie] = n.useState(() => {
      try {
        return sessionStorage.getItem(be) === "1";
      } catch {
        return !1;
      }
    });
  Je();
  const [Oe, de] = n.useState({});
  n.useEffect(() => {
    if (!s) return;
    let e = !1;
    Qe().then((o) => {
      !e && o && de(o.hotkeys);
    });
    const t = et((o) => de(o));
    return () => {
      ((e = !0), t());
    };
  }, [s]);
  const ee = (e, t) => Oe[e] ?? t,
    { opacity: H, cycle: te } = Ht(),
    { language: He, t: i } = tt();
  n.useEffect(
    () => (
      document.documentElement.classList.add("runner-overlay"),
      s && document.documentElement.classList.add("desktop-overlay"),
      () => {
        (document.documentElement.classList.remove("runner-overlay"),
          document.documentElement.classList.remove("desktop-overlay"));
      }
    ),
    [s],
  );
  const F = n.useRef(null),
    he = n.useRef(null),
    fe = n.useRef(""),
    $ = n.useRef({ width: 0, height: 0 });
  (n.useEffect(() => {
    try {
      sessionStorage.setItem(be, h ? "1" : "0");
    } catch {}
  }, [h]),
    n.useEffect(() => {
      m(c ? rt(c) : null);
    }, [c]));
  const w = a?.steps.length ?? 0,
    Te = a?.steps[l + 1]?.timeSeconds,
    {
      elapsed: Y,
      isRunning: v,
      isAutoAdvance: j,
      isApproachingNext: Le,
      toggle: T,
      reset: L,
      setClock: M,
      setRunning: B,
      toggleMode: _,
    } = Tt(Te),
    [p, _e] = n.useState(nt);
  n.useEffect(() => st(_e), []);
  const W = n.useRef(!1),
    K = n.useRef(0),
    re = n.useRef(v);
  if (
    (n.useEffect(() => {
      re.current = v;
    }, [v]),
    n.useEffect(() => {
      if (!p.autoStart) return;
      let e = !1;
      const t = (u) => {
          if (e || !xe(u)) return;
          const f = jt(u, p.offsetSeconds);
          if (((K.current = u), !Number.isFinite(f) || f < 0 || f > ye)) {
            M(0, !0);
            return;
          }
          M(f, !0);
        },
        o = ot((u) => t(u.startedAt));
      return () => {
        ((e = !0), o());
      };
    }, [p.autoStart, p.offsetSeconds, M, B]),
    n.useEffect(() => {
      if (!p.autoStart) return;
      let e = !1;
      return (
        at().then((t) => {
          if (e || !t || !xe(t.startedAt)) return;
          K.current = t.startedAt;
          const o = Math.max(0, t.elapsedMs ?? 0) / 1e3 + p.offsetSeconds;
          ((W.current = t.paused),
            M(o, !t.paused),
            we(
              `initial state paused=${t.paused} game=${(t.elapsedMs ?? 0) / 1e3}s`,
            ));
        }),
        () => {
          e = !0;
        }
      );
    }, [p.autoStart, p.offsetSeconds, M]),
    n.useEffect(() => {
      if (p.autoStart)
        return it(({ paused: e, elapsedMs: t }) => {
          we(
            `pause event paused=${e} game=${(t ?? 0) / 1e3}s running=${re.current} autoPaused=${W.current} offset=${p.offsetSeconds}`,
          );
          const o = typeof t == "number" ? t / 1e3 + p.offsetSeconds : null,
            u =
              o !== null && Number.isFinite(o) && o >= 0 && o <= ye ? o : null;
          if (e) {
            if (!re.current) return;
            ((W.current = !0), u !== null && K.current > 0 ? M(u, !1) : B(!1));
          } else
            W.current &&
              ((W.current = !1),
              u !== null && K.current > 0 ? M(u, !0) : B(!0));
        });
    }, [p.autoStart, p.offsetSeconds, M, B]),
    n.useEffect(() => {
      if (!a || !j || !v) return;
      let e = l;
      for (; e + 1 < a.steps.length; ) {
        const t = a.steps[e + 1];
        if (t.timeSeconds === void 0 || Y < t.timeSeconds) break;
        e += 1;
      }
      e !== l && g(e);
    }, [Y, j, v, l, a]),
    n.useEffect(() => {
      if (!a) return;
      const e = (t) => {
        switch (t.code) {
          case "ArrowRight":
          case "KeyD":
          case "Enter":
            (t.preventDefault(), g((o) => Math.min(a.steps.length - 1, o + 1)));
            break;
          case "ArrowLeft":
          case "KeyA":
          case "Backspace":
            (t.preventDefault(), g((o) => Math.max(0, o - 1)));
            break;
          case "Space":
            (t.preventDefault(), T());
            break;
          case "KeyR":
            (t.preventDefault(), L(), g(0));
            break;
          case "KeyM":
            (t.preventDefault(), _());
            break;
        }
      };
      return (
        window.addEventListener("keydown", e),
        () => window.removeEventListener("keydown", e)
      );
    }, [a, T, L, _]),
    n.useEffect(() => {
      if (a)
        return ct((e) => {
          switch (e.type) {
            case "prev":
              g((t) => Math.max(0, t - 1));
              break;
            case "next":
              g((t) => Math.min(a.steps.length - 1, t + 1));
              break;
            case "toggle":
              T();
              break;
            case "reset":
              (L(), g(0));
              break;
            case "mode":
              _();
              break;
            case "opacity":
              te();
              break;
            case "hotspot":
              Q(!!e.hotspot);
              break;
            case "interactive":
              D(!!e.interactive);
              break;
          }
        });
    }, [a, T, L, _, te]),
    n.useLayoutEffect(() => {
      if (!s) return;
      const e = () => {
        const t = he.current;
        if (!t) return;
        const o = t.getBoundingClientRect(),
          u = [
            Math.round(o.left),
            Math.round(o.top),
            Math.round(o.width),
            Math.round(o.height),
          ].join(",");
        u !== fe.current &&
          ((fe.current = u),
          St({ x: o.left, y: o.top, width: o.width, height: o.height }));
      };
      return (
        e(),
        window.addEventListener("resize", e),
        () => window.removeEventListener("resize", e)
      );
    }),
    n.useEffect(() => {
      if (!s) return;
      const e = b.current;
      e && (($.current = e), ae(e.width, e.height));
    }, [s]),
    n.useLayoutEffect(() => {
      if (!O.current) return;
      const e = F.current;
      if (!e) return;
      const t = 2;
      let o = 0;
      const u = () => {
          if (((o = 0), !O.current)) return;
          if (s) {
            const V = Math.round(e.offsetWidth),
              G = Math.min(Math.round(e.offsetHeight), ke);
            V > 0 &&
              G > 0 &&
              ($.current.width !== V || $.current.height !== G) &&
              (($.current = { width: V, height: G }), ae(V, G));
            return;
          }
          const Xe = Math.max(0, window.outerWidth - window.innerWidth),
            Ve = Math.max(0, window.outerHeight - window.innerHeight),
            se = e.offsetWidth + Xe,
            oe = Math.min(e.offsetHeight + Ve, ke),
            Ge = se > window.outerWidth || oe > window.outerHeight,
            Ue = window.outerWidth - se > t || window.outerHeight - oe > t;
          if (Ge || Ue)
            try {
              window.resizeTo(se, oe);
            } catch {}
        },
        f = () => {
          o || (o = window.requestAnimationFrame(u));
        },
        S = new ResizeObserver(f);
      return (
        S.observe(e),
        f(),
        () => {
          (S.disconnect(), o && window.cancelAnimationFrame(o));
        }
      );
    }, [a, s]),
    a === void 0)
  )
    return r.jsx("div", {
      className: "text-foreground",
      style: { background: "hsl(var(--background) / 0.95)" },
    });
  if (a === null)
    return r.jsxs("main", {
      ref: F,
      className:
        "flex flex-col items-center justify-center gap-3 px-6 py-6 text-center text-foreground",
      style: { background: "hsl(var(--background) / 0.95)" },
      children: [
        r.jsx("h1", {
          className: "font-display text-lg font-bold text-primary",
          children: i.runner.buildNotFound,
        }),
        r.jsx("p", {
          className: "text-sm text-muted-foreground",
          children: i.runner.buildNotFoundBody,
        }),
        r.jsx("button", {
          type: "button",
          onClick: () => window.close(),
          className:
            "focus-ring mt-1 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
          children: i.runner.closeWindow,
        }),
      ],
    });
  const ne = ut(a.civilization);
  a.steps[l];
  const We = a.steps.slice(l, l + q),
    De = w > 0 ? ((l + 1) / w) * 100 : 0,
    me = () => g((e) => Math.min(w - 1, e + 1)),
    pe = () => g((e) => Math.max(0, e - 1)),
    Fe = () => {
      const e = !d;
      (D(e), Nt(e));
    },
    $e = (e) => (t) => {
      !s ||
        !d ||
        (t.preventDefault(),
        t.stopPropagation(),
        t.currentTarget.setPointerCapture(t.pointerId),
        (A.current = {
          edge: e,
          startX: t.screenX,
          startY: t.screenY,
          startW: window.innerWidth,
          startH: window.innerHeight,
          lastW: window.innerWidth,
          lastH: window.innerHeight,
        }),
        (O.current = !1));
    },
    Ye = (e) => {
      const t = A.current;
      if (!t) return;
      e.preventDefault();
      const o = e.screenX - t.startX,
        u = e.screenY - t.startY;
      let f = t.startW,
        S = t.startH;
      (t.edge.includes("right") && (f = t.startW + o),
        t.edge.includes("left") && (f = t.startW - o),
        t.edge.includes("bottom") && (S = t.startH + u),
        t.edge.includes("top") && (S = t.startH - u),
        (f = Math.max(Pe, Math.round(f))),
        (S = Math.max(ze, Math.round(S))),
        (t.lastW = f),
        (t.lastH = S),
        ae(f, S, {
          fromLeft: t.edge.includes("left"),
          fromTop: t.edge.includes("top"),
        }));
    },
    ge = (e) => {
      const t = A.current;
      if (t) {
        A.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {}
        try {
          window.localStorage.setItem(
            ue,
            JSON.stringify({ width: t.lastW, height: t.lastH }),
          );
        } catch {}
        s &&
          (t.edge.includes("left") || t.edge.includes("right")) &&
          window.requestAnimationFrame(() => {
            const o = F.current;
            if (!o) return;
            const u = Math.ceil(o.getBoundingClientRect().height);
            u > window.innerHeight + 1 && kt(u);
          });
      }
    },
    Be = !h && (w > 1 || (s && w > 0)),
    X = !j && w > 0 && (!s || d),
    Ke = s
      ? { opacity: H / 100 }
      : { background: "hsl(var(--background) / 0.95)", opacity: H / 100 };
  return r.jsxs("div", {
    className: "relative",
    children: [
      r.jsxs("main", {
        ref: F,
        className: C(
          "relative flex flex-col text-foreground",
          s && "overlay-glass",
          d && "ring-1 ring-inset ring-primary/60",
        ),
        style: Ke,
        children: [
          r.jsxs("div", {
            onPointerDown: (e) => {
              if (e.button !== 0 || !s) return;
              const t = e.target;
              !t ||
                !e.currentTarget.contains(t) ||
                t.closest("button,a,input") ||
                pt();
            },
            className: C(
              "flex flex-col gap-1 border-b border-border px-2 py-1",
              s && "drag-region",
            ),
            children: [
              r.jsxs("div", {
                className: "flex min-w-0 items-baseline gap-2",
                children: [
                  r.jsx("h1", {
                    className:
                      "min-w-0 flex-1 truncate font-display text-sm font-normal text-primary",
                    children: a.name,
                  }),
                  r.jsxs("span", {
                    className:
                      "min-w-0 max-w-[45%] shrink-0 truncate text-sm text-muted-foreground",
                    children: [
                      ne ? lt(ne, He) : i.runner.unknownCiv,
                      a.matchup ? ` • ${a.matchup}` : "",
                    ],
                  }),
                ],
              }),
              r.jsxs("div", {
                className: "flex items-center justify-end gap-1",
                children: [
                  h &&
                    w > 0 &&
                    r.jsxs("span", {
                      className: "text-sm tabular-nums text-muted-foreground",
                      children: [l + 1, "/", w],
                    }),
                  r.jsx("button", {
                    type: "button",
                    onClick: (e) => {
                      (e.stopPropagation(), te());
                    },
                    "data-testid": "overlay-opacity",
                    "aria-label": i.runner.opacity(H),
                    title: `${i.runner.opacity(H)} · ${ee("opacity", "Shift+F8")}`,
                    className:
                      "focus-ring shrink-0 rounded border border-border px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground",
                    children: i.runner.opacity(H),
                  }),
                  s &&
                    r.jsxs(r.Fragment, {
                      children: [
                        r.jsxs("span", {
                          className: "relative inline-flex shrink-0",
                          children: [
                            r.jsx("button", {
                              ref: he,
                              "data-testid": "overlay-lock",
                              type: "button",
                              onClick: (e) => {
                                (e.stopPropagation(), Fe());
                              },
                              onPointerEnter: () => y(!0),
                              onPointerLeave: () => y(!1),
                              onFocus: () => y(!0),
                              onBlur: () => y(!1),
                              "aria-label": `${d ? i.runner.lockOff : i.runner.lockOn} (${ee("interactive", "Shift+F5")})`,
                              "aria-pressed": d,
                              className: C(
                                "focus-ring flex h-7 w-7 shrink-0 items-center justify-center rounded transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10",
                                d
                                  ? "bg-primary/20 text-white hover:bg-primary/30"
                                  : J
                                    ? "bg-white/15 text-white"
                                    : "text-white/60 hover:bg-muted/50 hover:text-white",
                              ),
                              children: d
                                ? r.jsx(Mt, {
                                    className: "h-4 w-4",
                                    strokeWidth: 2.25,
                                    "aria-hidden": !0,
                                  })
                                : r.jsx(Et, {
                                    className: "h-4 w-4",
                                    strokeWidth: 2.25,
                                    "aria-hidden": !0,
                                  }),
                            }),
                            x &&
                              d &&
                              r.jsx("span", {
                                role: "tooltip",
                                className:
                                  "pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded border border-border bg-popover px-2 py-0.5 text-xs text-popover-foreground shadow-md",
                                children: ee("interactive", "Shift+F5"),
                              }),
                          ],
                        }),
                        r.jsx("button", {
                          type: "button",
                          "data-testid": "overlay-close",
                          disabled: !d,
                          onClick: (e) => {
                            (e.stopPropagation(), d && ht());
                          },
                          "aria-label": d
                            ? i.runner.closeOverlay
                            : i.runner.closeLockedHint,
                          title: d
                            ? i.runner.closeOverlay
                            : i.runner.closeLockedHint,
                          className:
                            "focus-ring flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10",
                          children: r.jsx(dt, {
                            className: "h-4 w-4",
                            "aria-hidden": !0,
                          }),
                        }),
                      ],
                    }),
                  w > 1 &&
                    r.jsxs(P, {
                      children: [
                        r.jsx(z, {
                          asChild: !0,
                          children: r.jsx("button", {
                            type: "button",
                            "data-testid": "overlay-collapse",
                            "aria-label": h
                              ? i.runner.expandControls
                              : i.runner.collapseControls,
                            onClick: (e) => {
                              (e.stopPropagation(), Ie((t) => !t));
                            },
                            className:
                              "focus-ring flex h-7 w-7 shrink-0 items-center justify-center rounded [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 text-muted-foreground transition-colors hover:text-foreground",
                            children: h
                              ? r.jsx(ft, { className: "h-4 w-4" })
                              : r.jsx(mt, { className: "h-4 w-4" }),
                          }),
                        }),
                        r.jsx(I, {
                          side: "bottom",
                          sideOffset: 6,
                          collisionPadding: 8,
                          children: h
                            ? i.runner.expandControls
                            : i.runner.collapseControls,
                        }),
                      ],
                    }),
                ],
              }),
            ],
          }),
          Be &&
            r.jsxs("div", {
              onClick: (e) => e.stopPropagation(),
              onContextMenu: (e) => e.stopPropagation(),
              className:
                "flex items-center gap-1 border-b border-border px-2 py-1",
              children: [
                r.jsxs(P, {
                  children: [
                    r.jsx(z, {
                      asChild: !0,
                      children: r.jsx("button", {
                        type: "button",
                        "data-testid": "overlay-prev",
                        "aria-label": i.runner.previousStep,
                        disabled: l === 0,
                        onClick: pe,
                        className:
                          "focus-ring flex h-8 w-8 items-center justify-center rounded [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground",
                        children: r.jsx(Ct, { className: "h-4 w-4" }),
                      }),
                    }),
                    r.jsx(I, {
                      side: "bottom",
                      sideOffset: 6,
                      collisionPadding: 8,
                      children: i.runner.previousStep,
                    }),
                  ],
                }),
                r.jsxs("span", {
                  className: "px-1 text-sm tabular-nums text-muted-foreground",
                  children: [
                    r.jsx("span", {
                      className: "text-foreground",
                      children: l + 1,
                    }),
                    "/",
                    w,
                  ],
                }),
                r.jsx("div", {
                  className: "mx-auto flex items-center gap-1.5",
                  children: r.jsx("span", {
                    className: C(
                      "font-mono text-base tabular-nums text-foreground",
                      j && v && Le && "timer-pulse text-primary",
                    ),
                    children: gt(Math.floor(Y)),
                  }),
                }),
                r.jsxs(P, {
                  children: [
                    r.jsx(z, {
                      asChild: !0,
                      children: r.jsx("button", {
                        type: "button",
                        "data-testid": "overlay-play",
                        "aria-label": v ? i.runner.pause : i.runner.play,
                        onClick: T,
                        className:
                          "focus-ring flex h-8 w-8 items-center justify-center rounded [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground",
                        children: v
                          ? r.jsx(At, { className: "h-4 w-4" })
                          : r.jsx(xt, { className: "h-4 w-4" }),
                      }),
                    }),
                    r.jsx(I, {
                      side: "bottom",
                      sideOffset: 6,
                      collisionPadding: 8,
                      children: v ? i.runner.pause : i.runner.play,
                    }),
                  ],
                }),
                r.jsxs(P, {
                  children: [
                    r.jsx(z, {
                      asChild: !0,
                      children: r.jsx("button", {
                        type: "button",
                        "data-testid": "overlay-reset",
                        "aria-label": i.runner.resetTimer,
                        onClick: () => {
                          (L(), g(0));
                        },
                        className:
                          "focus-ring flex h-8 w-8 items-center justify-center rounded [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground",
                        children: r.jsx(Pt, { className: "h-4 w-4" }),
                      }),
                    }),
                    r.jsx(I, {
                      side: "bottom",
                      sideOffset: 6,
                      collisionPadding: 8,
                      children: i.runner.resetTimer,
                    }),
                  ],
                }),
                r.jsxs(P, {
                  children: [
                    r.jsx(z, {
                      asChild: !0,
                      children: r.jsx("button", {
                        type: "button",
                        "aria-label": j
                          ? i.runner.manualMode
                          : i.runner.autoAdvance,
                        onClick: _,
                        className: C(
                          "focus-ring flex h-8 w-8 items-center justify-center rounded [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 transition-colors hover:bg-muted/50",
                          j
                            ? "text-primary"
                            : "text-muted-foreground hover:text-foreground",
                        ),
                        children: j
                          ? r.jsx(wt, { className: "h-4 w-4" })
                          : r.jsx(Rt, { className: "h-4 w-4" }),
                      }),
                    }),
                    r.jsx(I, {
                      side: "bottom",
                      sideOffset: 6,
                      collisionPadding: 8,
                      children: j ? i.runner.manualMode : i.runner.autoAdvance,
                    }),
                  ],
                }),
                r.jsxs(P, {
                  children: [
                    r.jsx(z, {
                      asChild: !0,
                      children: r.jsx("button", {
                        type: "button",
                        "data-testid": "overlay-next",
                        "aria-label": i.runner.nextStep,
                        disabled: l >= w - 1,
                        onClick: me,
                        className:
                          "focus-ring flex h-8 w-8 items-center justify-center rounded [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground",
                        children: r.jsx(bt, { className: "h-4 w-4" }),
                      }),
                    }),
                    r.jsx(I, {
                      side: "bottom",
                      sideOffset: 6,
                      collisionPadding: 8,
                      children: i.runner.nextStep,
                    }),
                  ],
                }),
              ],
            }),
          r.jsx("div", {
            onClick: X ? me : void 0,
            onContextMenu: X
              ? (e) => {
                  (e.preventDefault(), pe());
                }
              : void 0,
            className: C(
              "relative px-2 pb-3 pt-2",
              X && "group cursor-pointer",
            ),
            children: r.jsx("div", {
              className: "space-y-1.5",
              children: We.map((e, t) =>
                r.jsx(
                  yt,
                  {
                    step: e,
                    civ: ne,
                    targetReached:
                      e.timeSeconds !== void 0 && Y >= e.timeSeconds,
                    showAdvanceHint: t === 0 && X,
                    className: t === 0 ? "step-enter" : "opacity-80",
                  },
                  `${l}-${t}`,
                ),
              ),
            }),
          }),
          r.jsx("div", {
            className: "absolute bottom-0 left-0 h-0.5 w-full bg-muted",
            children: r.jsx("div", {
              className:
                "h-full bg-primary transition-[width] duration-300 ease-out",
              style: { width: `${De}%` },
            }),
          }),
        ],
      }),
      s && d
        ? $t.map(({ edge: e, className: t }) =>
            r.jsx(
              "div",
              {
                role: "separator",
                "aria-label": i.runner.resize,
                "data-testid": `overlay-resize-${e}`,
                onPointerDown: $e(e),
                onPointerMove: Ye,
                onPointerUp: ge,
                onPointerCancel: ge,
                className: C("overlay-resize-handle absolute z-40", t),
              },
              e,
            ),
          )
        : null,
    ],
  });
}
export { Vt as default };
