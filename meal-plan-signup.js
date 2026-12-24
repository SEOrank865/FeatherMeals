/* Free pantry meal plan signup.
   A valid email unlocks the PDF download on this page.
   No email provider is connected, so this file does not send mail
   and does not post the address anywhere. */

(function () {
    var PDF_HREF = "downloads/feathermeals-pantry-meal-plan.pdf";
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
