import { i as t, l } from "./event-CC-1YW7T.js";
const s = () => typeof window < "u" && "__TAURI_INTERNALS__" in window,
  g = "aoe4bo:defaults-v2";
function n(i, r) {
  let e = null,
    o = !1;
  return (
    l(i, (a) => r(a.payload)).then((a) => {
      o ? a() : (e = a);
    }),
    () => {
      ((o = !0), e?.());
    }
  );
}
function p() {
  return s()
    ? (window.aoeDesktop ||
        Object.defineProperty(window, "aoeDesktop", {
          value: {
            isElectron: !0,
            isTauri: !0,
            platform: "win32",
            openOverlay: (e, o) =>
              t("open_overlay", { id: String(e), steps: o?.steps ?? 2 }),
            closeWindow: () => t("close_current_window"),
            minimizeWindow: () => {
              t("window_minimize");
            },
            toggleMaximizeWindow: () => t("window_toggle_maximize"),
            getWindowState: () => t("window_state"),
            onWindowStateChanged: (e) => n("aoe:window-state", e),
            startWindowDrag: () => {
              t("start_drag");
            },
            exportFile: (e) =>
              t("export_file", {
                defaultName: e.defaultName,
                contents: e.contents,
              }),
            openExternal: (e) => t("open_external", { url: String(e) }),
            openUrlWindow: (e) => t("open_url_window", { url: String(e) }),
            syncWrite: (e, o, a) =>
              t("sync_write", { id: e, fileName: o, contents: a }),
            syncDelete: (e) => t("sync_delete", { id: e }),
            syncScan: () => t("sync_scan"),
            setOverlayHeight: (e) => {
              t("set_overlay_height", { height: Number(e) }).catch((o) => {
                t("timer_trace", {
                  message: `set_overlay_height failed: ${String(o)}`,
                }).catch(() => {});
              });
            },
            setOverlaySize: (e, o, a) => {
              t("set_overlay_size", {
                width: Number(e),
                height: Number(o),
                fromLeft: !!a?.fromLeft,
                fromTop: !!a?.fromTop,
              }).catch((c) => {
                t("timer_trace", {
                  message: `set_overlay_size failed: ${String(c)}`,
                }).catch(() => {});
              });
            },
            setInteractive: (e) => {
              t("set_interactive", { on: !!e });
            },
            setHotspot: (e) => {
              t("set_hotspot", { on: !!e });
            },
            setHotspotRect: (e) => {
              t("set_hotspot_rect", { rect: e });
            },
            getOverlayState: () => t("get_overlay_state"),
            getMatchState: () => t("get_match_state"),
            matchRoster: () => t("matchup_roster"),
            openMatchupOverlay: () => t("open_matchup_overlay"),
            closeMatchupOverlay: () => t("close_matchup_overlay"),
            setMatchupInteractive: (e) =>
              t("set_matchup_interactive", { on: !!e }),
            setMatchupStage: (e) =>
              t("set_matchup_stage", { stage: String(e) }),
            setMatchupHotspot: (e) => t("set_matchup_hotspot", { rects: e }),
            openMatchupRoute: (e) =>
              t("open_matchup_route", { path: String(e) }),
            onMatchupOpenRoute: (e) => n("aoe:matchup-open-route", e),
            closePostgame: () => t("close_postgame"),
            postgameOpenDetail: () => t("postgame_open_detail"),
            onPostgameOpen: (e) => n("aoe:postgame-open", () => e()),
            onMatchStarted: (e) => n("aoe:match-started", e),
            onMatchPause: (e) => n("aoe:match-pause", e),
            timerTrace: (e) => {
              t("timer_trace", { message: String(e) });
            },
            getHotkeys: () => t("get_hotkeys"),
            setHotkey: (e) => t("set_hotkey", e),
            resetHotkeys: () => t("reset_hotkeys"),
            onHotkeysChanged: (e) => n("aoe:hotkeys-changed", e),
            onOverlayAction: (e) => n("aoe:overlay-action", e),
            checkForUpdate: () => t("check_for_update"),
            downloadUpdate: () => t("download_update"),
            installUpdate: (e) => t("install_update", { file: String(e) }),
            onUpdateProgress: (e) => n("aoe:update-progress", e),
            remoteFetch: (e) =>
              t("remote_fetch", {
                url: String(e?.url ?? ""),
                ttlMs: e?.ttlMs,
                force: !!e?.force,
              }),
            remoteFetchBinary: (e) =>
              t("remote_fetch_binary", {
                url: String(e?.url ?? ""),
                cacheKey: e?.cacheKey,
                force: !!e?.force,
              }),
            legacySettings: () => t("legacy_settings"),
          },
          writable: !1,
          configurable: !0,
        }),
      !0)
    : !1;
}
async function d() {
  if (s() && localStorage.getItem(g) === null)
    try {
      const i = await t("legacy_settings");
      (i?.theme &&
        localStorage.getItem("aoe4bo:theme") === null &&
        localStorage.setItem("aoe4bo:theme", i.theme),
        i?.fontSize &&
          localStorage.getItem("aoe4bo:fontSize") === null &&
          localStorage.setItem("aoe4bo:fontSize", i.fontSize));
    } catch {}
}
export {
  g as DEFAULTS_RESET_KEY,
  p as installTauriBridge,
  d as migrateLegacySettings,
};
