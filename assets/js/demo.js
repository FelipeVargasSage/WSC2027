/* Demo engine: a fixed, repeatable simulation that runs inside the moderator page
   (mod.html?demo=1) and broadcasts snapshots to screen.html?demo=1 and index.html?demo=1.
   Nothing here touches the database. */
(function () {
  const { FIELDS, SCALES, DemoBus } = WSC;

  const CASES = [
    { id: "S1", brand: "Sage", sort: 1, pending: false, title: "The Trial That Went Quiet", org: "Instituto Tecnológico del Norte", location: "Monterrey, Mexico",
      resource: "Sage Research Methods", value: "US$35,000 new sale",
      problem: "SAMPLE CASE FOR THE DEMO. A 60-day trial ended with very little use. The library says it can only buy what researchers clearly ask for.",
      question: "How would you turn a quiet trial into a sale?",
      detail: [{ h: "Sample case", p: "This is a fictitious case for the demo. The real workshop cases appear only during the live session." },
        { h: "The situation", p: "The trial was announced by email only. Graduate programs are growing and methods courses are being redesigned." }] },
    { id: "S2", brand: "Sage", sort: 2, pending: false, title: "Three Campuses, One Budget", org: "Universidad del Sur Andino", location: "Santiago, Chile",
      resource: "Sage Journals", value: "US$150,000 multi-campus deal",
      problem: "SAMPLE CASE FOR THE DEMO. Three campuses want one shared deal, but the combined quote is 25% above their single budget.",
      question: "How would you close a deal everyone wants but nobody can pay for alone?",
      detail: [{ h: "Sample case", p: "This is a fictitious case for the demo. The real workshop cases appear only during the live session." },
        { h: "The situation", p: "Each campus used to buy separately. A new central library office now negotiates for all three." }] },
    { id: "A1", brand: "AM", sort: 3, pending: false, title: "The Archive Nobody Opens", org: "Universidad de la Costa Andina", location: "Lima, Peru",
      resource: "Adam Matthew primary source collections", value: "US$45,000 a year renewal",
      problem: "SAMPLE CASE FOR THE DEMO. History faculty asked for the collections three years ago; usage fell sharply after the professor who championed them retired. Finance wants to cut.",
      question: "How would you save, and grow, this renewal?",
      detail: [{ h: "Sample case", p: "This is placeholder content for the demo. The real Adam Matthew cases will replace it." }] },
    { id: "A2", brand: "AM", sort: 4, pending: false, title: "A New Dean, New Priorities", org: "Northgate Polytechnic", location: "Manchester, United Kingdom",
      resource: "Adam Matthew digital archives", value: "GBP 60,000 expansion opportunity",
      problem: "SAMPLE CASE FOR THE DEMO. A new Dean wants to fund only AI and data science tools; humanities collections look like the past.",
      question: "How would you reposition the archives for the Dean's agenda?",
      detail: [{ h: "Sample case", p: "This is placeholder content for the demo. The real Adam Matthew cases will replace it." }] }
  ];

  const REVEAL = [
    { case: "S1", points: ["Sample reveal: the account manager relaunched the trial with two methods workshops for graduate students.", "Usage from the trial was shown by program, so the library could see who would use it.", "The proposal was timed with the redesign of the methods courses."], result: "Sample result: sale closed at US$35,000.", advice: "Sample advice: a trial is a campaign, not a password.", owner: "Sample case" },
    { case: "S2", points: ["Sample reveal: the deal was split into a shared core plus campus add-ons.", "The central office got one invoice and a usage report per campus.", "A three-year term made the annual price fit the budget."], result: "Sample result: three-year deal signed for the three campuses.", advice: "Sample advice: change the shape of the deal before you change the price.", owner: "Sample case" },
    { case: "A1", points: ["Sample reveal: the account manager found a new faculty champion in the digital humanities group.", "A semester assignment built on the collections tripled usage in one term.", "The renewal was tied to a teaching-impact report for the Dean."], result: "Sample result: renewal saved and one collection added.", advice: "Sample advice: usage follows people, so replace the champion before you defend the price.", owner: "Sample case" },
    { case: "A2", points: ["Sample reveal: the archives were reframed as datasets for text and data mining.", "A joint workshop with the data science school showed AI projects built on primary sources.", "The Dean became the sponsor of an expanded package."], result: "Sample result: GBP 60,000 expansion signed.", advice: "Sample advice: sell to the new agenda, not against it.", owner: "Sample case" }
  ];

  const TABLES = [[1, "S1", "A2", "S1"], [2, "S2", "A1", "A1"], [3, "S1", "A1", "S1"], [4, "S2", "A2", "S2"], [5, "S2", "A1", "S2"], [6, "S1", "A2", "A2"],
    [7, "S2", "A2", "S2"], [8, "S1", "A1", "A1"], [9, "S1", "A2", "S1"], [10, "S2", "A1", "A1"], [11, "S2", "A2", "A2"], [12, "S1", "A1", "S1"]];

  const P = [["Daniel","Thousand Oaks","United States",34.17,-118.84],["Priya","New Delhi","India",28.61,77.21],["Laura","Bogotá","Colombia",4.71,-74.07],["Tom","London","United Kingdom",51.51,-0.13],
    ["Mei","Singapore","Singapore",1.35,103.82],["Carlos","Mexico City","Mexico",19.43,-99.13],["Aylin","Istanbul","Türkiye",41.01,28.98],["Sarah","Washington","United States",38.9,-77.04],
    ["Kenji","Tokyo","Japan",35.68,139.69],["Ana","São Paulo","Brazil",-23.55,-46.63],["Omar","Dubai","United Arab Emirates",25.2,55.27],["Emma","Melbourne","Australia",-37.81,144.96],
    ["Lukas","Berlin","Germany",52.52,13.4],["Sofía","Buenos Aires","Argentina",-34.6,-58.38],["Grace","Nairobi","Kenya",-1.29,36.82],["Wei","Beijing","China",39.9,116.4],
    ["Javier","Monterrey","Mexico",25.69,-100.32],["Claire","Paris","France",48.86,2.35],["Ahmed","Cairo","Egypt",30.04,31.24],["Hannah","Boston","United States",42.36,-71.06],
    ["Valentina","Santiago","Chile",-33.45,-70.67],["Raj","Bengaluru","India",12.97,77.59],["Lucy","Oxford","United Kingdom",51.75,-1.26],["Min-jun","Seoul","South Korea",37.57,126.98],
    ["Diego","Lima","Peru",-12.05,-77.04],["Fatima","Lagos","Nigeria",6.52,3.38],["Nina","Amsterdam","Netherlands",52.37,4.9],["Andrés","Medellín","Colombia",6.24,-75.58],
    ["Olivia","Toronto","Canada",43.65,-79.38],["Mehmet","Ankara","Türkiye",39.93,32.86],["Isabel","Madrid","Spain",40.42,-3.7],["James","New York","United States",40.71,-74.01],
    ["Thandi","Johannesburg","South Africa",-26.2,28.05],["Marco","Milan","Italy",45.46,9.19],["Aisha","Riyadh","Saudi Arabia",24.71,46.68],["Felipe","Guadalajara","Mexico",20.67,-103.35],
    ["Anna","Stockholm","Sweden",59.33,18.07],["Rafael","San José","Costa Rica",9.93,-84.08],["Nur","Kuala Lumpur","Malaysia",3.14,101.69],["Ben","Chicago","United States",41.88,-87.63],
    ["Camila","Quito","Ecuador",-0.18,-78.47],["Piotr","Warsaw","Poland",52.23,21.01],["Maria","Manila","Philippines",14.6,120.98],["Ali","Lahore","Pakistan",31.55,74.34],
    ["Chloe","Sydney","Australia",-33.87,151.21],["Mateo","Montevideo","Uruguay",-34.9,-56.16],["Eva","Dublin","Ireland",53.35,-6.26],["Sanjay","Mumbai","India",19.08,72.88],
    ["Lina","Jakarta","Indonesia",-6.21,106.85],["Pablo","Panama City","Panama",8.98,-79.52],["Zeynep","Izmir","Türkiye",38.42,27.14],["Michael","Los Angeles","United States",34.05,-118.24],
    ["Rosa","Guatemala City","Guatemala",14.63,-90.51],["Jonas","Copenhagen","Denmark",55.68,12.57],["Yuki","Osaka","Japan",34.69,135.5],["Lucas","Rio de Janeiro","Brazil",-22.91,-43.17],
    ["Hana","Doha","Qatar",25.29,51.53],["David","Manchester","United Kingdom",53.48,-2.24],["Elena","Bucharest","Romania",44.43,26.1],["Kofi","Accra","Ghana",5.6,-0.19],
    ["Paula","Cali","Colombia",3.45,-76.53],["Arjun","Chennai","India",13.08,80.27],["Julia","Vienna","Austria",48.21,16.37],["Tariq","Amman","Jordan",31.95,35.93],
    ["Natalia","San Juan","Puerto Rico",18.47,-66.11],["Owen","Cardiff","United Kingdom",51.48,-3.18],["Sara","Lisbon","Portugal",38.72,-9.14],["Hugo","Brussels","Belgium",50.85,4.35],
    ["Leila","Casablanca","Morocco",33.57,-7.59],["Nathan","Auckland","New Zealand",-36.85,174.76],["Inés","Asunción","Paraguay",-25.26,-57.58],["Ravi","Colombo","Sri Lanka",6.93,79.86]];
  const PERSONA = 2; // Laura, leader of table 3

  // Demo answers: variant i of each field, picked by table position
  const A = {
    S1: { real_problem: ["Nobody knew the trial was running, so low use says nothing about demand.", "The library wants proof of demand that the trial never created.", "The trial was not linked to any course or program.", "Researchers were never asked what they needed."],
      hidden_value_1: ["Methods course redesign", "Growing graduate programs", "Thesis supervisors", "Research office goals"],
      hidden_value_2: ["Faculty training days", "Accreditation reviews", "Student research skills", "New PhD program"],
      resources: [["Training & engagement", "Marketing", "Faculty & researchers"], ["Training & engagement", "Usage & data reports", "Library director"], ["Marketing", "Faculty & researchers", "Research leadership"], ["Training & engagement", "Marketing", "Research leadership"]],
      bold_move: ["Relaunch the trial with two live workshops for graduate students.", "Run a 'methods clinic' week with thesis supervisors.", "Embed the resource in one redesigned methods course.", "Ask the research office to sponsor a second trial."],
      value_prop: ["Your new methods courses deserve the reference researchers already cite.", "We'll help you prove demand before you buy.", "Better methods, better theses, faster.", "One resource for every graduate program."],
      outcome: ["300 sessions in a second trial.", "Two courses using it next term.", "Sale closed before the fiscal year ends.", "Research office co-funds the purchase."],
      first_action: ["Ask for the list of methods courses.", "Book two workshops with the library.", "Email thesis supervisors with a short guide.", "Request a meeting with the research office."] },
    S2: { real_problem: ["They are comparing one shared deal with three old budgets.", "The central office has the mandate but not the money.", "Each campus values a different part of the package.", "The price is presented as one number with no structure."],
      hidden_value_1: ["One invoice saves admin time", "Shared access across campuses", "Multi-year stability", "Central office wants a quick win"],
      hidden_value_2: ["Usage reports per campus", "Research collaboration between campuses", "Budget split by usage", "Better price per campus"],
      resources: [["Sales operations & pricing", "Usage & data reports", "Library director"], ["Sales operations & pricing", "Sales leadership", "Consortium"], ["Usage & data reports", "Library director", "Customer success"], ["Sales operations & pricing", "Marketing", "Library director"]],
      bold_move: ["Offer a shared core plus optional campus add-ons.", "Propose a three-year deal that smooths the annual price.", "Split the cost by each campus's usage.", "Bring all three librarians to one workshop to build the deal together."],
      value_prop: ["One deal, one invoice, more access for every campus.", "Pay for what each campus uses, together.", "A stable price for three years.", "Build the shared library you were created for."],
      outcome: ["Three-campus deal signed.", "Annual cost within budget.", "Usage up on every campus.", "Renewal secured for three years."],
      first_action: ["Ask for each campus's usage and budget.", "Model three pricing structures with operations.", "Call the central office director.", "Prepare a one-page comparison."] },
    A1: { real_problem: ["The collections lost their champion, so nobody teaches with them.", "Usage depends on one person, not on the curriculum.", "Finance sees cost, faculty don't see their students using it.", "No one connected the archives to teaching outcomes."],
      hidden_value_1: ["New faculty in digital humanities", "Course assignments built on primary sources", "Library instruction sessions", "Thesis students"],
      hidden_value_2: ["Teaching awards and accreditation", "Cross-department use (law, literature)", "Student research showcase", "Dean's teaching goals"],
      resources: [["Training & engagement", "Faculty & researchers", "Marketing"], ["Training & engagement", "Library director", "Product team"], ["Marketing", "Faculty & researchers", "Customer success"], ["Training & engagement", "Usage & data reports", "Faculty & researchers"]],
      bold_move: ["Find a new champion and co-design one assignment per semester with them.", "Run a student competition using the archives.", "Map the archives to five existing courses and pitch them to the professors.", "Offer a teaching-impact report to the Dean."],
      value_prop: ["These archives make your teaching unique: let's show it with evidence.", "Keep a resource your competitors don't have.", "Primary sources build the critical thinking you promise students.", "We'll help you turn the archives into graded work."],
      outcome: ["Usage back to previous levels in one term.", "Two courses using the collections.", "Renewal kept at full value.", "50 student projects using the archives."],
      first_action: ["List faculty in history and digital humanities.", "Ask for course syllabi.", "Book a meeting with the library's instruction team.", "Pull usage by month to show the drop."] },
    A2: { real_problem: ["The Dean sees the archives as old content, not as data.", "We're selling humanities to an AI agenda.", "No one has shown the archives' value for data science.", "The budget is moving and we're not in the new story."],
      hidden_value_1: ["Text and data mining on archives", "AI training on primary sources", "Interdisciplinary research grants", "Digital humanities lab"],
      hidden_value_2: ["Dean's need for visible quick wins", "Student AI projects", "Partnership with the data science school", "Funding for digital skills"],
      resources: [["Product team", "Marketing", "Research leadership"], ["Product team", "Training & engagement", "Research leadership"], ["Sales leadership", "Product team", "Faculty & researchers"], ["Marketing", "Product team", "Research leadership"]],
      bold_move: ["Pitch the archives as AI-ready datasets with a joint data science workshop.", "Co-host a hackathon on primary sources with the data school.", "Bring a product expert to demo text mining to the Dean.", "Package archives plus training as a 'digital research lab'."],
      value_prop: ["Your AI strategy needs unique data: these archives are exactly that.", "Humanities and AI together win grants.", "Give your data scientists something no one else has.", "Make the archives part of your AI story."],
      outcome: ["Dean sponsors the expansion.", "GBP 60,000 expansion signed.", "One joint AI project in six months.", "Archives included in the new strategy."],
      first_action: ["Research the Dean's published priorities.", "Ask product for text mining examples.", "Find a data science professor to co-host.", "Request a 30-minute meeting with the Dean."] }
  };

  const CODED = { generated_by: "ai", cases: {
    S1: { headline: "Tables saw a trial nobody knew about, not a lack of demand.", fields: {
      real_problem: { summary: "Most tables agreed the trial was invisible, so low use proves nothing about demand.", themes: [{ label: "Invisible trial", count: 3 }, { label: "No link to courses", count: 1 }] },
      hidden_value: { summary: "The methods course redesign and growing graduate programs.", themes: [{ label: "Course redesign", count: 2 }, { label: "Graduate programs", count: 2 }] },
      resources: { summary: "Training and marketing lead, with faculty and research leadership.", themes: [{ label: "Training & engagement", count: 3 }, { label: "Marketing", count: 3 }] },
      bold_move: { summary: "Relaunch the trial as a campaign: workshops, a methods clinic and one course pilot.", themes: [{ label: "Workshops", count: 2 }, { label: "Course pilot", count: 1 }] },
      value_prop: { summary: "Prove demand first, then buy the reference researchers already cite.", themes: [{ label: "Proof of demand", count: 2 }] },
      outcome: { summary: "A measurable second trial and the sale before year end.", themes: [{ label: "Second trial", count: 2 }, { label: "Sale closed", count: 1 }] },
      first_action: { summary: "Get the course list and book workshops with the library.", themes: [{ label: "Book workshops", count: 2 }] } } },
    S2: { headline: "Tables wanted to change the deal's shape, not its price.", fields: {
      real_problem: { summary: "The shared quote is compared with old separate budgets, and it has no structure.", themes: [{ label: "Budget mismatch", count: 2 }, { label: "No structure", count: 1 }] },
      hidden_value: { summary: "One invoice, shared access and multi-year stability.", themes: [{ label: "Admin savings", count: 2 }, { label: "Multi-year", count: 1 }] },
      resources: { summary: "Pricing operations first, with usage data and the library director.", themes: [{ label: "Sales operations & pricing", count: 3 }, { label: "Usage & data reports", count: 2 }] },
      bold_move: { summary: "Shared core plus campus add-ons, or a three-year deal.", themes: [{ label: "Core + add-ons", count: 2 }, { label: "Three-year term", count: 1 }] },
      value_prop: { summary: "One deal, one invoice, more access for every campus.", themes: [{ label: "One deal", count: 2 }] },
      outcome: { summary: "Three-campus deal signed within budget.", themes: [{ label: "Deal signed", count: 2 }] },
      first_action: { summary: "Collect usage and budgets, then model pricing options.", themes: [{ label: "Model pricing", count: 2 }] } } },
    A1: { headline: "Tables want a new champion and course-level use.", fields: {
      real_problem: { summary: "Usage depended on one professor; the archives aren't embedded in teaching.", themes: [{ label: "Lost champion", count: 2 }, { label: "Not in the curriculum", count: 1 }] },
      hidden_value: { summary: "New digital humanities faculty, course assignments and teaching outcomes.", themes: [{ label: "New champions", count: 2 }, { label: "Teaching impact", count: 1 }] },
      resources: { summary: "Training and faculty first, marketing to support.", themes: [{ label: "Training & engagement", count: 2 }, { label: "Faculty & researchers", count: 2 }] },
      bold_move: { summary: "Co-design semester assignments with a new champion and a student competition.", themes: [{ label: "Assignments", count: 2 }, { label: "Competition", count: 1 }] },
      value_prop: { summary: "Unique primary sources that build critical thinking, proven with teaching evidence.", themes: [{ label: "Unique content", count: 2 }] },
      outcome: { summary: "Usage recovered in one term and the renewal kept.", themes: [{ label: "Usage recovered", count: 2 }] },
      first_action: { summary: "Identify faculty and syllabi to target.", themes: [{ label: "Find faculty", count: 2 }] } } },
    A2: { headline: "Tables reframed the archives as AI-ready data.", fields: {
      real_problem: { summary: "The Dean sees the archives as old content, not as data for the AI agenda.", themes: [{ label: "Wrong framing", count: 2 }] },
      hidden_value: { summary: "Text and data mining, interdisciplinary grants and student AI projects.", themes: [{ label: "Text mining", count: 2 }, { label: "Grants", count: 1 }] },
      resources: { summary: "Product experts and research leadership.", themes: [{ label: "Product team", count: 2 }, { label: "Research leadership", count: 2 }] },
      bold_move: { summary: "A joint workshop or hackathon with the data science school using the archives.", themes: [{ label: "Joint workshop", count: 2 }] },
      value_prop: { summary: "Your AI strategy needs unique data: these archives are exactly that.", themes: [{ label: "Unique data", count: 2 }] },
      outcome: { summary: "The Dean sponsors the expansion.", themes: [{ label: "Dean as sponsor", count: 2 }] },
      first_action: { summary: "Research the Dean's priorities and book a short meeting.", themes: [{ label: "Meet the Dean", count: 2 }] } } }
  } };

  const ORDER = ["welcome", "talk", "instructions", "scan", "work", "results", "vote", "reveal", "close"];
  // fixed pseudo-random numbers so every run is identical
  function rnd(i) { const x = Math.sin(i * 9301 + 49297) * 233280; return x - Math.floor(x); }

  // [seconds into the talk, name or null for anonymous, slide, question]
  const QS = [[4, "Priya", 2, "How do you create urgency when the budget cycle is already closed?"],
    [9, null, 3, "What do you do if procurement only talks about price?"],
    [15, "Carlos", 4, "Do you have an example of proving value with usage data?"],
    [22, "Emma", 5, "When is it right to walk away from a deal?"],
    [30, null, 6, "How early should Marketing be involved?"]];

  function Engine() {
    let feed = [], counts = {}, ticks = 0, base = {}, qShow = false, party = false, asked = [], done = new Set();
    let minutes = { ...WSC.AGENDA }, start = null, entered_at = null, actual = {};
    const prior = (k) => ORDER.slice(0, ORDER.indexOf(k)).reduce((s, x) => s + minutes[x] * 60000, 0);
    function clock(run) { actual = {}; start = run ? Date.now() - prior(state.phase) : null; entered_at = run ? Date.now() : null; }
    function agenda(m) { ORDER.forEach((k) => { if (m[k] != null) minutes[k] = Math.max(0, Math.min(240, +m[k])); }); }
    function onPhase(from, to) {
      if (entered_at) actual[from] = (actual[from] || 0) + (Date.now() - entered_at) / 1000;
      if (!start && to !== "welcome") start = Date.now() - prior(to);
      entered_at = start ? Date.now() : null; qShow = false; party = false;
    }
    function liveSnap() {
      const e = elapsed("talk");
      if (WSC.REACT_PHASES.includes(state.phase)) {
        const due = Math.floor(elapsed(state.phase) / 900);
        if (due < (base[state.phase] || 0)) base[state.phase] = 0;
        while ((base[state.phase] || 0) < due) {
          base[state.phase] = (base[state.phase] || 0) + 1; ticks++;
          const kind = ["like", "like", "love", "like", "wow", "love"][Math.floor(rnd(ticks) * 6)];
          feed.push({ id: ticks, kind }); if (feed.length > 12) feed.shift();
          const k = state.phase + "|" + (state.phase === "talk" ? state.slide : 0) + "|" + kind; counts[k] = (counts[k] || 0) + 1;
        }
      }
      QS.forEach((q, i) => { if (e >= q[0] * 1000 && !asked.find((a) => a.id === i + 1)) asked.unshift({ id: i + 1, name: q[1], slide: q[2], body: q[3], at: "" }); });
      return { show: qShow, feed: feed.slice(), questions: asked.map((q) => ({ ...q, answered: done.has(q.id) })),
        reactions: Object.entries(counts).map(([k, n]) => { const [phase, sl, kind] = k.split("|"); return { phase, slide: +sl, kind, n }; }),
        celebrate: party, start: start && new Date(start).toISOString(), entered: entered_at && new Date(entered_at).toISOString(),
        agenda: ORDER.map((k) => ({ phase: k, minutes: minutes[k], actual: Math.round(actual[k] || 0) })) };
    }
    function showQ(v) { qShow = v; }
    function answer(id, v) { if (v) done.add(id); else done.delete(id); }
    const state = { phase: "welcome", scan_open: false, ratings_open: false, timer_end: null, reveal_case: null, results_case: null, coded: null, coded_at: null, max_per_case: 4, slide: 1 };
    let entered = { welcome: performance.now() }, codeAt = null, startedWall = Date.now();
    const idx = (k) => ORDER.indexOf(k);
    function elapsed(k) {
      const ci = idx(state.phase), ki = idx(k);
      if (ci > ki) return Infinity;
      if (ci === ki) return performance.now() - entered[k];
      return -1;
    }
    function set(patch) {
      if (patch.phase && patch.phase !== state.phase) {
        entered[patch.phase] = performance.now(); onPhase(state.phase, patch.phase);
        if (patch.phase === "scan") patch.scan_open = true;
        if (patch.phase === "work") { patch.ratings_open = true; if (!state.timer_end) patch.timer_end = new Date(Date.now() + minutes.work * 60000).toISOString(); }
        if (patch.phase === "vote") patch.ratings_open = false;
        if (["results", "vote", "reveal", "close"].includes(patch.phase)) patch.scan_open = false;
      }
      Object.assign(state, patch);
    }
    function code() { codeAt = performance.now() + 2600; }
    function reset() {
      Object.assign(state, { phase: "welcome", scan_open: false, ratings_open: false, timer_end: null, reveal_case: null, results_case: null, coded: null, coded_at: null, slide: 1 });
      entered = { welcome: performance.now() }; codeAt = null;
      feed = []; counts = {}; ticks = 0; base = {}; clock(false); party = false; qShow = false; asked = []; done = new Set();
    }

    function snapshot() {
      const now = performance.now();
      if (codeAt && now >= codeAt) { state.coded = CODED; state.coded_at = new Date().toISOString(); codeAt = null; }
      // registrations
      // check-ins trickle in during welcome and the talk, faster once the workshop starts
      const pi = idx(state.phase), tw = performance.now() - entered.welcome, ti = elapsed("instructions");
      let nReg = Math.floor(tw / 2600) + 1;
      if (ti >= 0) nReg += Math.floor(ti / 350);
      nReg = Math.min(P.length, pi > idx("instructions") ? P.length : nReg);
      const people = P.slice(0, nReg).map((p, i) => ({ n: p[0], city: p[1], country: p[2], lat: p[3], lng: p[4], t: startedWall / 1000 + i }));
      // tables
      const ts = elapsed("scan"), tk = elapsed("work");
      const tables = TABLES.map(([t, sage, am, choice], i) => {
        const chosen = ts >= 1200 * i + 900 ? choice : null;
        const lead = ts >= 1200 * i + 1700;
        const members = chosen ? Math.min(7, Math.floor(nReg / 12) + (i % 3 === 0 ? 1 : 0)) : 0;
        const leaderIdx = t === 3 ? PERSONA : ((t - 1) * 6) % P.length;
        const r = {};
        let filled = 0;
        if (chosen) {
          const a = A[chosen], v = TABLES.slice(0, i).filter((x) => x[3] === chosen).length % 4;
          FIELDS.forEach((f, k) => {
            if (tk < 0 || tk < k * 4200 + (i % 6) * 650 + 1500) return;
            filled++;
            if (f.key === "hidden_value") { r.hidden_value_1 = a.hidden_value_1[v]; r.hidden_value_2 = a.hidden_value_2[(v + 1) % 4]; }
            else r[f.key] = Array.isArray(a[f.key][v]) ? a[f.key][v].slice() : a[f.key][v];
          });
        }
        const submitted = filled === FIELDS.length && tk >= FIELDS.length * 4200 + (i % 6) * 650 + 3500;
        return { t, sage, am, chosen, leader: chosen && lead ? P[leaderIdx][0] : null, submitted, r, members };
      });
      // ratings: people assigned round robin to tables with a chosen case
      const ratings = [];
      if (tk >= 0 || state.ratings_open) {
        const base = tk === Infinity ? Infinity : (tk < 0 ? 0 : tk);
        let j = 0;
        people.forEach((p, i) => {
          const tb = tables[i % 12]; if (!tb.chosen) return;
          if (base < 3000 + j * 320) { j++; return; } j++;
          const c = tb.chosen, s = {};
          SCALES.forEach((sc, q) => {
            const bias = { S1: { data: 9, discount: 2, decision_maker: 7, marketing: 5, urgency: 7, adoption: 5, confidence: 8 },
                           S2: { data: 7, discount: 4, decision_maker: 9, marketing: 8, urgency: 6, adoption: 9, confidence: 7 },
                           A1: { data: 5, discount: 3, decision_maker: 6, marketing: 8, urgency: 5, adoption: 9, confidence: 7 },
                           A2: { data: 6, discount: 3, decision_maker: 9, marketing: 7, urgency: 7, adoption: 6, confidence: 6 } }[c][sc.key];
            s[sc.key] = Math.max(1, Math.min(10, Math.round(bias + (rnd(i * 7 + q) - 0.5) * 4)));
          });
          ratings.push({ case: c, s });
        });
      }
      // votes
      const tv = elapsed("vote"); const votes = {};
      if (tv >= 0) {
        people.forEach((p, i) => {
          if (tv !== Infinity && tv < 900 + i * 180) return;
          const own = tables[i % 12]; if (!own.chosen) return;
          const opts = tables.filter((x) => x.chosen === own.chosen && x.t !== own.t && x.r.bold_move);
          if (!opts.length) return;
          const pick = opts[rnd(i * 3) < 0.55 ? 0 : Math.floor(rnd(i * 5) * opts.length)];
          const k = own.chosen + "|" + pick.t; votes[k] = (votes[k] || 0) + 1;
        });
      }
      const voteList = Object.entries(votes).map(([k, n]) => { const [c, t] = k.split("|"); return { case: c, t: +t, n }; });
      const reveal = ["reveal", "close"].includes(state.phase) ? REVEAL : null;

      // the simulated phone (Laura, table 3)
      const mt = tables[2];
      const meRegistered = nReg > PERSONA;
      let demoMe = null;
      if (meRegistered) {
        const myCase = CASES.find((c) => c.id === mt.chosen) || null;
        const tab = state.phase === "work" && tk > FIELDS.length * 4200 + 6000 ? "score" : (myCase ? "strategy" : null);
        const rd = {}; if (tab === "score") SCALES.forEach((s, q) => { if (tk > FIELDS.length * 4200 + 7000 + q * 700) rd[s.key] = [8, 9, 10, 2, 7, 6, 8][q]; });
        const vopts = tables.filter((x) => x.chosen === mt.chosen && x.t !== 3 && x.r.bold_move).map((x) => ({ t: x.t, move: x.r.bold_move }));
        demoMe = {
          me: { name: P[PERSONA][0], table: ts >= 0 ? 3 : null, case: mt.chosen, leader: !!mt.leader },
          state: { phase: state.phase, scan_open: state.scan_open, ratings_open: state.ratings_open, timer_end: state.timer_end, slide: state.slide },
          table: ts >= 0 ? { t: 3, sage: "S1", am: "A1", chosen: mt.chosen, leader: mt.leader, submitted: mt.submitted, r: mt.r } : null,
          case: myCase, table_cases: CASES.filter((c) => c.id === "S1" || c.id === "A1"),
          rated: tab === "score" && Object.keys(rd).length === SCALES.length, voted: tv > 4000 && vopts.length ? vopts[0].t : null,
          vote_options: state.phase === "vote" ? vopts : null, reveal: reveal ? REVEAL[0] : null, tab, ratingDraft: rd
        };
      }
      return { state: Object.assign({}, state), now: new Date().toISOString(), cases: CASES, people, tables, ratings, votes: voteList, reveal, demoMe, live: liveSnap() };
    }
    return { set, code, reset, snapshot, showQ, answer, clock, agenda, celebrate: (v) => { party = v; } };
  }

  window.WSCDemo = { Engine, CASES };
})();
