/* Runs before the app. External (not inline) so the Content-Security-Policy can stay script-src 'self'. */
(function () {
  /* Sandboxed hosts (embedded previews) throw on Web Storage access. Fall back to memory. */
  function mem() {
    var d = {};
    return {
      get length() { return Object.keys(d).length; },
      key: function (i) { return Object.keys(d)[i] || null; },
      getItem: function (k) { return k in d ? d[k] : null; },
      setItem: function (k, v) { d[k] = String(v); },
      removeItem: function (k) { delete d[k]; },
      clear: function () { d = {}; },
    };
  }
  ["localStorage", "sessionStorage"].forEach(function (n) {
    try { window[n].getItem("x"); } catch (e) {
      try { Object.defineProperty(window, n, { value: mem(), configurable: true }); } catch (e2) {}
    }
  });
  try {
    var s = JSON.parse(localStorage.getItem("secrets.settings") || "{}").state || {};
    if (s.reduceMotion) document.documentElement.dataset.reduceMotion = "true";
  } catch (e) {}
  /* Inside the desktop or Android shell, mark the document so the app can adapt (title bar, updates). */
  try {
    if (window.__TAURI_INTERNALS__) document.documentElement.dataset.shell = "desktop";
    else if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) document.documentElement.dataset.shell = "android";
  } catch (e) {}
})();
