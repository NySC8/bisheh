import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

function bytesToB64(bytes: Uint8Array): string {
  let s = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CH)));
  return btoa(s);
}

/** ذخیره/اشتراک‌گذاری فایل: روی گوشی برگه‌ی «اشتراک‌گذاری» (ذخیره در فایل‌ها، تلگرام، ...)، روی وب دانلود مستقیم */
export async function saveFile(name: string, data: Uint8Array | string, mime: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    const r = await Filesystem.writeFile({ path: name, data: bytesToB64(bytes), directory: Directory.Cache });
    await Share.share({ title: name, url: r.uri, dialogTitle: "ذخیره / اشتراک‌گذاری" });
    return;
  }
  const part = typeof data === "string" ? data : (data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([part], { type: mime }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1500);
}
