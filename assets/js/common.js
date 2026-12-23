/* Shared constants, API and helpers for all three screens. */
(function () {
  const C = window.WSC_CONFIG;

  const FIELDS = [
    { key: "real_problem", label: "The real problem", prompt: "What is really going on here?", hint: "One or two sentences" },
    { key: "hidden_value", label: "Hidden value", prompt: "Which two opportunities is no one seeing yet?", hint: "Two short ideas", two: true },
    { key: "resources", label: "Resources to activate", prompt: "Who or what would you bring in?", hint: "Pick three", chips: true },
    { key: "bold_move", label: "Our bold move", prompt: "What creative move would change the game?", hint: "One idea" },
    { key: "value_prop", label: "Our value proposition", prompt: "What would you say to convince the customer?", hint: "One persuasive statement" },
    { key: "outcome", label: "Our winning outcome", prompt: "What result would prove it worked?", hint: "Make it measurable" },
    { key: "first_action", label: "Our first action", prompt: "What will you do in the next 48 hours?", hint: "One concrete step" }
  ];

  const SCALES = [
    { key: "marketing", label: "Involving the Marketing or Engagement team", short: "Marketing & engagement" },
    { key: "decision_maker", label: "Reaching the top decision-maker early", short: "Top decision-maker" },
    { key: "data", label: "Building the case on the customer's own data", short: "Customer's own data" },
    { key: "discount", label: "Offering a discount or price concession", short: "Discount" },
    { key: "urgency", label: "Creating urgency to act now", short: "Urgency" },
    { key: "adoption", label: "Committing to a training and adoption plan", short: "Training & adoption" },
    { key: "confidence", label: "Your confidence that this strategy would win", short: "Confidence to win", own: true }
  ];

  const RESOURCES = [
    "Marketing", "Training & engagement", "Sales leadership", "Sales operations & pricing",
    "Usage & data reports", "Editorial", "Product team", "Customer success",
    "Consortium", "Library director", "Research leadership", "Faculty & researchers"
  ];

  const PHASES = [
    { key: "welcome", es: "Bienvenida y registro", en: "Welcome & check-in" },
    { key: "talk", es: "Presentación", en: "Presentation" },
    { key: "instructions", es: "Taller: instrucciones", en: "Workshop: how it works" },
    { key: "scan", es: "Elegir caso y escanear", en: "Choose & scan" },
    { key: "work", es: "Trabajo en mesas", en: "Table work" },
    { key: "results", es: "Resultados", en: "Results" },
    { key: "vote", es: "Votación", en: "Vote" },
    { key: "reveal", es: "Lo que pasó", en: "What happened" },
    { key: "close", es: "Cierre", en: "Close" }
  ];

  const REACTIONS = [ { key: "like", emoji: "\u{1F44D}", label: "Like" }, { key: "love", emoji: "\u2764\uFE0F", label: "Love" }, { key: "wow", emoji: "\u{1F62E}", label: "Wow" } ];

  const REACT_PHASES = ["talk", "results", "reveal"];

  /* ---------- session plan: minutes per phase (the live values are kept in the database) ---------- */
  const AGENDA = { welcome: 5, talk: 25, instructions: 2, scan: 4, work: 12, results: 4, vote: 2, reveal: 5, close: 1 };
  // agenda: [{phase, minutes}], start/now in ms. drift > 0 = behind, < 0 = ahead, 0 = inside the planned window
  function agendaStatus(agenda, start, phase, now, entered) {
    const i = agenda.findIndex((a) => a.phase === phase), ms = (a) => Number(a.minutes) * 60000;
    const from = agenda.slice(0, i).reduce((s, a) => s + ms(a), 0), to = from + ms(agenda[i]);
    const total = agenda.reduce((s, a) => s + ms(a), 0), el = now - start;
    const drift = el > to ? el - to : el < from ? el - from : 0;
    return { from, to, total, elapsed: el, left: Math.min(to - el, entered ? ms(agenda[i]) - (now - entered) : Infinity), drift, end: start + total + Math.max(0, drift) };
  }
  // most voted table per case and overall (ties are kept)
  function winners(snap) {
    const rows = (snap.votes || []).filter((v) => v.n > 0).map((v) => {
      const tb = snap.tables.find((x) => x.t === v.t) || {};
      return { t: v.t, n: v.n, c: caseById(snap, tb.chosen || v.case), move: tb.r?.bold_move || "", leader: tb.leader };
    }).sort((a, b) => b.n - a.n || a.t - b.t);
    const best = (list) => list.filter((r) => r.n === list[0].n);
    const byCase = [...new Set(rows.map((r) => r.c?.id))].map((id) => best(rows.filter((r) => r.c?.id === id)));
    return { top: rows.length ? best(rows) : [], byCase };
  }

  /* ---------- small DOM helpers ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function toast(msg, ms = 2600) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("on");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), ms);
  }
  const params = new URLSearchParams(location.search);
  const isDemo = params.get("demo") === "1";

  /* ---------- Supabase ---------- */
  let sb = null;
  function client() {
    if (!sb) sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    return sb;
  }
  async function rpc(fn, args = {}) {
    const { data, error } = await client().rpc(fn, args);
    if (error) throw error;
    return data;
  }

  /* ---------- demo bus (same browser: iframes / windows) ---------- */
  const DemoBus = {
    ch: ("BroadcastChannel" in window) ? new BroadcastChannel("wsc-demo") : null,
    post(msg) { try { this.ch && this.ch.postMessage(msg); } catch (e) {} if (msg.type === "snap") { try { localStorage.setItem("wsc-demo-snap", JSON.stringify(msg.snap)); } catch (e) {} } },
    listen(cb) {
      if (this.ch) this.ch.onmessage = (e) => cb(e.data);
      try { const s = localStorage.getItem("wsc-demo-snap"); if (s) cb({ type: "snap", snap: JSON.parse(s) }); } catch (e) {}
    }
  };

  /* ---------- aggregates ---------- */
  function caseById(snap, id) { return (snap.cases || []).find((c) => c.id === id); }
  function activeCases(snap) {
    const used = new Set((snap.tables || []).map((t) => t.chosen).filter(Boolean));
    return (snap.cases || []).filter((c) => used.has(c.id));
  }
  function aggregates(snap, caseId) {
    const tables = (snap.tables || []).filter((t) => t.chosen === caseId);
    const ratings = (snap.ratings || []).filter((r) => r.case === caseId);
    const scales = SCALES.map((s) => {
      const vals = ratings.map((r) => Number(r.s?.[s.key])).filter((v) => v >= 1 && v <= 10);
      const dist = Array(10).fill(0); vals.forEach((v) => dist[v - 1]++);
      return { ...s, n: vals.length, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, dist };
    });
    const res = {};
    tables.forEach((t) => (t.r?.resources || []).forEach((x) => { res[x] = (res[x] || 0) + 1; }));
    tables.forEach((t) => { const o = (t.r?.resources_other || "").trim(); if (o) res[o] = (res[o] || 0) + 1; });
    const resources = Object.entries(res).sort((a, b) => b[1] - a[1]);
    const votes = (snap.votes || []).filter((v) => v.case === caseId);
    return { tables, ratings, scales, resources, votes, members: tables.reduce((a, t) => a + (t.members || 0), 0) };
  }
  function filledCount(r) {
    if (!r) return 0;
    let n = 0;
    if ((r.real_problem || "").trim()) n++;
    if ((r.hidden_value_1 || "").trim() || (r.hidden_value_2 || "").trim()) n++;
    if ((r.resources || []).length || (r.resources_other || "").trim()) n++;
    ["bold_move", "value_prop", "outcome", "first_action"].forEach((k) => { if ((r[k] || "").trim()) n++; });
    return n;
  }
  function fieldText(r, key) {
    if (!r) return "";
    if (key === "hidden_value") return [r.hidden_value_1, r.hidden_value_2].filter((x) => (x || "").trim()).join(" / ");
    if (key === "resources") return [...(r.resources || []), r.resources_other].filter((x) => (x || "").trim()).join(", ");
    return r[key] || "";
  }

  /* ---------- fallback coding (no AI key) ---------- */
  const STOP = new Set("a an the and or of to in on for with by at from is are be we our their they them it its this that as into than then so not no yes will would can could should more most very also all any each your you i use using make get have has had".split(" "));
  function fallbackCode(snap) {
    const out = { generated_by: "keywords", cases: {} };
    activeCases(snap).forEach((c) => {
      const ag = aggregates(snap, c.id);
      const fields = {};
      FIELDS.forEach((f) => {
        const texts = ag.tables.map((t) => fieldText(t.r, f.key)).filter((x) => x.trim());
        const freq = {};
        texts.forEach((tx) => {
          const seen = new Set();
          tx.toLowerCase().replace(/[^a-záéíóúñü0-9\s&-]/gi, " ").split(/\s+/).forEach((w) => {
            if (w.length < 4 || STOP.has(w) || seen.has(w)) return; seen.add(w); freq[w] = (freq[w] || 0) + 1;
          });
        });
        const themes = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, count]) => ({ label, count }));
        fields[f.key] = { summary: texts.length ? texts.slice(0, 3).join(" | ") : "No answers yet.", themes };
      });
      out.cases[c.id] = { headline: `${ag.tables.length} tables worked on this case.`, fields };
    });
    return out;
  }

  /* ---------- misc ---------- */
  function fmtClock(ms) {
    if (ms <= 0) return "00:00";
    const s = Math.ceil(ms / 1000); const m = Math.floor(s / 60);
    return String(m).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
  function qrSvg(text, { dark = "#001A69", light = "#FFFFFF", margin = 2 } = {}) {
    const q = qrcode(0, "M"); q.addData(text); q.make();
    const n = q.getModuleCount(); const size = n + margin * 2; let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + margin},${r + margin}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
  }
  const slideSrc = (n, thumb) => `assets/slides/${thumb ? "t" : "s"}${String(n).padStart(2, "0")}.jpg`;
  function preloadSlides() { for (let i = 1; i <= C.SLIDES; i++) { const im = new Image(); im.src = slideSrc(i); } }
  function brandOf(c) { return c && c.brand === "AM" ? "am" : "sage"; }

  window.WSC = { C, REACTIONS, REACT_PHASES, AGENDA, agendaStatus, winners, FIELDS, SCALES, RESOURCES, PHASES, $, $$, esc, toast, params, isDemo, client, rpc, DemoBus,
    caseById, activeCases, aggregates, filledCount, fieldText, fallbackCode, fmtClock, qrSvg, brandOf, slideSrc, preloadSlides };
})();
