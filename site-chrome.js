/* Email signups are handled by Kit. Both forms send only the email address.
   Kit can return HTTP 200 for a response that is not a successful signup,
   so only a JSON status of "success" counts. If Kit asks for a security
   check, the visitor completes it on Kit's own page in a dialog. */
(function () {
    if (window.fmKitSignup) return;
    function securityCheck(address) {
        return new Promise(function (resolve) {
            var target;
            try { target = new URL(address); } catch (e) { resolve(false); return; }
            if (target.origin !== "https://app.kit.com" || target.pathname.indexOf("/forms/guards/") !== 0) {
                resolve(false);
                return;
            }
            var dialog = document.createElement("dialog");
            dialog.setAttribute("aria-label", "Kit security check");
            dialog.style.cssText = "width:min(92vw,30rem);max-height:90vh;box-sizing:border-box;margin:auto;padding:1rem;border:0;border-radius:1rem;background:#fff;color:#173d32;overflow:auto";
            var text = document.createElement("p");
            text.textContent = "Please complete this security check to finish signing up.";
            var frame = document.createElement("iframe");
            frame.title = "Kit security check";
            frame.style.cssText = "display:block;width:100%;height:420px;border:0";
            var cancel = document.createElement("button");
            cancel.type = "button";
            cancel.textContent = "Cancel";
            dialog.append(text, frame, cancel);
            var done = false;
            function finish(ok) {
                if (done) return;
                done = true;
                window.removeEventListener("message", onMessage);
                if (dialog.open) dialog.close();
                dialog.remove();
                resolve(ok);
            }
            function onMessage(event) {
                if (event.origin !== "https://app.kit.com" || event.source !== frame.contentWindow) return;
                var data = event.data;
                if (!data || typeof data !== "object") return;
                if (data.name === "ckjs:guard:confirmed") finish(true);
                if (data.name === "ckjs:guard:size" && Number(data.height) > 0) {
                    frame.style.height = Math.min(Math.max(Number(data.height), 200), 700) + "px";
                }
            }
            window.addEventListener("message", onMessage);
            cancel.addEventListener("click", function () { finish(false); });
            dialog.addEventListener("cancel", function (event) { event.preventDefault(); finish(false); });
            dialog.addEventListener("close", function () { finish(false); });
            document.body.appendChild(dialog);
            try {
                dialog.showModal();
                frame.src = target.href;
            } catch (e) {
                finish(false);
            }
        });
    }

    window.fmKitSignup = async function (list, email) {
        var endpoints = {
            "newsletter": "https://app.kit.com/forms/10414357/subscriptions",
            "meal-plan-pdf": "https://app.kit.com/forms/10414362/subscriptions"
        };
        if (!Object.prototype.hasOwnProperty.call(endpoints, list)) throw new Error("Unknown list");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid email");
        var data = new FormData();
        data.append("email_address", email);
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        var timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
        var result;
        try {
            var options = {
                method: "POST",
                mode: "cors",
                credentials: "omit",
                headers: { "Accept": "application/json" },
                body: data
            };
            if (controller) options.signal = controller.signal;
            var response = await fetch(endpoints[list], options);
            if (!response.ok) throw new Error("Signup failed");
            result = await response.json();
        } finally {
            if (timer) clearTimeout(timer);
        }
        if (result && result.status === "success") return;
        if (result && result.status === "quarantined") {
            if (await securityCheck(result.url)) {
                window.dispatchEvent(new CustomEvent("fm-kit-signup-confirmed", { detail: list }));
                return;
            }
        }
        throw new Error("Signup failed");
    };
})();

/* One header and one footer for every page.
   The first time this file runs it writes the header.
   The second time it writes the footer.
   404.html sets data-site-root="/" because that page is served for missing paths. */
