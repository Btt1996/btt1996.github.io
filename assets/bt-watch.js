/* BT Watch — anonymous visit counting for Ahmed Taboubi's portfolio.
   No cookies, no raw IP storage (server keeps a salted hash), 90-day retention.
   Also classifies AI agents/crawlers visiting the page. */
(function () {
  try {
    var BACKEND = "https://bt-agent-watch.ahmed96btt.workers.dev";
    var globals = ["__playwright", "_playwright", "domAutomation", "__webdriver_evaluate"]
      .filter(function (k) { return k in window; });
    var webglRenderer = null;
    try {
      var gl = document.createElement("canvas").getContext("webgl");
      var ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      if (ext) webglRenderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    } catch (e) {}
    var payload = JSON.stringify({
      source: "portfolio",
      page: location.pathname,
      host: location.hostname,
      referrer: document.referrer || null,
      fingerprint: {
        webdriver: !!navigator.webdriver,
        automationGlobals: globals,
        headlessHints: /HeadlessChrome/.test(navigator.userAgent) ? ["HeadlessChrome"] : [],
        platform: navigator.platform || null,
        languagesLength: (navigator.languages || []).length,
        pluginsLength: navigator.plugins ? navigator.plugins.length : null,
        touch: navigator.maxTouchPoints || 0,
        screen: [screen.width, screen.height, window.devicePixelRatio || 1],
        timezone: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || null,
        webglRenderer: webglRenderer
      }
    });
    // text/plain Blob: sendBeacon cannot do a CORS preflight, so an
    // application/json beacon is silently dropped by Chrome. The server
    // parses the JSON body regardless of the declared type.
    var sent = navigator.sendBeacon &&
      navigator.sendBeacon(BACKEND + "/api/visit", new Blob([payload], { type: "text/plain" }));
    if (!sent) {
      fetch(BACKEND + "/api/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(function () {});
    }
  } catch (e) { /* counting must never break the page */ }
})();
