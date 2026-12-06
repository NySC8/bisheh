// ساخت پروژهٔ اندروید با Capacitor و اعمال فایل‌های اختصاصی (native/) روی آن.
// اجرا (داخل apps/web، بعد از `npm run build`):  node ../../.github/android/setup-android.mjs
// نکتهٔ مهم: امضای ثابت (.github/android/bisheh-sideload.jks) باعث می‌شود هر نسخه روی نسخهٔ قبلی نصب شود و داده‌ها پاک نشوند.
import { execSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// این فایل کنار ورک‌فلو (.github/android) است تا همراه آن آپلود شود؛ مسیرها نسبت به همین پوشه و پوشهٔ جاری (apps/web) حل می‌شوند.
const HERE = dirname(fileURLToPath(import.meta.url));
const NATIVE = (f) => join(HERE, f);
const sharp = createRequire(join(process.cwd(), "package.json"))("sharp");

const sh = (c) => execSync(c, { stdio: "inherit" });
const patch = (file, from, to) => {
  const s = readFileSync(file, "utf8");
  if (!s.includes(from)) throw new Error("setup-android: الگو در " + file + " پیدا نشد -> " + from.slice(0, 70));
  writeFileSync(file, s.replace(from, to));
};
const walk = (dir, out = []) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
};

async function icons(res) {
  const dens = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] };
  // آیکن اصلی حاشیهٔ شفاف دارد؛ اول برش می‌دهیم
  const trimmed = await sharp("resources/icon.png").trim().png().toBuffer();
  const meta = await sharp(trimmed).metadata();
  const side = Math.min(meta.width, meta.height);
  const square = await sharp(trimmed).resize(side, side, { fit: "cover" }).png().toBuffer();
  for (const d of Object.keys(dens)) {
    const [px, fg] = dens[d];
    const dir = `${res}/mipmap-${d}`;
    mkdirSync(dir, { recursive: true });
    const base = await sharp(square).resize(px, px).png().toBuffer();
    const circle = Buffer.from(`<svg width="${px}" height="${px}"><circle cx="${px / 2}" cy="${px / 2}" r="${px / 2}"/></svg>`);
    await sharp(base).toFile(`${dir}/ic_launcher.png`);
    await sharp(base).composite([{ input: circle, blend: "dest-in" }]).png().toFile(`${dir}/ic_launcher_round.png`);
    const inner = Math.round(fg * 0.64);
    const glyph = await sharp(square).resize(inner, inner).png().toBuffer();
    await sharp({ create: { width: fg, height: fg, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: glyph, gravity: "centre" }])
      .png()
      .toFile(`${dir}/ic_launcher_foreground.png`);
  }
  writeFileSync(`${res}/values/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0E8A3C</color>\n</resources>\n');
  const splash = await sharp({ create: { width: 480, height: 800, channels: 3, background: "#F6F8F6" } }).png().toBuffer();
  for (const f of walk(res).filter((f) => f.endsWith("splash.png"))) writeFileSync(f, splash);
}

if (!existsSync("dist")) throw new Error("ابتدا npm run build را اجرا کنید (پوشهٔ dist پیدا نشد)");
if (!existsSync("android")) sh("npx cap add android");

const A = "android/app";
const M = A + "/src/main";
mkdirSync(M + "/java/ir/bisheh/app", { recursive: true });
cpSync(NATIVE("MainActivity.java"), M + "/java/ir/bisheh/app/MainActivity.java");
cpSync(NATIVE("UpdaterPlugin.java"), M + "/java/ir/bisheh/app/UpdaterPlugin.java");
cpSync(NATIVE("bisheh-sideload.jks"), A + "/bisheh-sideload.jks");
await icons(M + "/res");

const g = A + "/build.gradle";
if (!readFileSync(g, "utf8").includes("bisheh-sideload")) {
  patch(g, "android {", 'def bishehVersionCode = Integer.parseInt(System.getenv("GITHUB_RUN_NUMBER") ?: "1") + 100\ndef bishehVersionName = System.getenv("BISHEH_VERSION") ?: "1.0.0"\n\nandroid {');
  patch(g, "versionCode 1", "versionCode bishehVersionCode");
  patch(g, 'versionName "1.0"', "versionName bishehVersionName");
  patch(
    g,
    "    buildTypes {\n        release {\n            minifyEnabled false",
    `    signingConfigs {
        sideload {
            // کلید ثابت => همهٔ نسخه‌ها با یک امضا ساخته می‌شوند => بروزرسانی روی نسخهٔ قبلی همیشه کار می‌کند
            storeFile file("bisheh-sideload.jks")
            storeType "pkcs12"
            storePassword "bisheh-sideload"
            keyAlias "bisheh"
            keyPassword "bisheh-sideload"
        }
    }
    lintOptions {
        checkReleaseBuilds false
        abortOnError false
    }
    buildTypes {
        debug { signingConfig signingConfigs.sideload }
        release {
            signingConfig signingConfigs.sideload
            minifyEnabled false`
  );
  const mf = M + "/AndroidManifest.xml";
  patch(mf, 'android:allowBackup="true"', 'android:allowBackup="true"\n        android:usesCleartextTraffic="false"');
  patch(
    mf,
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n    <uses-permission android:name="android.permission.USE_BIOMETRIC" />'
  );
}
sh("npx cap sync android");
console.log("پروژهٔ اندروید آماده است");
