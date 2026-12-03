import type { CapacitorConfig } from "@capacitor/cli";

// پوسته اندروید برنامه با Capacitor. پیش از build واقعی باید:
//   npx cap add android
// یک‌بار اجرا شود تا پوشه android/ ساخته شود (در ریپو commit می‌شود).
const config: CapacitorConfig = {
  appId: "ir.bisheh.app",
  appName: "بیشه",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
