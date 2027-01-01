/* Free pantry meal plan signup.
   A valid email unlocks the PDF download on this page.
   The address is also sent to our meal plan form at Kit, our email provider,
   through the shared helper in site-chrome.js. Kit's confirmation email
   also contains the download link. The PDF unlock does not
   depend on that signup succeeding. */

(function () {
    var PDF_HREF = (document.documentElement.dataset.siteRoot || "") + "downloads/feathermeals-pantry-meal-plan.pdf";
    var PDF_NAME = "feathermeals-pantry-meal-plan.pdf";
    var UNLOCK_KEY = "fm-pantry-meal-plan-unlocked";

    function sendMealPlanSignup(email) {
        try {
            return window.fmKitSignup("meal-plan-pdf", email).then(function () {
                return { sent: true };
            }).catch(function () {
                return { sent: false, reason: "request-failed" };
            });
        } catch (err) {
            return Promise.resolve({ sent: false, reason: "request-failed" });
        }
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
            <p>Enter your email to download the PDF here. Your address is saved for occasional FeatherMeals updates. See the <a href="${(document.documentElement.dataset.siteRoot || "")}privacy.html">privacy policy</a>.</p>
            <form id="meal-plan-signup"><label for="meal-plan-email">Email address</label>
                    <div class="meal-plan-fields">
                        <input id="meal-plan-email" name="email" type="email" autocomplete="email" required>
                        <button type="submit">Get the meal plan</button>
                    </div>
                    <span role="status"></span>
                </form>
                <div id="meal-plan-download" hidden>
                    <p role="status">The meal plan is ready to download on this page.</p>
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

        var messages = {
            sent: "Check your inbox to confirm your email address. The download link is in the confirmation email. You can also download the meal plan on this page now.",
            failed: "Signup failed. Please try again. You can still download the meal plan on this page."
        };
        var retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = "Try signing up again";
        retry.hidden = true;
        retry.style.marginLeft = ".5rem";
        panel.appendChild(retry);
        retry.addEventListener("click", function () {
            panel.hidden = true;
            form.hidden = false;
            status.textContent = "Signup failed. Please try again.";
            form.querySelector("button").disabled = false;
            emailInput.focus();
        });
        function setResult(result) {
            if (!messages[result]) return;
            panel.querySelector("p").textContent = messages[result];
            retry.hidden = result !== "failed";
            try { sessionStorage.setItem(UNLOCK_KEY + "-signup", result); } catch (err) {}
        }
        var sending = false;

        try {
            if (sessionStorage.getItem(UNLOCK_KEY) === "1") {
                setResult(sessionStorage.getItem(UNLOCK_KEY + "-signup"));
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

            if (sending) return;
            sending = true;
            var button = form.querySelector("button");
            button.disabled = true;
            status.textContent = "Checking the email address…";

            /* Unlock the PDF whether or not the Kit signup succeeds. */
            sendMealPlanSignup(email).catch(function () {
                return { sent: false };
            }).then(function (result) {
                sending = false;
                button.disabled = false;
                setResult(result && result.sent ? "sent" : "failed");
                try { sessionStorage.setItem(UNLOCK_KEY, "1"); } catch (err) {}
                status.textContent = "";
                showDownload(panel, form);
            });
        });
    });
})();
