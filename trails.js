window.setupTrails = (plan, blankDay, save) => {
  const host = document.getElementById("trail");
  if (host.querySelector("input")) return;
  host.insertAdjacentHTML(
    "beforeend",
    `
 <p>GPX files stay in your browser. Named searches go to <a href="https://hiking.waymarkedtrails.org/">Waymarked Trails</a>. Map tiles from OpenStreetMap reveal the area you view. Use a GPX track with elevation for the best estimates.</p>
 <label>GPX track or route<input type="file" accept=".gpx" id="track"></label>
 <form id="trail-search"><label>Hike name<input required maxlength="100" placeholder="Wonderland Trail"></label><button>Search trails</button></form>
 <div id="matches"></div><p role="status" id="route-status"></p>
 <div id="route-tools" hidden>
 <div id="trail-map" style="height:340px;isolation:isolate"></div>
 <p>Move the sliders or select a marker and tap the route. Apply one day at a time. Reloading clears the map, but applied totals stay on this device.</p>
 <label>Day number<input id="trail-day" type="number" min="1" value="1"></label>
 <label>Place on map<select id="pin"><option>Start</option><option>Stop</option></select></label>
 <label>Start point<input id="start-point" type="range" min="0"></label>
 <label>Stop point<input id="stop-point" type="range" min="0"></label>
 <p id="leg" aria-live="polite"></p><button type="button" id="apply-leg">Apply to day</button></div>`,
  );
  const $ = (s) => host.querySelector(s),
    status = $("#route-status"),
    start = $("#start-point"),
    stop = $("#stop-point"),
    day = $("#trail-day"),
    apply = $("#apply-leg"),
    pin = $("#pin"),
    matches = $("#matches");
  let map,
    layer,
    markers = [],
    points = [],
    ticket = 0,
    leg;
  const fail = () =>
    (status.textContent =
      "Route unavailable. Try another name or load a GPX file (up to 8 MB, 60,000 points).");
  function show(segments, name) {
    const rows = segments.filter((s) => s.length > 1);
    const all = rows.flat();
    if (
      all.length < 2 ||
      all.length > 60000 ||
      all.some(
        (p) =>
          !Number.isFinite(p.lat) ||
          !Number.isFinite(p.lng) ||
          Math.abs(p.lat) > 90 ||
          Math.abs(p.lng) > 180,
      )
    )
      throw Error();
    points = all;
    $("#route-tools").hidden = false;
    if (!map) {
      map = L.map("trail-map");
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map);
      map.on("click", (e) => {
        let best = Infinity,
          index = 0;
        points.forEach((p, i) => {
          const d = e.latlng.distanceTo(p);
          if (d < best) {
            best = d;
            index = i;
          }
        });
        (pin.selectedIndex ? stop : start).value = index;
        pin.selectedIndex = 1 - pin.selectedIndex;
        measure();
      });
    }
    if (layer) layer.remove();
    layer = L.polyline(rows, {
      color: "#864121",
      weight: 5,
      interactive: false,
    }).addTo(map);
    map
      .invalidateSize()
      .fitBounds(layer.getBounds(), { padding: [20, 20], maxZoom: 16 });
    start.max = stop.max = points.length - 1;
    start.value = 0;
    stop.value = stop.max;
    day.value = 1;
    status.textContent =
      name +
      " · " +
      points.length +
      " points. Check route order before applying. Gaps between segments are excluded. Estimates only.";
    measure();
  }
  function measure() {
    markers.forEach((m) => m.remove());
    const a = +start.value,
      b = +stop.value;
    markers = [a, b].map((i, j) =>
      L.circleMarker(points[i], {
        radius: 7,
        color: j ? "#ac4726" : "#16593a",
        fillOpacity: 1,
        interactive: false,
      })
        .addTo(map)
        .bindTooltip(j ? "Stop" : "Start", {
          permanent: true,
          direction: j ? "bottom" : "top",
        }),
    );
    let m = 0,
      gain = 0,
      missing = false;
    for (let i = a; i !== b;) {
      const prev = points[i],
        next = points[(i += Math.sign(b - a))];
      if (prev.segment !== next.segment) continue;
      m += L.latLng(prev).distanceTo(next);
      if (!Number.isFinite(prev.ele) || !Number.isFinite(next.ele))
        missing = true;
      else gain += Math.max(0, next.ele - prev.ele);
    }
    leg = {
      miles: +(m / 1609.344).toFixed(2),
      elevation: missing ? null : Math.round(gain / 0.3048),
    };
    $("#leg").textContent =
      "Points " +
      (a + 1) +
      " → " +
      (b + 1) +
      " · " +
      leg.miles +
      " mi · " +
      (missing
        ? "Elevation missing. Existing gain stays unchanged. Enter gain manually."
        : leg.elevation + " ft gain");
    apply.disabled = !leg.miles;
  }
  start.oninput = stop.oninput = measure;
  apply.onclick = () => {
    const i = +day.value - 1;
    if (!Number.isInteger(i) || i < 0 || i > plan.days.length || i >= 100) {
      status.textContent = "Choose an existing day or the next day.";
      return;
    }
    if (!plan.days[i]) plan.days.push({ ...blankDay(), elevation: 0 });
    plan.days[i].miles = leg.miles;
    if (leg.elevation !== null) plan.days[i].elevation = leg.elevation;
    save();
    status.textContent =
      "Saved day " +
      (i + 1) +
      " · " +
      leg.miles +
      " mi. " +
      (leg.elevation === null ? "Check elevation manually." : "");
    day.value = i + 2;
    start.value = stop.value;
    stop.value = stop.max;
    pin.selectedIndex = 1;
    measure();
  };
  $("#track").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const id = ++ticket;
    matches.replaceChildren();
    $("#route-tools").hidden = true;
    try {
      if (file.size > 8388608) throw Error();
      const text = await file.text();
      if (id !== ticket) return;
      if (/<!DOCTYPE/i.test(text)) throw Error();
      const doc = new DOMParser().parseFromString(text, "application/xml");
      if (
        doc.documentElement.localName !== "gpx" ||
        doc.querySelector("parsererror")
      )
        throw Error();
      const nodes = (parent, key) =>
        Array.from(parent.getElementsByTagNameNS("*", key));
      let paths = nodes(doc, "trkseg");
      if (!paths.length) paths = nodes(doc, "rte");
      show(
        paths.map((s, segment) =>
          nodes(s, s.localName === "rte" ? "rtept" : "trkpt").map((p) => {
            const val = (x) => (x?.trim() ? Number(x) : NaN);
            return {
              lat: val(p.getAttribute("lat")),
              lng: val(p.getAttribute("lon")),
              ele: val(nodes(p, "ele")[0]?.textContent),
              segment,
            };
          }),
        ),
        file.name,
      );
    } catch {
      fail();
    } finally {
      e.target.value = "";
    }
  };
  const api = async (path) => {
    const res = await fetch(
      "https://hiking.waymarkedtrails.org/api/v1/" + path,
      { signal: AbortSignal.timeout(18000) },
    );
    if (!res.ok) throw Error();
    return res.json();
  };
  $("#trail-search").onsubmit = async (e) => {
    e.preventDefault();
    const id = ++ticket;
    matches.replaceChildren();
    status.textContent = "Searching…";
    $("#route-tools").hidden = true;
    try {
      const data = await api(
        "list/search?query=" +
          encodeURIComponent($("#trail-search input").value.trim()),
      );
      if (id !== ticket) return;
      for (const r of data.results.slice(0, 10)) {
        if (
          !["relation", "way"].includes(r.type) ||
          !Number.isSafeInteger(r.id)
        )
          continue;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = r.name + " · " + r.id;
        button.onclick = async () => {
          const current = ++ticket;
          $("#route-tools").hidden = true;
          status.textContent = "Loading route…";
          try {
            const data = await api("details/" + r.type + "/" + r.id);
            if (current !== ticket) return;
            const paths = [];
            function collect(node) {
              if (node.geometry?.type === "LineString") {
                const coords = node.geometry.coordinates;
                if (node.direction === 1 || node.direction === -1) {
                  const last = paths.at(-1)?.at(-1);
                  if (
                    last &&
                    Math.hypot(
                      last[0] - coords.at(-1)[0],
                      last[1] - coords.at(-1)[1],
                    ) <
                      Math.hypot(last[0] - coords[0][0], last[1] - coords[0][1])
                  )
                    coords.reverse();
                }
                paths.push(coords);
              } else (node.main || node.ways || []).forEach(collect);
            }
            collect(data.route);
            show(
              paths.map((path, segment) =>
                path.map(([x, y]) => ({
                  ...L.Projection.SphericalMercator.unproject(L.point(x, y)),
                  segment,
                })),
              ),
              r.name + " · Waymarked Trails / OpenStreetMap",
            );
          } catch {
            if (current === ticket) fail();
          }
        };
        matches.append(button);
      }
      status.textContent = matches.children.length
        ? "Choose a route. If the match is incomplete, load GPX instead."
        : "No matching routes. Try GPX instead.";
    } catch {
      if (id === ticket) fail();
    }
  };
};
