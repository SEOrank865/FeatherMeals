/* Anonymous click counter for FeatherMeals.
   Sends only an event name and a short label to our counter.
   No cookies, and nothing that identifies the visitor.
   It never blocks navigation and fails silently. */
(function () {
    "use strict";
    if (window.__fmClicks) return;
    window.__fmClicks = true;

    var ENDPOINT = "https://clicks.feathermeals.com/hit";
    var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (page === "meal-builder.html") page = "recipe-builder.html";

    function clean(label) {
        try {
            return String(label == null ? "" : label)
                .replace(/[^A-Za-z0-9 ._:/?=&+,'()%-]/g, "")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 100);
        } catch (e) {
            return "";
        }
    }

    function send(event, label) {
        try {
            var body = JSON.stringify({ event: event, label: clean(label) });
            if (navigator.sendBeacon) {
                var blob = new Blob([body], { type: "text/plain" });
                if (navigator.sendBeacon(ENDPOINT, blob)) return;
            }
            if (window.fetch) {
                fetch(ENDPOINT, {
                    method: "POST",
                    body: body,
                    keepalive: true,
                    headers: { "Content-Type": "text/plain" },
                    credentials: "omit"
                }).catch(function () {});
            }
        } catch (e) {}
    }

    function hostOf(url) {
        return url.hostname.replace(/^www\./, "").toLowerCase();
    }

    function isShareHost(host) {
        return /(^|\.)(facebook\.com|x\.com|twitter\.com|pinterest\.com|reddit\.com)$/.test(host);
    }

    function gearLabel(link, url) {
        var card = link.closest("article, .gear-card, .gear-content");
        var heading = card && card.querySelector("h3, h2");
        var name = heading ? heading.textContent : "";
        if (!name) name = link.getAttribute("aria-label") || link.textContent || "";
        name = name.replace(/\s+/g, " ").trim();
        var host = hostOf(url);
        if (name && host) return name + " (" + host + ")";
        return name || host;
    }

    function onClick(e) {
        try {
            var target = e.target;
            if (!target || !target.closest) return;

            var control = target.closest("button, a, [role=button]");
            if (control) {
                var id = control.id || "";
                var text = (control.textContent || "").replace(/\s+/g, " ").trim();
                if (id === "download-plan-pdf") send("pdf_download", "trip-plan-pdf");
                else if (id === "download-recipes-pdf") send("pdf_download", "custom-recipes-pdf");
                else if (id === "share-trip" || /^share\b/i.test(text)) send("share", id === "share-trip" ? "trip" : (page === "recipe-builder.html" ? "recipe" : text.slice(0, 40) || "share"));
                else if (/^print\b/i.test(text)) send("print", text.slice(0, 40));
            }

            var link = target.closest("a[href]");
            if (!link) return;
            var raw = link.getAttribute("href") || "";
            if (!raw || raw.charAt(0) === "#") return;
            var url;
            try { url = new URL(link.href, location.href); } catch (err) { return; }

            if (/\.pdf$/i.test(url.pathname) && (url.origin === location.origin || /(^|\.)feathermeals\.com$/.test(url.hostname))) {
                var pdfName = url.pathname.split("/").pop() || "pdf";
                if (pdfName !== "feathermeals-pantry-meal-plan.pdf") send("pdf_download", pdfName);
                return;
            }
            if (url.protocol !== "http:" && url.protocol !== "https:") return;
            if (url.origin === location.origin || /(^|\.)feathermeals\.com$/.test(url.hostname)) return;

            var host = hostOf(url);
            if (isShareHost(host) && /sharer|intent|share/i.test(url.pathname + url.search)) {
                send("share", host);
                return;
            }
            var rel = (link.getAttribute("rel") || "").toLowerCase();
            var affiliate = page === "gear.html" || /\b(sponsored|affiliate)\b/.test(rel) || link.hasAttribute("data-affiliate");
            if (affiliate) send("affiliate", gearLabel(link, url));
            else send("outbound", host);
        } catch (err) {}
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", function (e) {
        if (e.button === 1) onClick(e);
    }, true);

    var plannerUsed = false;
    var builderUsed = false;
    function onUse(e) {
        try {
            var t = e.target;
            if (!t || !t.closest) return;
            if (page === "meal-planning.html" && !plannerUsed) {
                if (t.closest("#profile-form, #trip-date, #add-hiker, #add-day, #plan-view, #member-view, .meal-picker, #days")) {
                    plannerUsed = true;
                    send("planner_use", "meal-planning");
                }
            }
            if (page === "recipe-builder.html" && !builderUsed) {
                if (t.closest("#builder-form, #ingredient-search, #add-ingredient, .meal-results")) {
                    builderUsed = true;
                    send("builder_use", "recipe-builder");
                }
            }
        } catch (err) {}
    }
    document.addEventListener("input", onUse, true);
    document.addEventListener("change", onUse, true);
    document.addEventListener("click", onUse, true);

    /* Count a signup only when Kit reports success.
       The wrapper returns the original promise and does not change the request. */
    var KIT_LISTS = {
        "https://app.kit.com/forms/10414357/subscriptions": "newsletter",
        "https://app.kit.com/forms/10414362/subscriptions": "meal-plan-pdf"
    };
    window.addEventListener("fm-kit-signup-confirmed", function (event) {
        if (event.detail === "newsletter" || event.detail === "meal-plan-pdf") send("signup", event.detail);
    });
    if (window.fetch) {
        var originalFetch = window.fetch;
        window.fetch = function (input, init) {
            var result = originalFetch.apply(this, arguments);
            try {
                var url = typeof input === "string" ? input : (input && input.url) || "";
                if (Object.prototype.hasOwnProperty.call(KIT_LISTS, url) && init && String(init.method).toUpperCase() === "POST") {
                    var source = KIT_LISTS[url];
                    result.then(function (response) {
                        try {
                            if (!response || !response.ok) return;
                            response.clone().json().then(function (data) {
                                if (data && data.status === "success") send("signup", source);
                            }, function () {});
                        } catch (err) {}
                    }, function () {});
                }
            } catch (err) {}
            return result;
        };
    }
})();
