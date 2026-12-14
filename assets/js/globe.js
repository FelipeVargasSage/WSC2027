/* Live globe: glowing dots for each participant, subtle great-circle links,
   zooms to each new arrival and then rotates through everyone already here. */
(function () {
  const TAU = Math.PI * 2;
  function Globe(canvas, opts = {}) {
    const ctx = canvas.getContext("2d");
    const o = Object.assign({ onFocus: () => {}, zoom: 2.4, hold: 4200, holdNew: 5200, travel: 2300 }, opts);
    let W = 0, H = 0, R = 0, dpr = 1;
    let world = null, countries = null, byName = new Map(), borders = null;
    let people = [], known = new Set(), queue = [], rr = 0;
    let rot = [70, -10], k = 1, from = null, to = null, t0 = 0, holdUntil = 0, focus = null, idle = true;
    const proj = d3.geoOrthographic().clipAngle(90).precision(0.6);
    const path = d3.geoPath(proj, ctx);
    const grat = d3.geoGraticule10();

    function resize() {
      const r = canvas.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height; canvas.width = W * dpr; canvas.height = H * dpr;
      R = Math.min(W, H) * 0.46;
    }
    new ResizeObserver(resize).observe(canvas); resize();

    fetch(o.worldUrl || "assets/data/countries-50m.json").then((r) => r.json()).then((w) => {
      world = w; countries = topojson.feature(w, w.objects.countries).features;
      borders = topojson.mesh(w, w.objects.countries, (a, b) => a !== b);
      const ids = new Map((window.COUNTRIES || []).map((c) => [c[3], c[0]]));
      countries.forEach((f) => { byName.set((ids.get(f.id) || f.properties.name).toLowerCase(), f); byName.set(f.properties.name.toLowerCase(), f); });
    });

    function key(p) { return p.n + "|" + p.city + "|" + p.t; }
    function setPeople(list) {
      const valid = list.filter((p) => isFinite(p.lat) && isFinite(p.lng));
      const fresh = valid.filter((p) => !known.has(key(p)));
      const firstLoad = known.size === 0 && valid.length > 3;
      fresh.forEach((p) => known.add(key(p)));
      people = valid;
      if (firstLoad) return; // do not replay the whole list when a screen reloads
      fresh.forEach((p) => { p._born = performance.now(); queue.push(p); });
    }
    let travel = o.travel;
    function startTravel(p, isNew) {
      const rush = queue.length > 1; // many arrivals at once: move faster
      travel = rush ? 1300 : o.travel;
      focus = p; from = { rot: rot.slice(), k }; to = { rot: [-p.lng, -p.lat * 0.85], k: o.zoom };
      t0 = performance.now(); holdUntil = t0 + travel + (rush ? 1500 : (isNew ? o.holdNew : o.hold)); idle = false;
      o.onFocus(p, isNew);
    }
    function next(now) {
      if (now < holdUntil) return;
      if (queue.length > 5) queue = queue.slice(-5);
      if (queue.length) { startTravel(queue.shift(), true); return; }
      if (people.length) { rr = (rr + 1) % people.length; startTravel(people[rr], false); return; }
      idle = true; focus = null; o.onFocus(null, false);
    }
    const ease = d3.easeCubicInOut;
    function step(now) {
      if (from && to) {
        const raw = Math.min(1, (now - t0) / travel), e = ease(raw);
        const ip = d3.geoInterpolate([-from.rot[0], -from.rot[1]], [-to.rot[0], -to.rot[1]]);
        const c = ip(e); rot = [-c[0], -c[1]];
        const dist = d3.geoDistance([-from.rot[0], -from.rot[1]], [-to.rot[0], -to.rot[1]]);
        const dip = Math.min(1, dist / 1.2) * (Math.max(from.k, to.k) - 1) * 0.9;
        k = from.k + (to.k - from.k) * e - Math.sin(Math.PI * e) * dip;
        k = Math.max(0.7, k);
        if (raw >= 1) { from = null; }
      } else if (idle) { rot[0] += 0.06; k += (1 - k) * 0.02; }
      next(now);
    }

    function draw(now) {
      step(now);
      const cx = W / 2, cy = H / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      proj.translate([cx, cy]).scale(R * k).rotate([rot[0], rot[1], 0]);
      // atmosphere
      const glow = ctx.createRadialGradient(cx, cy, R * k * 0.9, cx, cy, R * k * 1.12);
      glow.addColorStop(0, "rgba(52,138,247,0.22)"); glow.addColorStop(1, "rgba(52,138,247,0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * k * 1.12, 0, TAU); ctx.fill();
      // sphere
      const sea = ctx.createRadialGradient(cx - R * k * 0.3, cy - R * k * 0.35, R * k * 0.1, cx, cy, R * k);
      sea.addColorStop(0, "#0A2A8C"); sea.addColorStop(1, "#00134A");
      ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = sea; ctx.fill();
      ctx.beginPath(); path(grat); ctx.strokeStyle = "rgba(217,238,255,0.06)"; ctx.lineWidth = 1; ctx.stroke();
      if (countries) {
        ctx.beginPath(); countries.forEach((f) => path(f)); ctx.fillStyle = "#123A9E"; ctx.fill();
        if (focus) {
          const f = byName.get(String(focus.country || "").toLowerCase());
          if (f) { ctx.beginPath(); path(f); ctx.fillStyle = "rgba(52,138,247,0.55)"; ctx.fill(); }
        }
        ctx.beginPath(); path(borders); ctx.strokeStyle = "rgba(217,238,255,0.22)"; ctx.lineWidth = 0.6; ctx.stroke();
      }
      // links between consecutive arrivals
      const n = people.length, startI = Math.max(1, n - 80);
      ctx.lineWidth = 1.1;
      for (let i = startI; i < n; i++) {
        const a = people[i - 1], b = people[i];
        if (a.lat === b.lat && a.lng === b.lng) continue;
        ctx.beginPath(); path({ type: "LineString", coordinates: [[a.lng, a.lat], [b.lng, b.lat]] });
        ctx.strokeStyle = i === n - 1 ? "rgba(8,201,196,0.65)" : "rgba(52,138,247,0.28)"; ctx.stroke();
      }
      // dots
      const center = [-rot[0], -rot[1]];
      for (const p of people) {
        if (d3.geoDistance(center, [p.lng, p.lat]) > Math.PI / 2 - 0.02) continue;
        const [x, y] = proj([p.lng, p.lat]);
        const born = p._born ? Math.max(0, (now - p._born) / 1000) : 9;
        const isF = focus === p;
        const base = isF ? 7 : 4.2;
        const pulse = isF ? 1 + 0.35 * Math.sin(now / 260) : 1;
        const r = Math.max(0.5, base * pulse * (born < 0.6 ? born / 0.6 : 1));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2);
        g.addColorStop(0, "rgba(8,201,196,0.95)"); g.addColorStop(0.25, "rgba(8,201,196,0.45)"); g.addColorStop(1, "rgba(8,201,196,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4.2, 0, TAU); ctx.fill();
        ctx.fillStyle = "#E9FFFE"; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill();
        if (born < 2.5) { // arrival ring
          ctx.strokeStyle = `rgba(8,201,196,${1 - born / 2.5})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, 6 + born * 26, 0, TAU); ctx.stroke();
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
    return { setPeople, get focus() { return focus; }, project: (p) => proj([p.lng, p.lat]) };
  }
  window.Globe = Globe;
})();
