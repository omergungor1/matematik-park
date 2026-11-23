(function () {
  var cfg = window.MP_CONFIG || {};
  var id = cfg.gtmId || "";
  var embedded = false;
  try { embedded = window.parent !== window; } catch (err) { embedded = true; }

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  window.mpEvent = function (name, params) {
    var payload = { event: name };
    if (params) {
      Object.keys(params).forEach(function (key) {
        var value = params[key];
        if (value == null || value === "") return;
        if (key === "email" || key === "name") return;
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          payload[key] = value;
        }
      });
    }
    window.dataLayer.push(payload);
  };

  if (embedded || !/^GTM-[A-Z0-9]+$/.test(id)) return;

  window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
  window.gtag("js", new Date());
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(id);
  var first = document.getElementsByTagName("script")[0];
  if (first && first.parentNode) first.parentNode.insertBefore(s, first);
  else document.head.appendChild(s);
})();
