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
