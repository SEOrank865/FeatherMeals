/* Free pantry meal plan signup.
   Sends the address to our meal plan form at Kit through the shared helper
   in site-chrome.js. Kit emails the meal plan to the subscriber. */
(function () {
    document.addEventListener("DOMContentLoaded", function () {
        var root = document.documentElement.dataset.siteRoot || "";
        var oldKeys = ["fm-pantry-meal-plan-unlocked", "fm-pantry-meal-plan-unlocked-signup", "fm-plan-shown"];
        try {
            oldKeys.forEach(function (key) { sessionStorage.removeItem(key); });
        } catch (err) {}

        var offer = document.createElement("dialog");
        offer.id = "meal-plan";
        offer.className = "fm-box";
        offer.style.cssText = "width:min(90vw,32rem);box-sizing:border-box;margin:auto;padding:1.5rem;border-radius:1rem";
        offer.setAttribute("aria-labelledby", "offer-title");
        offer.innerHTML = '<button type="button" class="meal-plan-close" style="float:right">Close</button>' +
            '<h2 id="offer-title" style="display:flow-root">Get our free pantry meal plan by email</h2>' +
            '<p id="meal-plan-intro">Enter your email and we will send you our free pantry meal plan, made with ingredients found in most pantries, plus occasional FeatherMeals updates. You can unsubscribe from any email. See our <a href="' + root + 'privacy.html">privacy policy</a>.</p>' +
            '<form id="meal-plan-signup"><label for="meal-plan-email">Email address</label>' +
            '<div class="meal-plan-fields">' +
            '<input id="meal-plan-email" name="email" type="email" autocomplete="email" required>' +
            '<button type="submit">Email me the meal plan</button>' +
            '</div></form>' +
            '<p id="meal-plan-status" role="status"></p>';
        document.body.append(offer);

        var form = offer.querySelector("#meal-plan-signup");
        var emailInput = offer.querySelector("#meal-plan-email");
        var status = offer.querySelector("#meal-plan-status");
        var button = form.querySelector("button");
        var sending = false;
        var returnedTo = null;

        function openPlan() {
            if (!offer.open) {
                returnedTo = document.activeElement;
                offer.showModal();
            }
            if (!form.hidden) emailInput.focus();
        }
        offer.querySelector(".meal-plan-close").addEventListener("click", function () {
            offer.close();
        });
        offer.addEventListener("close", function () {
            if (returnedTo && typeof returnedTo.focus === "function") returnedTo.focus();
        });
        document.addEventListener("click", function (event) {
            var link = event.target.closest && event.target.closest('a[href="#meal-plan"]');
            if (link) {
                event.preventDefault();
                openPlan();
            }
        });
        window.addEventListener("hashchange", function () {
            if (location.hash === "#meal-plan") openPlan();
        });
        if (location.hash === "#meal-plan") openPlan();

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            var email = (emailInput.value || "").trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                status.textContent = "Enter a valid email address to get the meal plan.";
                emailInput.focus();
                return;
            }
            if (sending) return;
            sending = true;
            button.disabled = true;
            status.textContent = "Sending…";

            Promise.resolve().then(function () {
                return window.fmKitSignup("meal-plan-pdf", email);
            }).then(function () {
                form.hidden = true;
                form.reset();
                offer.querySelector("#meal-plan-intro").hidden = true;
                offer.querySelector("#offer-title").textContent = "You're in!";
                status.textContent = "Your meal plan is on its way to your inbox.";
            }).catch(function () {
                status.textContent = "Signup failed. Please try again.";
            }).then(function () {
                sending = false;
                button.disabled = false;
            });
        });
    });
})();
