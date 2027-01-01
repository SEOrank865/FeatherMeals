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
        '<div class="footer-section"><h3>Quick Links</h3><ul>' + items() + '<li><a href="' + "#meal-plan" + '">Free meal plan</a></li><li><a href="' + href("drying-guide.html") + '">Ingredient guide</a></li></ul></div>' +
        '</div><div class="updates-row"><form id="updates">' +
        '<label for="updates-email">Email for occasional FeatherMeals updates</label>' +
        '<input id="updates-email" type="email" autocomplete="email" required>' +
        '<button type="submit">Sign up</button><span role="status"></span></form>' +
        '<span>Support FeatherMeals · Coming soon</span></div><div class="footer-bottom">' +
        '<p>&copy; 2026 FeatherMeals. All rights reserved.</p>' +
        '<p class="footer-legal"><a href="' + href("affiliate-disclosure.html") + '">Affiliate disclosure</a> · <a href="' + href("privacy.html") + '">Privacy</a></p>' +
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
                const response = await fetch("https://script.google.com/macros/s/AKfycbzTwkDEjoqkW6saX3hEQhJZ_29aBO70mNOs2-pGVHwV2G72Eh9Q00MR-7PAEWXwMPZ5/exec", {
                    method: "POST", mode: "no-cors",
                    body: JSON.stringify({
                        email: form.querySelector("input").value.trim(),
                        date: new Date().toISOString(), source: "newsletter"
                    })
                });
                if (!response.ok && response.type !== "opaque") throw Error();
                status.textContent = "Signup sent. We can’t confirm whether your address was saved.";
                form.reset();
            } catch {
                status.textContent = "Signup failed. Please try again.";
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
