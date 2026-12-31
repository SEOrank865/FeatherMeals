(function () {
    const links = Array.from(document.querySelectorAll('.gear-nav a'));
    const sections = links.map(link => document.getElementById(link.hash.slice(1)));
    const nav = document.querySelector('.gear-nav');
    if (!nav) return;
    let current = -2;
    function update() {
        let active = -1;
        sections.forEach((section, index) => {
            if (section && section.getBoundingClientRect().top <= 120) active = index;
        });
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 && window.scrollY > 0) {
            active = sections.length - 1;
        }
        if (active === current) return;
        current = active;
        links.forEach((link, index) => {
            if (index === active) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
        if (active >= 0 && nav.scrollWidth > nav.clientWidth) {
            const link = links[active];
            // Keep the active pill visible within the horizontal menu only.
            const navRect = nav.getBoundingClientRect();
            const rect = link.getBoundingClientRect();
            if (rect.left < navRect.left) nav.scrollLeft -= navRect.left - rect.left + 4;
            else if (rect.right > navRect.right) nav.scrollLeft += rect.right - navRect.right + 4;
        }
    }
    links.forEach((link, index) => {
        link.addEventListener('click', event => {
            const section = sections[index];
            if (!section || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            event.stopPropagation();
            history.pushState(null, '', link.hash);
            const header = document.querySelector('.navbar');
            const offset = (header ? header.getBoundingClientRect().height : 70) + 20;
            window.scrollTo({
                top: section.getBoundingClientRect().top + window.scrollY - offset,
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
            });
        });
    });
    window.addEventListener('popstate', update);
    links.forEach((link, index) => {
        link.addEventListener('click', event => {
            const section = sections[index];
            if (!section || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            event.stopPropagation();
            history.pushState(null, '', link.hash);
            const header = document.querySelector('.navbar');
            const offset = (header ? header.getBoundingClientRect().height : 70) + 20;
            window.scrollTo({
                top: section.getBoundingClientRect().top + window.scrollY - offset,
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
            });
        });
    });
    window.addEventListener('popstate', update);
    window.addEventListener('scroll', update, {passive: true});
    window.addEventListener('resize', update);
    window.addEventListener('hashchange', update);
    update();
})();
