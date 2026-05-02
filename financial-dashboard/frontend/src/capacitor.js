/**
 * Capacitor bridge — safely imports native plugins only when running as a
 * native app (Android / iOS). Falls back silently on the web.
 */
export async function initCapacitor() {
  try {
    const { App } = await import("@capacitor/app");
    // Handle Android back button
    App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) {
        window.history.back();
      } else {
        App.exitApp();
      }
    });
  } catch {
    // Running as a web app — no Capacitor available
  }
}

export function isNativeApp() {
  return typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.() === true;
}
