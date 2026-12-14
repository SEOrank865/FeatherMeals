/* Site-wide measurement display.
   Weights are stored in grams. Volumes are stored in milliliters.
   The choice is remembered on this browser. Grams is the default. */
(function () {
    var KEY = "feathermeals-units";
    var G_PER_OZ = 28.349523125;
    var G_PER_LB = 453.59237;
    var ML_PER_FL_OZ = 29.5735295625;
    var ML_PER_CUP = 240;
    var listeners = [];

    function mode() {
        try {
            return localStorage.getItem(KEY) === "imperial" ? "imperial" : "metric";
        } catch (err) {
            return "metric";
        }
    }

    function trimNumber(n) {
        if (!isFinite(n)) return "0";
        var abs = Math.abs(n);
        var places = abs < 10 ? 2 : abs < 100 ? 1 : 0;
        var factor = Math.pow(10, places);
        var rounded = Math.round(n * factor) / factor;
        return String(rounded);
    }

    function formatWeight(grams) {
        var g = Number(grams) || 0;
        if (mode() === "metric") return trimNumber(g) + " g";
        if (g >= G_PER_LB) return trimNumber(g / G_PER_LB) + " lb";
        return trimNumber(g / G_PER_OZ) + " oz";
    }

    function formatVolume(ml) {
        var v = Number(ml) || 0;
        if (mode() === "metric") return trimNumber(v) + " ml";
        if (v >= ML_PER_CUP * 0.2) {
            var cups = v / ML_PER_CUP;
            var label = trimNumber(cups) + " cup";
            if (cups >= 1.05) label += "s";
            return label;
        }
        return trimNumber(v / ML_PER_FL_OZ) + " fl oz";
    }

    function displayNumber(grams) {
        var g = Number(grams) || 0;
        if (mode() === "imperial") return trimNumber(g / G_PER_OZ);
        return trimNumber(g);
    }

    function toGrams(shown) {
        var n = Number(shown) || 0;
        if (mode() === "imperial") return n * G_PER_OZ;
        return n;
    }

    function amountLabel() {
        return mode() === "imperial" ? "Amount (oz)" : "Amount (g)";
    }

    function refresh() {
        document.querySelectorAll(".measure").forEach(function (node) {
            var kind = node.getAttribute("data-kind");
            if (kind === "volume") node.textContent = formatVolume(node.getAttribute("data-ml"));
            else node.textContent = formatWeight(node.getAttribute("data-g"));
        });
        document.querySelectorAll("[data-units]").forEach(function (button) {
            var on = button.getAttribute("data-units") === mode();
            button.classList.toggle("is-on", on);
            button.setAttribute("aria-pressed", on ? "true" : "false");
        });
        listeners.forEach(function (fn) {
            fn(mode());
        });
    }

    function setMode(next) {
        try {
            localStorage.setItem(KEY, next === "imperial" ? "imperial" : "metric");
        } catch (err) {
            /* private browsing can block storage; the buttons still update this page */
        }
        refresh();
    }

    function toggleHtml() {
        var metricOn = mode() === "metric";
        return '<div id="unit-toggle" class="unit-toggle" role="group" aria-label="Measurement units">' +
            '<button type="button" class="btn btn-outline btn-small' + (metricOn ? " is-on" : "") + '" data-units="metric" aria-pressed="' + (metricOn ? "true" : "false") + '">Grams</button>' +
            '<button type="button" class="btn btn-outline btn-small' + (!metricOn ? " is-on" : "") + '" data-units="imperial" aria-pressed="' + (!metricOn ? "true" : "false") + '">Ounces</button>' +
            "</div>" +
            '<p class="unit-note">Grams is the default. Ounces switches weights to oz or lb, and liquids from milliliters to cups or fluid ounces. The amount of food does not change.</p>';
    }

    function mount() {
        if (!document.getElementById("unit-toggle") && document.querySelector(".measure")) {
            var list = document.querySelector(".ingredients-list");
            var host = list ? list.closest("section") : document.querySelector(".recipe-filters, .recipes-section");
            if (host && host.parentNode) {
                var wrap = document.createElement("div");
                wrap.innerHTML = toggleHtml();
                while (wrap.firstChild) host.parentNode.insertBefore(wrap.firstChild, host);
            }
        }
        refresh();
    }

    document.addEventListener("click", function (event) {
        var button = event.target.closest ? event.target.closest("[data-units]") : null;
        if (!button) return;
        setMode(button.getAttribute("data-units"));
    });

    window.featherUnits = {
        mode: mode,
        setMode: setMode,
        formatWeight: formatWeight,
        formatVolume: formatVolume,
        displayNumber: displayNumber,
        toGrams: toGrams,
        amountLabel: amountLabel,
        refresh: refresh,
        onChange: function (fn) { listeners.push(fn); }
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
    else mount();
})();
