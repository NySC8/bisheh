import { AppUpdater, APP_VERSION, RELEASES_REPO, isAndroid } from "./platform";
import { cmpVersion } from "./format";

export interface UpdateInfo {
  version: string;
  notes: string;
  url: string;
  size: number;
  date: string;
}
export type UpdateCheck =
  | { status: "newer"; info: UpdateInfo }
  | { status: "latest" }
  | { status: "error"; reason: "norepo" | "norelease" | "net" };

/** آخرین نسخهٔ منتشرشده را از GitHub Releases می‌خواند (ریپوی انتشار باید عمومی باشد). */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!RELEASES_REPO) return { status: "error", reason: "norepo" };
  try {
    const r = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (r.status === 404) return { status: "error", reason: "norelease" };
    if (!r.ok) throw new Error("http " + r.status);
    const j = (await r.json()) as {
      tag_name?: string;
      body?: string;
      published_at?: string;
      assets?: { name: string; size: number; browser_download_url: string }[];
    };
    const apk = (j.assets ?? []).find((a) => /\.apk$/i.test(a.name));
    const info: UpdateInfo = {
      version: String(j.tag_name ?? "").replace(/^v/i, ""),
      notes: String(j.body ?? "").trim(),
      url: apk?.browser_download_url ?? "",
      size: apk?.size ?? 0,
      date: j.published_at ?? "",
    };
    if (info.version && cmpVersion(info.version, APP_VERSION) > 0 && (info.url || !isAndroid)) return { status: "newer", info };
    return { status: "latest" };
  } catch {
    return { status: "error", reason: "net" };
  }
}

export type InstallResult = "installing" | "needs-permission";
export async function installUpdate(url: string, onProgress: (pct: number) => void): Promise<InstallResult> {
  const h = await AppUpdater.addListener("progress", (e) => onProgress(e.percent || 0));
  try {
    const r = await AppUpdater.downloadAndInstall({ url });
    return r.needsPermission ? "needs-permission" : "installing";
  } finally {
    try {
      h.remove();
    } catch {
      /* ignore */
    }
  }
}
