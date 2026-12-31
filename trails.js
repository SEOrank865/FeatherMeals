window.setupTrails = (plan, blankDay, save) => {
  const host = document.getElementById("trail");
  if (host.querySelector("input")) return;
  host.insertAdjacentHTML(
    "beforeend",
    `

 <form id="trail-search"><label>Hike name<input required maxlength="100" value="Wonderland Trail"></label><button>Search trails</button></form>
 <div id="matches"></div><p role="status" id="route-status"></p>
 <div id="trail-map" style="height:340px;isolation:isolate"></div>
 <small>Maps © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></small>
 <details><summary>Have a GPX file? Use it instead.</summary><label>GPX track or route<input type="file" accept=".gpx" id="track"></label></details>
 <div id="route-tools" hidden>
 <p>Choose a distance and apply it to each day. The next day starts where you stopped. Reloading restores your selected search trail. Upload a GPX file again after reloading; your saved days stay here.</p>
 <div class="pl-split"><label>Miles for this day<input type="number" id="leg-miles" min="0.01" step="0.01"></label>
 <label>Day number<input id="trail-day" type="number" min="1" value="1"></label>
 <button type="button" id="apply-leg">Apply to day</button></div>
 <p id="leg" aria-live="polite"></p><div id="profile"></div>
 <button type="button" id="load-elevation" hidden>Load route elevation</button>
 <details><summary>Fine-tune with markers</summary><p>Select a marker and tap the map or move the sliders.</p><label>Place on map<select id="pin"><option>Start</option><option>Stop</option></select></label>
 <label>Start point<input id="start-point" type="range" min="0"></label><input aria-label="Start point number" type="number" min="1" id="start-number">
 <label>Stop point<input id="stop-point" type="range" min="0"></label><input aria-label="Stop point number" type="number" min="1" id="stop-number">
 </details></div>
 <small>GPX files stay on your device. Searches go to Waymarked Trails. Selecting a result sends sampled route coordinates to <a href="https://open-meteo.com/">Open-Meteo</a> for terrain estimates. OpenStreetMap receives the map area you view.</small>`,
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
  // Store endpoint objects because inserting a new split changes vertex indices.
  const pendingDays=new Map();
  let elevationLoading=false, routeVersion=0;
  let needsLookup=false, routeName="", useRoute=false;
  const routeDays=new Map();
  const ROUTE_KEY="feathermeals-route-v1";
  function rememberRoute(value){
    try{
      if(value)localStorage.setItem(ROUTE_KEY,JSON.stringify(value));
      else localStorage.removeItem(ROUTE_KEY);
    }catch{}
  }
  document.getElementById("days").addEventListener("input",event=>{
    const match=/^day-(\d+)-(elevation|miles)$/.exec(event.target.id);
    if(match)pendingDays.delete(plan.days[+match[1]]);
  });
  const fail = () => {
    $("#route-tools").hidden=!points.length;
    (status.textContent =
      "Route unavailable. Try another name or load a GPX file (up to 8 MB, 60,000 points).");
  };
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
    routeVersion++;
    elevationLoading=false;
    needsLookup=false;
    useRoute=false;
    routeName=name;
    routeDays.clear();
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
    $("#start-number").max = $("#stop-number").max = points.length;
    drawProfile(name.startsWith("Wonderland Trail example")?"Elevation loads when you split or apply this trail to a day.":"");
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
  function drawProfile(note){
    const profile = $("#profile");
    $("#load-elevation").hidden=!(needsLookup && !elevationLoading);
    const travel=[0];
    for(let i=1;i<points.length;i++)travel.push(travel[i-1]+span(points[i-1],points[i]));
    profile.textContent = note || "No complete elevation profile available. Load a GPX with elevation.";
    const end=points.findIndex(p=>!Number.isFinite(p.ele));
    const known=end<0?points:points.slice(0,end);
    if (known.length>1) {
      const feet = known.map(p=>Math.round(p.ele/0.3048));
      const low = Math.min(...feet), high = Math.max(...feet);
      const line = feet.map((h,i) =>
        (i && points[i-1].segment===points[i].segment ? "L":"M") +
        (600*travel[i]/(travel.at(-1)||1)).toFixed(2)+" "+(95-90*(h-low)/(high-low||1)).toFixed(1)
      ).join(" ");
      const area=line.split("M").filter(Boolean).map(segment=>{
        const first=segment.split(" ")[0], last=segment.split("L").at(-1).split(" ")[0];
        return "M"+segment+" L"+last+" 100 H"+first+" Z";
      }).join(" ");
      profile.innerHTML = `${end<0?"":"Partial · "}Elevation along the route · ${low} to ${high} ft
        <svg viewBox="0 0 600 100" role="img" aria-label="Elevation across the route, ${low} to ${high} feet">
        <defs><linearGradient id="terrain-fill" x2="0" y2="1"><stop stop-color="#408062"/><stop offset="1" stop-color="#ecf4ed"/></linearGradient></defs>
        <path stroke="#d0ddd5" d="M0 25H600M0 50H600M0 75H600"/>
        <path fill="url(#terrain-fill)" d="${area}"/>
        <rect id="pl-band" height="100" fill="#cc7927" opacity=".18"/>
        <path stroke="#28614d" stroke-width="2" fill="none" d="${line}"/></svg><small>0 mi · ${(travel.at(-1)/1609.344).toFixed(2)} mi total</small>`;
    }
  }
  const distance = $("#leg-miles");
  const span = (a,b) => a.segment===b.segment ? L.latLng(a).distanceTo(b) : 0;
  function between(a,b,f) {
    const mix = key => a[key]+(b[key]-a[key])*f;
    return {offset:mix("offset"),lat:mix("lat"),lng:mix("lng"),ele:mix("ele"),segment:a.segment};
  }
  // Insert the precise stop even on a sparse two-point GPX segment.
  function ensureElevation(){
    if(!needsLookup)return false;
    needsLookup=false;
    useRoute=true;
    elevations(null,ticket,routeName,true).catch(()=>{});
    return true;
  }
  function split() {
    let remaining=distance.valueAsNumber*1609.344;
    if(remaining>0)ensureElevation();
    if(!(remaining>0)){apply.disabled=true;return;}
    for(let i=+start.value+1;i<points.length;i++){
      const a=points[i-1], b=points[i], length=span(a,b);
      if(remaining>length+0.01){remaining-=length;continue;}
      if(length-remaining>0.01){
        points.splice(i,0,between(a,b,remaining/length));
        start.max=stop.max=points.length-1;
        $("#start-number").max=$("#stop-number").max=points.length;
      }
      stop.value=i;
      measure();
      return;
    }
    stop.value=stop.max;
    measure();
    status.textContent="That goes past the end. Showing the remaining distance.";
  }
  distance.onchange=split;
  distance.oninput=()=>{apply.disabled=!(distance.valueAsNumber>0);};
  distance.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();distance.blur();}};
  day.onchange=()=>{
    const index=+day.value-1;
    if(index<0 || !Number.isInteger(index) || index>plan.days.length)return;
    start.value=0;
    for(let i=0;i<index;i++){
      distance.value=plan.days[i].miles;
      if(+distance.value>0){split(); start.value=stop.value;}
    }
    stop.value=stop.max;
    measure();
  };
  // Keep a rolling window across searches, including cancelled requests.
  const requests = [], terrain = new Map();
  async function batch(samples,active,done,count,setStatus) {
    const coords=key=>samples.map(p=>p[key].toFixed(5)).join(",");
    const query="latitude="+coords("lat")+"&longitude="+coords("lng");
    if(terrain.has(query))return terrain.get(query);
    while(active()){
      const now=Date.now();
      while(requests.length && now-requests[0].time>=61000)requests.shift();
      if(requests.reduce((sum,r)=>sum+r.size,0)+samples.length<600)break;
      setStatus("Elevation "+done+" of "+count+" · waiting for the next minute…");
      await new Promise(resolve=>setTimeout(resolve,1000));
    }
    if(!active())throw Error();
    setStatus("Loading elevation "+(1+done/100)+"/"+Math.ceil(count/100)+" · Miles are ready.");
    requests.push({time:Date.now(),size:samples.length});
    const response=await fetch("https://api.open-meteo.com/v1/elevation?"+query,
      {signal:AbortSignal.timeout(18000)});
    if(!response.ok)throw Error();
    const values=(await response.json()).elevation;
    if(!Array.isArray(values)||values.length!==samples.length||!values.every(Number.isFinite))throw Error();
    if(terrain.size>=120)terrain.delete(terrain.keys().next().value);
    terrain.set(query,values);
    return values;
  }
  // Ignore small reversals while retaining long, gradual climbs.
  function denoise(values) {
    let pivot=0, direction=0;
    const filtered=values.slice();
    for(let i=1;i<values.length;i++){
      const delta=values[i]-values[pivot];
      if(Math.abs(delta)>=3 || direction*delta>0){
        direction=Math.sign(delta);
        pivot=i;
      } else filtered[i]=values[pivot];
    }
    return filtered;
  }
  async function elevations(rows,current,name,inPlace=false) {
    if(!inPlace)pendingDays.clear();
    const source=inPlace?points.slice():rows.filter(row=>row.length>1).flat();
    const offsets=[0];
    for(let i=1;i<source.length;i++)offsets.push(offsets[i-1]+span(source[i-1],source[i]));
    const total=offsets.at(-1);
    if(!total)throw Error();
    const count=Math.min(550,Math.max(3,Math.ceil(total/125)+1));
    const step=total/(count-1);
    let j=1;
    const samples=Array.from({length:count},(_,i)=>{
      const d=i*step;
      while(j<source.length-1 && offsets[j]<d)j++;
      return between(source[j-1],source[j],(d-offsets[j-1])/(offsets[j]-offsets[j-1]||1));
    });
    // Keep distances on vertices so splitting a day during loading preserves its stops.
    const enriched=[];
    source.forEach((p,i)=>{
      if(!i || p.segment!==source[i-1].segment)enriched.push([]);
      const row=enriched.at(-1);
      if(row.length)for(let k=Math.floor(offsets[i-1]/step)+1;k<count && k*step<offsets[i];k++)
        row.push({...samples[k],offset:k});
      if(inPlace){p.offset=offsets[i]/step;row.push(p);}
      else row.push({...p,offset:offsets[i]/step});
    });
    if(inPlace){
      const a=points[+start.value],b=points[+stop.value];
      const typed=distance.value;
      const indices=new Map();
      points=enriched.flat();
      points.forEach((p,i)=>indices.set(p,i));
      start.max=stop.max=points.length-1;
      $("#start-number").max=$("#stop-number").max=points.length;
      start.value=indices.get(a)??0;
      stop.value=indices.get(b)??points.length-1;
      $("#start-number").value=+start.value+1;
      $("#stop-number").value=+stop.value+1;
      distance.value=typed;
    }else{
      show(enriched,name);
      useRoute=true;
    }
    const version=routeVersion;
    const active=()=>version===routeVersion;
    const setStatus=text=>{if(current===ticket)status.textContent=text;};
    elevationLoading=true;
    try {
      drawProfile("Loading elevation… Miles are ready.");
      const raw=[];
      // Reduce smoothing as the terrain samples get farther apart.
      const weight=0.25*Math.min(1,125/step);
      for(let i=0;i<count;i+=100){
        raw.push(...await batch(samples.slice(i,i+100),active,i,count,setStatus));
        if(!active())return;
        const values=denoise(raw.map((h,k)=>k && k<raw.length-1 ?
          h+weight*(raw[k-1]+raw[k+1]-2*h) : h));
        for(const p of points){
          const pos=Math.min(count-1,p.offset);
          if(pos>values.length-1)continue;
          const k=Math.min(values.length-2,Math.floor(pos));
          p.ele=values[k]+(values[k+1]-values[k])*(pos-k);
        }
        drawProfile("Loading elevation…");
        const typed=distance.value;
        measure();
        if(document.activeElement===distance)distance.value=typed;
      }
      elevationLoading=false;
      let changed=pendingDays.size>0;
      for(const [saved,[from,to]] of pendingDays){
        const index=plan.days.indexOf(saved);
        if(index<0 || saved.elevationManual)continue;
        const a=points.indexOf(from), b=points.indexOf(to);
        if(a<0 || b<0)continue;
        const gain=legStats(a,b).elevation;
        if(gain!==null)saved.elevation=gain;
      }
      pendingDays.clear();
      if(changed)save();
      setStatus(name+" · Open-Meteo terrain estimate. Check route order and gain before applying.");
    } catch {
      if(!active())return;
      elevationLoading=false;
      const changed=pendingDays.size>0;
      pendingDays.clear();
      // Discard incomplete terrain data so it cannot be saved as a day's gain.
      points.forEach(p=>{p.ele=NaN;});
      needsLookup=true;
      const typed=distance.value;
      measure();
      if(document.activeElement===distance)distance.value=typed;
      drawProfile("Elevation unavailable. Enter gain manually.");
      setStatus(name+" · Elevation lookup failed. Enter gain manually for each day.");
      if(changed)save();
    }
  }
  function legStats(a,b){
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
    return {
      meters:m, miles: +(m / 1609.344).toFixed(2),
      elevation: missing ? null : Math.round(gain / 0.3048),
    };
  }
  function measure() {
    $("#start-number").value = +start.value+1;
    $("#stop-number").value = +stop.value+1;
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
    leg = legStats(a,b);
    distance.value=leg.miles || "";
    const band=$("#pl-band");
    if(band){
      let total=0, before=0;
      for(let i=1;i<points.length;i++){
        total+=span(points[i-1],points[i]);
        if(i===Math.min(a,b))before=total;
      }
      band.setAttribute("x",600*before/(total||1));
      band.setAttribute("width",600*leg.meters/(total||1));
    }
    $("#leg").textContent = leg.miles+" mi · "+
      (leg.elevation===null ? "Elevation missing. Enter gain manually."
        : leg.elevation+" ft gain")+" · Points "+(a+1)+" → "+(b+1);
    apply.disabled = !leg.miles;
  }
  for (const [box,slider] of [[$("#start-number"),start],[$("#stop-number"),stop]]) {
    box.oninput = () => {
      if (box.value && box.validity.valid) {
        slider.value = box.valueAsNumber-1;
        ensureElevation();
        measure();
      }
    };
    box.onchange = measure;
  }
  start.oninput = stop.oninput = ()=>{
    ensureElevation();
    measure();
  };
  apply.onclick = () => {
    const i = +day.value - 1;
    if (!Number.isInteger(i) || i < 0 || i > plan.days.length || i >= 100) {
      status.textContent = "Choose an existing day or the next day.";
      return;
    }
    ensureElevation();
    if (!plan.days[i]) {
      const previous = plan.days[i - 1];
      const next = blankDay();
      if (previous) {
        next.pack = previous.pack ?? next.pack;
        next.temp = previous.temp ?? next.temp;
      }
      plan.days.push(next);
    }
    const saved=plan.days[i];
    const from=points[+start.value],to=points[+stop.value];
    saved.miles = leg.miles;
    assignLeg(saved,from,to);
    save();
    status.textContent =
      "Saved day " +
      (i + 1) +
      " · " +
      leg.miles +
      " mi. " +
      (saved.elevationManual ? "Your manual elevation gain is kept." :
        elevationLoading ? "Elevation will update when ready." : leg.elevation === null ? "Check elevation manually." : "");
    day.value = i + 2;
    start.value = stop.value;
    stop.value = stop.max;
    pin.selectedIndex = 1;
    measure();
  };
  function assignLeg(saved,from,to){
    useRoute=true;
    routeDays.set(saved,[from,to]);
    saved.elevationRoute=true;
    if(elevationLoading && !saved.elevationManual)pendingDays.set(saved,[from,to]);
    else pendingDays.delete(saved);
    if(!saved.elevationManual){
      const gain=elevationLoading?null:legStats(points.indexOf(from),points.indexOf(to)).elevation;
      saved.elevation=gain;
    }
  }
  function distances(){
    const out=[0];
    for(let i=1;i<points.length;i++)out.push(out[i-1]+span(points[i-1],points[i]));
    return out;
  }
  function pointAt(meters){
    let traveled=0;
    if(meters<=0)return points[0];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],length=span(a,b);
      if(traveled+length>=meters-0.01){
        const remaining=meters-traveled;
        if(remaining<=0.01)return a;
        if(length-remaining<=0.01)return b;
        const inserted=between(a,b,remaining/length);
        const first=points[+start.value],last=points[+stop.value];
        points.splice(i,0,inserted);
        start.max=stop.max=points.length-1;
        $("#start-number").max=$("#stop-number").max=points.length;
        start.value=points.indexOf(first);
        stop.value=points.indexOf(last);
        $("#start-number").value=+start.value+1;
        $("#stop-number").value=+stop.value+1;
        return inserted;
      }
      traveled+=length;
    }
    return points.at(-1);
  }
  function segmentForDay(index){
    const before=plan.days.slice(0,index).reduce((n,d)=>n+(Number(d.miles)||0),0)*1609.344;
    const length=(Number(plan.days[index].miles)||0)*1609.344;
    if(!points.length || length<=0)return null;
    const total=distances().at(-1);
    // Only calculate a whole day that lies on the current route.
    if(before>=total-1 || before+length>total+20)return null;
    return [pointAt(before),pointAt(Math.min(total,before+length))];
  }
  $("#track").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const id = ++ticket;
    matches.replaceChildren();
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
      pendingDays.clear();
      rememberRoute(null);
      useRoute=true;
      needsLookup=!points.every(p=>Number.isFinite(p.ele));
      save();
    } catch {
      if (id === ticket) fail();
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
  const loadRoute=(r)=>api("details/" + r.type + "/" + r.id).then(data => {
            const paths = [];
            function collect(node) {
              if (node.geometry?.type === "LineString") {
                const coords = node.geometry.coordinates;
                if (paths.length && coords.length) {
                  if(paths.length===1 && coords.length>1){
                    const first=paths[0];
                    const gap=p=>Math.min(...[coords[0],coords.at(-1)].map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));
                    if(gap(first[0])<gap(first.at(-1)))first.reverse();
                  }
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
                if(coords.length>1)paths.push(coords);
              } else (node.main || node.ways || []).forEach(collect);
            }
            collect(data.route);
            return paths.map((path,segment)=>path.map(([x,y])=>({
              ...L.Projection.SphericalMercator.unproject(L.point(x,y)),segment
            })));
        });
  $("#trail-search").onsubmit = async (e) => {
    e.preventDefault();
    const id = ++ticket;
    $("#route-tools").hidden=!points.length;
    matches.replaceChildren();
    status.textContent = "Searching…";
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
        const preview = document.createElement("div");
        preview.className = "route-preview";
        preview.textContent = "Loading preview…";
        button.prepend(preview);
        let request;
        const load = () => request ||= loadRoute(r);
        const observer = new IntersectionObserver(entries=>{
          if (!entries.some(entry=>entry.isIntersecting)) return;
          observer.disconnect();
          load().then(rows=>{
            if (!preview.isConnected) return;
            preview.textContent="";
            const mini = L.map(preview,{interactive:false,zoomControl:false,attributionControl:false,
              dragging:false,scrollWheelZoom:false,doubleClickZoom:false,keyboard:false,touchZoom:false,boxZoom:false});
            const line = L.polyline(rows,{color:"#853916",weight:3,interactive:false}).addTo(mini);
            mini.fitBounds(line.getBounds(),{padding:[6,6],maxZoom:15});
            L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(mini);
          }).catch(()=>{preview.textContent="Preview unavailable";request=null;});
        });
        observer.observe(preview);
        button.onclick = async () => {
          const current = ++ticket;
          status.textContent = "Loading route…";
          try {
            const rows = await load();
            if (current!==ticket) return;
            const name=r.name+" · Waymarked Trails / OpenStreetMap";
            rememberRoute({type:r.type,id:r.id,name:r.name});
            status.textContent="Looking up elevation…";

            try { await elevations(rows,current,name); }
            catch {
              if(current!==ticket)return;
              show(rows,name);
              elevationLoading=false;
              pendingDays.clear();
              drawProfile("Elevation unavailable. Enter gain manually.");
              status.textContent=name+" · Elevation lookup failed. Enter gain manually for each day.";
            }
          } catch {
            if (current===ticket) fail();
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
  $("#load-elevation").onclick=()=>{ensureElevation();};

  host.addEventListener("click",event=>{
    if(event.target.closest("#trail-map"))ensureElevation();
  });

  // Editing a day's distance recalculates that day's elevation when it belongs to this route.
  document.getElementById("days").addEventListener("change",event=>{
    const match=/^day-(\d+)-miles$/.exec(event.target.id);
    if(!match)return;
    const index=+match[1],saved=plan.days[index];
    if(!saved || saved.elevationManual || !useRoute)return;
    if(!routeDays.has(saved) && !saved.elevationRoute)return;
    const segment=segmentForDay(index);
    pendingDays.delete(saved);
    if(!segment){
      routeDays.delete(saved);
      saved.elevation=null;
    }else{
      ensureElevation();
      assignLeg(saved,...segment);
    }
    save();
  });
  document.getElementById("days").addEventListener("input",event=>{
    const match=/^day-(\d+)-elevation$/.exec(event.target.id);
    if(!match)return;
    const saved=plan.days[+match[1]];
    // Clearing a manual gain returns the day to the route after the field loses focus.
    if(saved && event.target.value.trim()==="" && elevationLoading && routeDays.has(saved)){
      queueMicrotask(()=>{
        if(elevationLoading && !saved.elevationManual && routeDays.has(saved))
          pendingDays.set(saved,routeDays.get(saved));
      });
    }
  });

  if (window.wonderland && window.L) {
    show(window.wonderland.map((row,segment)=>row.map(([lat,lng])=>({lat,lng,segment}))),
      "Wonderland Trail example · Waymarked Trails / OpenStreetMap");
    needsLookup=true;
    drawProfile("Elevation loads when you split or apply this trail to a day.");
  }

  let remembered=null;
  try{remembered=JSON.parse(localStorage.getItem(ROUTE_KEY)||"null");}catch{}
  if(remembered && ["relation","way"].includes(remembered.type) && Number.isSafeInteger(remembered.id) && window.L){
    const current=++ticket;
    const before=routeVersion;
    status.textContent="Loading saved route…";
    // Don't let the example route overwrite days before the saved route returns.
    (async()=>{
      try{
        const rows=await loadRoute(remembered);
        if(current!==ticket || before!==routeVersion)return;
        const name=String(remembered.name||"Saved trail")+" · Waymarked Trails / OpenStreetMap";
        $("#trail-search input").value=String(remembered.name||"");
        show(rows,name);
        useRoute=true;
        needsLookup=true;
        drawProfile("Elevation loads when you split or apply this trail to a day.");
      }catch{
        if(current===ticket && before===routeVersion){
          status.textContent="Saved route unavailable. Search for the trail again or load a GPX file.";
        }
      }
    })();
  }

  return {
    isLoading:saved=>elevationLoading && pendingDays.has(saved),
    gainFor(saved){
      if(elevationLoading || !routeDays.has(saved))return null;
      const [from,to]=routeDays.get(saved);
      const a=points.indexOf(from),b=points.indexOf(to);
      return a<0||b<0?null:legStats(a,b).elevation;
    },
    addDay(saved){
      if(!useRoute || !points.length)return;
      const index=plan.days.indexOf(saved);
      const segment=segmentForDay(index);
      if(!segment)return;
      ensureElevation();
      assignLeg(saved,...segment);
    }
  };
};
