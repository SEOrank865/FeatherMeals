(() => {
    const input = document.getElementById("veg");
    const group = document.getElementById("food-group");
    const status = document.getElementById("matches");
    const cards = document.querySelectorAll("section[data-search]");
    function filter() {
        const query = input.value.trim().toLowerCase();
        let count = 0;
        for (const card of cards) {
            card.hidden = (group.value && group.value !== card.dataset.category)
                || !card.dataset.search.includes(query);
            if (!card.hidden) count++;
        }
        status.textContent = count === 0 ? "0 matches. Try another name or food group."
            : count + (count === 1 ? " ingredient" : " ingredients");
    }
    input.addEventListener("input", filter);
    group.addEventListener("change", filter);
    window.addEventListener("pageshow", filter);
    filter();
})();