(function () {
    var root = document.documentElement.getAttribute("data-site-root") || "";
    var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (!page || page === "feathermeals") page = "index.html";
    if (page === "meal-builder.html") page = "recipe-builder.html";

    function href(file) {
        return root + file;
    }

    function home() {
        return root ? root : "index.html";
    }

    var links = [
        ["recipes.html", "Recipes"],
        ["meal-planning.html", "Trip Planner"],
        ["recipe-builder.html", "Recipe Builder"],
        ["articles.html", "Articles"],
        ["gear.html", "Gear"],
        ["account.html", "Account"],
    ];

    function items() {
        return links.map(function (pair) {
            var current = page === pair[0].split("#")[0] && pair[0].indexOf("#") === -1 ? ' aria-current="page"' : "";
            return '<li><a href="' + href(pair[0]) + '"' + current + ">" + pair[1] + "</a></li>";
        }).join("");
    }

    var header = '' +
        '<nav class="navbar">' +
        '<div class="nav-container">' +
        '<a class="nav-logo" href="' + home() + '"><img src="' + href("feather-mark.svg") + '" width="36" height="36" alt=""><span>FeatherMeals</span></a>' +
        '<ul class="nav-menu">' + items() + '</ul>' +
        '<button class="nav-toggle" type="button" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button>' +
        '</div></nav>';

    var footer = '' +
        '<footer>' +
        '<div class="footer-container"><div class="footer-content">' +
        '<div class="footer-section"><h3>FeatherMeals</h3>' +
        '<p>Backcountry meals, made at home. Real food, dried at home, eaten where the trail stops.</p></div>' +
        '<div class="footer-section"><h3>Quick Links</h3><ul>' + items() + '<li><a href="' + "#meal-plan" + '">Free meal plan by email</a></li><li><a href="' + href("drying-guide.html") + '">Ingredient guide</a></li></ul></div>' +
        '</div><div class="updates-row"><form id="updates">' +
        '<label for="updates-email">Email for our free pantry meal plan and occasional FeatherMeals updates</label>' +
        '<input id="updates-email" type="email" autocomplete="email" required>' +
        '<button type="submit">Sign up</button><span role="status"></span></form></div>' +
        '<div class="footer-support">' +
        '<p><strong>FeatherMeals is free to use.</strong> If our recipes or planning tools helped your trip, a donation helps support our work and keep the site going.</p>' +
        '<a class="footer-support-button" href="https://ko-fi.com/feathermeals" target="_blank" rel="noopener"><svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z"/><path d="M17 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 3v3M12 3v3"/></svg><span>Support FeatherMeals on Ko-fi</span></a></div><div class="footer-bottom">' +
        '<p>&copy; 2026 FeatherMeals. All rights reserved.</p>' +
        '<p class="footer-legal"><a href="' + href("affiliate-disclosure.html") + '">Affiliate disclosure</a> · <a href="' + href("privacy.html") + '">Privacy</a> · <a href="mailto:hello@feathermeals.com">Contact</a></p>' +
        '</div></div></footer>';

    if (!window.__fmChromeHeader) {
        window.__fmChromeHeader = true;
        document.write(header);
    } else {
        document.write(footer);
        document.write('<script' + (page === "meal-planning.html" ? ' defer' : '') + ' src="' + href("meal-plan-signup.js") + '"><\/script>');
        if (!window.__fmClicksLoader) {
            window.__fmClicksLoader = true;
            document.write('<script defer src="' + href("clicks.js") + '"><\/script>');
        }
        const form = document.getElementById("updates");
        form.addEventListener("submit", async event => {
            event.preventDefault();
            const button = form.querySelector("button");
            const status = form.querySelector('[role="status"]');
            if (button.disabled) return;
            button.disabled = true;
            status.textContent = "Sending…";
            try {
                await window.fmKitSignup("newsletter", form.querySelector("input").value.trim());
                status.textContent = "You're subscribed! Check your inbox for your free meal plan.";
                form.reset();
            } catch {
                status.textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.querySelector("input").value.trim())
                    ? "Signup failed. Please try again."
                    : "Enter a valid email address to sign up.";
            } finally {
                button.disabled = false;
            }
        });
    }
})();

// Feedback stays private until the site has a moderation service.
// Set to true to show the private rating and comment box on recipe pages again.
var SHOW_RECIPE_FEEDBACK = false;
document.addEventListener("DOMContentLoaded", function feedback() {
    if (!SHOW_RECIPE_FEEDBACK) return;
    if (document.body.classList.contains("article-template")) return;
    const main = document.querySelector("main.recipe-main .container");
    if (!main || document.getElementById("recipe-feedback")) return;
    const key = "fm-feedback-v1:" + location.pathname;
    const form = document.createElement("form");
    form.className = "fm-box";
    form.id = "recipe-feedback";
    form.innerHTML = `
        <h2>How did this meal turn out?</h2>
        <p>Private on this browser. Public ratings and moderated comments are not available yet.</p>
        <fieldset><legend>Your rating</legend></fieldset>
        <label>Comment draft<textarea rows="3" maxlength="1500" placeholder="What would you change next time?"></textarea></label>
        <div><button>Save on this device</button><button type="reset">Clear feedback</button></div>
        <span role="status"></span>`;
    main.append(form);
    const stars = form.querySelector("fieldset");
    const note = form.querySelector("textarea");
    const status = form.querySelector("span");
    let rating = 0;
    function paint(value) {
        rating = value;
        [...stars.querySelectorAll("button")].forEach((button, i) => {
            button.textContent = i < rating ? "★" : "☆";
            button.setAttribute("aria-pressed", i + 1 === value);
        });
        status.textContent = value ? value + " out of 5" : "";
    }
    for (let i = 1; i <= 5; i++) {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", i + (i === 1 ? " star" : " stars"));
        button.onclick = () => paint(i);
        stars.append(button);
    }
    paint(0);
    try {
        const data = JSON.parse(localStorage.getItem(key));
        if (data) { paint(data.rating); note.defaultValue = data.comment; }
    } catch { status.textContent = "Could not read local feedback."; }
    form.onsubmit = event => {
        event.preventDefault();
        try {
            localStorage.setItem(key, JSON.stringify({rating, comment: note.value}));
            status.textContent = "Saved privately on this browser.";
        } catch { status.textContent = "Storage unavailable. Changes were not saved."; }
    };
    form.onreset = event => {
        event.preventDefault();
        try { localStorage.removeItem(key); note.value = ""; paint(0); }
        catch { status.textContent = "Could not clear local feedback."; }
    };
});

