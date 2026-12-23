/* BT Watch — visit counting for Ahmed Taboubi's portfolio.
   No cookies. Server records device/OS/browser/IP/location for Ahmed's
   private dashboard, 90-day retention. Also classifies AI agents/crawlers. */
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
    var conn = navigator.connection || null;
    var uaData = navigator.userAgentData || null;
    var fingerprint = {
      webdriver: !!navigator.webdriver,
      automationGlobals: globals,
      headlessHints: /HeadlessChrome/.test(navigator.userAgent) ? ["HeadlessChrome"] : [],
      platform: navigator.platform || null,
      languages: navigator.languages || [],
      languagesLength: (navigator.languages || []).length,
      hardwareConcurrency: navigator.hardwareConcurrency || null,
      deviceMemory: navigator.deviceMemory || null,
      pluginsLength: navigator.plugins ? navigator.plugins.length : null,
      touch: navigator.maxTouchPoints || 0,
      screen: [screen.width, screen.height, window.devicePixelRatio || 1],
      viewport: [window.innerWidth || null, window.innerHeight || null],
      colorDepth: screen.colorDepth || null,
      timezone: (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || null,
      webglRenderer: webglRenderer,
      connection: conn ? {
        effectiveType: conn.effectiveType || null,
        downlink: conn.downlink != null ? conn.downlink : null,
        rtt: conn.rtt != null ? conn.rtt : null,
        saveData: !!conn.saveData
      } : null,
      userAgentData: uaData ? {
        brands: (uaData.brands || []).map(function (b) { return b.brand + " " + b.version; }).join(", ") || null,
        mobile: !!uaData.mobile,
        platform: uaData.platform || null
      } : null
    };
    function send() {
      var payload = JSON.stringify({
        source: /^(btt1996\.github\.io|btt1996\.pages\.dev)$/.test(location.hostname) ? "portfolio" : "site",
        page: location.pathname,
        host: location.hostname,
        url: location.href,
        title: document.title || null,
        referrer: document.referrer || null,
        fingerprint: fingerprint
      });
      // text/plain Blob: sendBeacon cannot do a CORS preflight, so an
      // application/json beacon is silently dropped by Chrome. The server
      // parses the JSON body regardless of the declared type.
      var sent = navigator.sendBeacon &&
        navigator.sendBeacon(BACKEND + "/api/visit", new Blob([payload], { type: "text/plain" }));
      if (!sent) {
        fetch(BACKEND + "/api/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(function () {});
      }
    }
    // High-entropy client hints (exact device model etc.) where the browser
    // offers them; never wait more than 300ms for them.
    if (uaData && uaData.getHighEntropyValues) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; send(); } }, 300);
      uaData.getHighEntropyValues(["model", "platformVersion", "architecture", "bitness"])
        .then(function (v) {
          if (done) return;
          done = true; clearTimeout(timer);
          fingerprint.userAgentData.model = v.model || null;
          fingerprint.userAgentData.platformVersion = v.platformVersion || null;
          fingerprint.userAgentData.architecture = v.architecture || null;
          fingerprint.userAgentData.bitness = v.bitness || null;
          send();
        })
        .catch(function () { if (!done) { done = true; clearTimeout(timer); send(); } });
    } else {
      send();
    }
  } catch (e) { /* counting must never break the page */ }
})();
