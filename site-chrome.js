/* One header and one footer for every page.
   The first time this file runs it writes the header.
   The second time it writes the footer.
   404.html sets data-site-root="/FeatherMeals/" because that page is served for missing paths. */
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
        ["meal-planning.html", "Meal Planner"],
        ["recipe-builder.html", "Recipe Builder"],
        ["articles.html", "Articles"],
        ["pantry.html", "Pantry"],
        ["gear.html", "Gear"],
        ["index.html#about", "About"]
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
        '<a class="nav-logo" href="' + home() + '"><i class="fas fa-feather-alt" aria-hidden="true"></i><span>FeatherMeals</span></a>' +
        '<ul class="nav-menu">' + items() + '</ul>' +
        '<button class="nav-toggle" type="button" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button>' +
        '</div></nav>';

    var footer = '' +
        '<footer>' +
        '<div class="footer-container"><div class="footer-content">' +
        '<div class="footer-section"><h3>FeatherMeals</h3>' +
        '<p>Backcountry culinary. Real food, dried at home, eaten where the trail stops.</p></div>' +
        '<div class="footer-section"><h3>Quick Links</h3><ul>' + items() + '<li><a href="' + href("drying-guide.html") + '">Ingredient guide</a></li></ul></div>' +
        '</div><div class="footer-bottom">' +
        '<p>&copy; 2026 FeatherMeals. All rights reserved.</p>' +
        '<p class="footer-legal"><a href="' + href("affiliate-disclosure.html") + '">Affiliate disclosure</a> · <a href="' + href("privacy.html") + '">Privacy</a></p>' +
        '</div></div></footer>';

    if (!window.__fmChromeHeader) {
        window.__fmChromeHeader = true;
        document.write(header);
    } else {
        document.write(footer);
    }
})();

// Feedback stays private until the site has a moderation service.
document.addEventListener("DOMContentLoaded", function feedback() {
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