// Keep the authored links as a fallback when the catalog is unavailable.
if (!window.fmRelated) {
    window.fmRelated = true;
    document.addEventListener("DOMContentLoaded", async () => {
        const grid = document.querySelector(".related-grid");
        if (!grid || document.body.classList.contains("article-template")) return;
        const photos = {
        "chicken-burrito-bowl.html": "images/dan-edwards-KwnMOxpHLE4-unsplash.jpg",
        "thanksgiving-casserole.html": "images/photo-1557786372-6523bff1f99b.jpg",
        "beef-potato-hash.html": "images/m-b-Tr-faG4v38w-unsplash.jpg",
        "creamy-mushroom-pasta.html": "images/neom-0SUho_B0nus-unsplash.jpg",
        "thai-peanut-noodles.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash.jpg",
        "egg-potato-scramble.html": "images/dariusz-sankowski-3OiYMgDKJ6k-unsplash.jpg",
        "lentil-curry.html": "images/dan-edwards-KwnMOxpHLE4-unsplash.jpg",
        "power-oatmeal.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash.jpg",
        "coffee-cake.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash.jpg",
        "backcountry-egg-salad-wrap.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash.jpg",
        "backcountry-wraps.html": "images/alina-fedorchenko-8YbwaNCRexI-unsplash.jpg",
        "trail-mac-cheese.html": "images/dan-edwards-KwnMOxpHLE4-unsplash.jpg",
        "trail-mix-energy-bites.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash.jpg",
        "quinoa-breakfast-bowl.html": "images/alina-fedorchenko-8YbwaNCRexI-unsplash.jpg",
        "recipe-biscuits-gravy.html": "images/alina-fedorchenko-8YbwaNCRexI-unsplash.jpg",
        "southwest-zucchini-rice-bowl.html": "images/m-b-Tr-faG4v38w-unsplash.jpg",
        "ridgeline-smoky-bbq-trail-sauce.html": "images/dariusz-sankowski-3OiYMgDKJ6k-unsplash.jpg",
        "article-is-the-feathermeals-method-worth-it.html": "images/pexels-39060103.jpg",
        "article-dehydrate-eggs.html": "images/pexels-4110225.jpg",
        "article-rice-or-instant.html": "images/pexels-36346840.jpg",
        "article-dehydrate-chicken.html": "images/pexels-8250430.jpg",
        "article-maltodextrin-sauces.html": "images/pexels-5855238.jpg",
        "article-cheese-on-the-trail.html": "images/pexels-36570893.jpg",
        "article-plan-calories-and-weight.html": "images/pexels-9629915.jpg",
        "article-rehydrate-trail-meals.html": "images/pexels-9508457.jpg",
        "article-daily-hike-length.html": "images/pexels-15882637.jpg",
        "article-heavy-elevation-gain.html": "images/pexels-15605681.jpg",
        "article-hiking-in-large-groups.html": "images/pexels-20315033.jpg",
        "article-ultralight-backpacking.html": "images/pexels-14897550.jpg"
};
        function cardPhoto(src) {
            return src.replace(/(\.[a-z]+)$/i, "-800$1");
        }
        function pick(list, count) {
            const pool = list.filter(item => photos[item.href] && !location.pathname.endsWith("/"+item.href));
            const picks = [];
            while (pool.length && picks.length < count) {
                picks.push(...pool.splice(Math.floor(Math.random()*pool.length),1));
            }
            return picks;
        }
        try {
            const [menu, reading] = await Promise.all(["site-recipes","articles"].map(file =>
                fetch("data/"+file+".json").then(r=>r.json())));
            const choices = [...pick(menu.recipes.filter(r=>!r.draft && r.status!=="draft"), 2), ...pick(reading.articles,1)];
            if (!choices.length) return;
            grid.replaceChildren(...choices.map(item=>{
                const card = document.createElement("article");
                card.className = "related-card";
                const image = new Image();
                image.src = cardPhoto(photos[item.href]);
                image.alt = "";
                image.loading = "lazy";
                image.decoding = "async";
                const title = document.createElement("h3");
                title.textContent = item.name || item.title;
                const link = document.createElement("a");
                link.href = item.href;
                link.className = "btn btn-outline";
                link.textContent = item.name ? "View recipe" : "Read article";
                card.append(image,title,link);
                return card;
            }));
        } catch { /* Static recommendations remain available. */ }
    });
}
