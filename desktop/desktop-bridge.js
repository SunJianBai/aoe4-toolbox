/* Public desktop contract adapter. No original Tauri runtime is executed. */
(() => {
  // New merged profiles start in the original dark/gold theme; existing choices stay intact.
  if (localStorage.getItem("box:desktop:initialized") === null) {
    localStorage.setItem("aoe4bo:theme", "dark");
    localStorage.setItem("box:desktop:initialized", "1");
  }
  let desktop,
    next = 1;
  const pending = new Map(),
    listeners = new Map(),
    callbacks = new Map();
  const ready = new Promise((resolve) => {
    const connect = () =>
      new QWebChannel(qt.webChannelTransport, (channel) => {
        desktop = channel.objects.desktop;
        desktop.response.connect((id, json) => {
          const p = pending.get(id);
          if (!p) return;
          pending.delete(id);
          const result = JSON.parse(json);
          result.error
            ? p.reject(new Error(result.error))
            : p.resolve(result.value);
        });
        desktop.event.connect((name, json) => emit(name, JSON.parse(json)));
        resolve();
      });
    if (typeof QWebChannel !== "undefined") connect();
    else document.addEventListener("DOMContentLoaded", connect, { once: true });
  });
  function emit(name, value) {
    for (const fn of [...(listeners.get(name) || [])])
      try {
        fn(value);
      } catch (e) {
        console.error(e);
      }
    window.dispatchEvent(new CustomEvent(name, { detail: value }));
  }
  async function invoke(command, args = {}) {
    if (command === "plugin:event|listen") {
      const id = String(next++),
        fn = (payload) =>
          callbacks.get(args.handler)?.({ event: args.event, id, payload });
      subscribe(args.event, fn);
      callbacks.set("listener:" + id, { name: args.event, fn });
      return id;
    }
    if (command === "plugin:event|unlisten") {
      const key = "listener:" + args.eventId,
        l = callbacks.get(key);
      if (l) {
        listeners.get(l.name)?.delete(l.fn);
        callbacks.delete(key);
      }
      return;
    }
    if (command === "plugin:event|emit" || command === "plugin:event|emit_to") {
      emit(args.event, args.payload);
      return;
    }
    await ready;
    return new Promise((resolve, reject) => {
      const id = String(next++);
      pending.set(id, { resolve, reject });
      desktop.request(id, command, JSON.stringify(args));
    });
  }
  function subscribe(name, fn) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
    return () => listeners.get(name)?.delete(fn);
  }
  window.__TAURI_INTERNALS__ = {
    metadata: {
      currentWindow: { label: window.__BOX_LABEL__ || "main" },
      currentWebview: { label: window.__BOX_LABEL__ || "main" },
    },
    invoke,
    transformCallback(fn, once = false) {
      const id = next++;
      callbacks.set(
        id,
        once
          ? (...args) => {
              callbacks.delete(id);
              fn(...args);
            }
          : fn,
      );
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
    convertFileSrc(path) {
      return path;
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
  const events = {
    onWindowStateChanged: "aoe:window-state",
    onMatchupOpenRoute: "aoe:matchup-open-route",
    onPostgameOpen: "aoe:postgame-open",
    onMatchStarted: "aoe:match-started",
    onMatchPause: "aoe:match-pause",
    onHotkeysChanged: "aoe:hotkeys-changed",
    onOverlayAction: "aoe:overlay-action",
  };
  const api = {
    isElectron: true,
    isTauri: true,
    platform: "win32",
    openOverlay: (id, options) =>
      invoke("open_overlay", { id, steps: options?.steps || 2 }),
    closeWindow: () => invoke("close_current_window"),
    minimizeWindow: () => invoke("window_minimize"),
    toggleMaximizeWindow: () => invoke("window_toggle_maximize"),
    getWindowState: () => invoke("window_state"),
    startWindowDrag: () => invoke("start_drag"),
    exportFile: (a) => invoke("export_file", a),
    openExternal: (url) => invoke("open_external", { url }),
    openUrlWindow: (url) => invoke("open_url_window", { url }),
    syncWrite: (id, fileName, contents) =>
      invoke("sync_write", { id, fileName, contents }),
    syncDelete: (id) => invoke("sync_delete", { id }),
    syncScan: () => invoke("sync_scan"),
    setOverlayHeight: (height) => invoke("set_overlay_height", { height }),
    setOverlaySize: (width, height, options) =>
      invoke("set_overlay_size", { width, height, ...options }),
    setInteractive: (on) => invoke("set_interactive", { on }),
    setHotspot: (on) => invoke("set_hotspot", { on }),
    setHotspotRect: (rect) => invoke("set_hotspot_rect", { rect }),
    getOverlayState: () => invoke("get_overlay_state"),
    getMatchState: () => invoke("get_match_state"),
    matchRoster: () => invoke("matchup_roster"),
    openMatchupOverlay: () => invoke("open_matchup_overlay"),
    closeMatchupOverlay: () => invoke("close_matchup_overlay"),
    setMatchupInteractive: (on) => invoke("set_matchup_interactive", { on }),
    setMatchupStage: (stage) => invoke("set_matchup_stage", { stage }),
    setMatchupHotspot: (rects) => invoke("set_matchup_hotspot", { rects }),
    openMatchupRoute: (path) => invoke("open_matchup_route", { path }),
    closePostgame: () => invoke("close_postgame"),
    postgameOpenDetail: () => invoke("postgame_open_detail"),
    timerTrace: (message) => invoke("timer_trace", { message }),
    getHotkeys: () => invoke("get_hotkeys"),
    setHotkey: (a) => invoke("set_hotkey", a),
    resetHotkeys: () => invoke("reset_hotkeys"),
    remoteFetch: (a) => invoke("remote_fetch", a),
    remoteFetchBinary: (a) => invoke("remote_fetch_binary", a),
    legacySettings: () => invoke("legacy_settings"),
  };
  for (const [method, event] of Object.entries(events))
    api[method] = (fn) => subscribe(event, fn);
  window.aoeDesktop = api;
  window.boxNative = { invoke, subscribe };
  // Fit the native matchup window to the visible card/button, not an oversized
  // transparent viewport that can still intercept clicks behind it on Windows.
  if (window.__BOX_LABEL__ === 'matchup') {
    let frame=0,last='';
    const observer=new ResizeObserver(()=>schedule());
    let observed=null;
    const measure=()=>{
      frame=0;
      const shell=document.querySelector('.matchup-overlay-shell');
      if(!shell)return;
      if(observed!==shell){observer.disconnect();observer.observe(shell);observed=shell}
      const edge=shell.firstElementChild?.tagName==='BUTTON';
      const card=edge?shell.firstElementChild:shell.querySelector(':scope > div > :first-child');
      if(!card)return;
      const rect=card.getBoundingClientRect();if(rect.width<=0||rect.height<=0)return;
      const size={width:Math.max(80,Math.ceil(rect.right+3)),height:Math.max(24,Math.ceil(rect.bottom+3)),stage:edge?'edge':'full'};
      const key=JSON.stringify(size);if(key===last&&innerWidth===size.width&&innerHeight===size.height)return;last=key;
      invoke('set_matchup_content_size',size).then(result=>{if(result?.stale){last='';schedule()}}).catch(()=>{last=''});
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)};
    const start=()=>{
      document.documentElement.style.setProperty('--matchup-expanded-width',(window.__BOX_OVERLAY_SETTINGS__?.width||900)+'px');
      new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden']});
      window.addEventListener('resize',schedule);
      document.fonts?.ready.then(schedule);schedule();
    };
    ready.then(()=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start());
  }
  // Number inputs are changed deliberately through typing or the stepper, not wheel scrolling.
  document.addEventListener(
    "wheel",
    (event) => {
      if (
        event.target instanceof HTMLInputElement &&
        event.target.type === "number"
      )
        event.preventDefault();
    },
    { passive: false },
  );
})();
