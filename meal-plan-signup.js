/* Free pantry meal plan signup.
   A valid email unlocks the PDF download on this page.
   No email provider is connected, so this file does not send mail
   and does not post the address anywhere. */

(function () {
    var PDF_HREF = (document.documentElement.dataset.siteRoot || "") + "downloads/feathermeals-pantry-meal-plan.pdf";
    var PDF_NAME = "feathermeals-pantry-meal-plan.pdf";
    var UNLOCK_KEY = "fm-pantry-meal-plan-unlocked";

    /* EMAIL PROVIDER HOOK — not connected.
       When an email service is chosen later, fill in this object and
       complete sendMealPlanSignup() below.
       Leave every field empty until then.
       Do not add a provider name, account id, API key, form id,
       or Apps Script URL here until that choice is made. */
    var MEAL_PLAN_EMAIL_PROVIDER = {
        connected: false,
        name: "",
        endpoint: "",
        formId: "",
        apiKey: ""
    };

    function sendMealPlanSignup(email) {
        /* Provider connection goes here. This block is intentionally empty.
           email is the address the visitor entered.
           Use MEAL_PLAN_EMAIL_PROVIDER only after a service is chosen. */
        void email;
        void MEAL_PLAN_EMAIL_PROVIDER;
        return Promise.resolve({ sent: false, reason: "provider-not-connected" });
    }

    function validEmail(value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    }

    function showDownload(panel, form) {
        form.hidden = true;
        panel.hidden = false;
        var link = panel.querySelector("a");
        if (link) link.focus();
    }

    document.addEventListener("DOMContentLoaded", function () {
        const offer = document.createElement("dialog");
        offer.id = "meal-plan";
        offer.className = "fm-box";
        offer.style.cssText="width:min(90vw,32rem);margin:auto;padding:1.5rem;border-radius:1rem";
        offer.setAttribute("aria-labelledby","offer-title");
        offer.innerHTML = `<button type="button" style="float:right">Close</button>
            <h2 id="offer-title">Free meal plan PDF</h2>
            <p>A free meal plan made with ingredients found in most pantries. The sample day is about 2,462 calories and $7.87, with no dehydrator, vacuum sealer, or other special equipment. These five meals use ingredients found in most pantries.</p>
            <p>Email delivery isn’t set up yet. Your address stays on this page. Download the PDF here after entering it.</p>
            <form id="meal-plan-signup"><label for="meal-plan-email">Email address</label>
                    <div class="meal-plan-fields">
                        <input id="meal-plan-email" name="email" type="email" autocomplete="email" required>
                        <button type="submit">Get the meal plan</button>
                    </div>
                    <span role="status"></span>
                </form>
                <div id="meal-plan-download" hidden>
                    <p>The meal plan is ready to download on this page.</p>
                    <a class="btn btn-primary" href="downloads/feathermeals-pantry-meal-plan.pdf" download="feathermeals-pantry-meal-plan.pdf">Download the meal plan PDF</a>
                </div>`;
        document.body.append(offer);
        let shown = false;
        function openPlan(fromLink = false) {
            try { shown ||= sessionStorage.getItem("fm-plan-shown") === "1"; } catch {}
            if (shown || fromLink) {
                // Subsequent requests use the same form inline without a second popup.
                offer.setAttribute("open","");
                offer.style.position="static";
                offer.scrollIntoView({block:"center"});
            } else {
                offer.close();
                offer.style.removeProperty("position");
                offer.showModal();
                shown = true;
                try { sessionStorage.setItem("fm-plan-shown","1"); } catch {}
            }
            offer.querySelector("button").focus();
        }
        offer.querySelector("button").onclick = () => offer.close();
        document.querySelectorAll('a[href="#meal-plan"]').forEach(link => {
            link.onclick = event => { event.preventDefault(); openPlan(); };
        });
        if (location.hash === "#meal-plan") openPlan(true);
        var form = document.getElementById("meal-plan-signup");
        var panel = document.getElementById("meal-plan-download");
        if (!form || !panel) return;

        var emailInput = form.querySelector('input[type="email"]');
        var status = form.querySelector('[role="status"]');
        var downloadLink = panel.querySelector("a");
        if (downloadLink) {
            downloadLink.setAttribute("href", PDF_HREF);
            downloadLink.setAttribute("download", PDF_NAME);
        }

        try {
            if (sessionStorage.getItem(UNLOCK_KEY) === "1") {
                showDownload(panel, form);
            }
        } catch (err) {
            /* Private mode can block sessionStorage. The form still works. */
        }

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            var email = (emailInput.value || "").trim();
            if (!validEmail(email)) {
                status.textContent = "Enter a valid email address to download the meal plan.";
                emailInput.focus();
                return;
            }

            var button = form.querySelector("button");
            button.disabled = true;
            status.textContent = "Checking the email address…";

            sendMealPlanSignup(email).then(function (result) {
                try { sessionStorage.setItem(UNLOCK_KEY, "1"); } catch (err) {}
                status.textContent = "";
                showDownload(panel, form);
                if (result && result.sent) {
                    /* A later provider connection may set sent to true.
                       Until then this branch is unused, and the page
                       must not say that an email was sent. */
                }
            }).catch(function () {
                button.disabled = false;
                status.textContent = "The download could not be unlocked. Please try again.";
            });
        });
    });
})();
