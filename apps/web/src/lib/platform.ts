import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";

export const isNative = Capacitor.isNativePlatform();
export const isAndroid = Capacitor.getPlatform() === "android";
export const APP_VERSION: string = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "1.0.0";
export const RELEASES_REPO: string = typeof __RELEASES_REPO__ !== "undefined" ? __RELEASES_REPO__ : "";

interface UpdaterPlugin {
  downloadAndInstall(opts: { url: string }): Promise<{ needsPermission?: boolean; installing?: boolean }>;
  addListener(event: "progress", cb: (e: { percent: number }) => void): Promise<{ remove: () => void }>;
}
export const AppUpdater = registerPlugin<UpdaterPlugin>("AppUpdater");

/** وقتی برنامه به پس‌زمینه/پیش‌زمینه می‌رود */
export function onVisibility(cb: (visible: boolean) => void): () => void {
  if (isNative) {
    let handle: { remove: () => void } | null = null;
    let dead = false;
    App.addListener("appStateChange", (s) => cb(s.isActive)).then((h) => {
      if (dead) h.remove();
      else handle = h;
    });
    return () => {
      dead = true;
      handle?.remove();
    };
  }
  const fn = () => cb(!document.hidden);
  document.addEventListener("visibilitychange", fn);
  return () => document.removeEventListener("visibilitychange", fn);
}
