/**
 * Auth lives in sessionStorage today, which is isolated per tab.
 * Mirror the auth keys into localStorage so every tab in this browser
 * shares one login, and keep the page the user tried to open so login
 * can send them back there.
 */

import { allowPageLeave } from "../utils/pageLeave";

const AUTH_KEYS = [
  "accessToken",
  "refreshToken",
  "role",
  "profile",
  "user_mobile",
  "keepSignedIn",
  "restoreToken",
];

const AUTH_KEY_SET = new Set(AUTH_KEYS);
const REDIRECT_KEY = "redirectAfterLogin";
const CLEARED_FLAG = "auth:sessionCleared";

// Survives a same-tick second read (React StrictMode) after the key is removed.
let lastReturnPath = "";

function isReturnableAppPath(path) {
  const pathname = String(path || "").split("?")[0];
  if (pathname !== "/doctor" && pathname !== "/vendor" && !pathname.startsWith("/doctor/") && !pathname.startsWith("/vendor/")) {
    return false;
  }
  if (pathname.includes("/onboarding")) return false;
  return true;
}

export function rememberReturnPath(pathname, search = "") {
  const path = `${pathname || ""}${search || ""}`;
  if (!isReturnableAppPath(path)) return;
  lastReturnPath = path;
  sessionStorage.setItem(REDIRECT_KEY, path);
}

export function consumePostLoginPath(role, hasCompletedProfile) {
  const onboarding = role === "doctor" ? "/doctor/onboarding" : "/vendor/onboarding";
  const dashboard = role === "doctor" ? "/doctor/dashboard" : "/vendor/dashboard";
  const saved = sessionStorage.getItem(REDIRECT_KEY) || lastReturnPath;
  if (saved) lastReturnPath = saved;
  sessionStorage.removeItem(REDIRECT_KEY);

  if (!hasCompletedProfile) return onboarding;
  if (!saved || !isReturnableAppPath(saved)) return dashboard;

  const prefix = `/${role}`;
  const pathname = saved.split("?")[0];
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return saved;
  return dashboard;
}

function installAuthSessionSync() {
  if (typeof window === "undefined" || window.__authSessionSync) return;
  window.__authSessionSync = true;

  const rawSet = Storage.prototype.setItem;
  const rawRemove = Storage.prototype.removeItem;
  const rawClear = Storage.prototype.clear;
  const sessionSet = (key, value) => rawSet.call(sessionStorage, key, value);
  const sessionRemove = (key) => rawRemove.call(sessionStorage, key);

  const hydrate = () => {
    const sharedToken = localStorage.getItem("accessToken");
    const sessionToken = sessionStorage.getItem("accessToken");
    const cleared = localStorage.getItem(CLEARED_FLAG) === "1";

    if (sharedToken) {
      AUTH_KEYS.forEach((key) => {
        const value = localStorage.getItem(key);
        if (value == null) sessionRemove(key);
        else if (sessionStorage.getItem(key) !== value) sessionSet(key, value);
      });
      if (cleared) rawRemove.call(localStorage, CLEARED_FLAG);
      return;
    }

    // First load after this change: this tab is already logged in, share it.
    if (sessionToken && !cleared) {
      AUTH_KEYS.forEach((key) => {
        const value = sessionStorage.getItem(key);
        if (value != null) rawSet.call(localStorage, key, value);
      });
      return;
    }

    // Logged out in another tab. Drop this tab's copy too.
    AUTH_KEYS.forEach((key) => {
      if (sessionStorage.getItem(key) != null) sessionRemove(key);
    });
  };

  // Patch the prototype so the override is not stored as a sessionStorage key.
  Storage.prototype.setItem = function (key, value) {
    const next = String(value);
    rawSet.call(this, key, next);
    if (this !== sessionStorage || !AUTH_KEY_SET.has(key)) return;
    if (localStorage.getItem(key) !== next) {
      rawSet.call(localStorage, key, next);
    }
    if (key === "accessToken" && next && localStorage.getItem(CLEARED_FLAG)) {
      rawRemove.call(localStorage, CLEARED_FLAG);
    }
  };

  Storage.prototype.removeItem = function (key) {
    rawRemove.call(this, key);
    if (this === sessionStorage && AUTH_KEY_SET.has(key) && localStorage.getItem(key) != null) {
      rawRemove.call(localStorage, key);
    }
  };

  Storage.prototype.clear = function () {
    if (this !== sessionStorage) {
      rawClear.call(this);
      return;
    }
    rawClear.call(sessionStorage);
    AUTH_KEYS.forEach((key) => {
      if (localStorage.getItem(key) != null) rawRemove.call(localStorage, key);
    });
    if (localStorage.getItem(CLEARED_FLAG) !== "1") {
      rawSet.call(localStorage, CLEARED_FLAG, "1");
    }
  };

  hydrate();

  let reloadTimer = 0;
  const scheduleReload = () => {
    window.clearTimeout(reloadTimer);
    reloadTimer = window.setTimeout(() => {
      const localToken = localStorage.getItem("accessToken") || "";
      const sessionToken = sessionStorage.getItem("accessToken") || "";
      if (localToken !== sessionToken) {
        hydrate();
        allowPageLeave();
        window.location.reload();
      }
    }, 120);
  };

  window.addEventListener("storage", (event) => {
    if (!event.key) return;
    if (event.key === "accessToken" || event.key === "role" || event.key === CLEARED_FLAG) {
      scheduleReload();
    }
  });

  window.addEventListener("focus", scheduleReload);
}

installAuthSessionSync();
