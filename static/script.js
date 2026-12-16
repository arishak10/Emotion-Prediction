(() => {
  "use strict";

  /* ---------- Config ---------- */
    const EMOJI_DATA = {
    joy: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f60a.png",
    sadness: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f622.png",
    love: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f970.png",
    anger: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f621.png",
    fear: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f628.png",
    surprise: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f632.png"
  };
  const metaApi = document.querySelector('meta[name="emotisense-api"]')?.content?.trim();
  const API_BASE = (metaApi || "https://emotion-prediction-973y.onrender.com").replace(/\/+$/, "");
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CAN_HOVER = matchMedia("(hover: hover)").matches;
  const MAX_CHARS = 2000;
  const CIRC = 2 * Math.PI * 52; // matches r=52 in the ring SVG

  const BRAND = document.querySelector('meta[name="brand"]')?.content?.trim();
  if (BRAND) {
    document.title = BRAND;
    document.querySelectorAll("[data-brand]").forEach((el) => (el.textContent = BRAND));
  }
  document.querySelectorAll("img[data-emo]").forEach((im) => (im.src = EMOJI_DATA[im.dataset.emo]));

  const ORDER = ["joy", "sadness", "love", "anger", "fear", "surprise"];
  const EMO = {
    joy:      { img: EMOJI_DATA.joy,      a: "#FFD23E", b: "#FF9F43" },
    sadness:  { img: EMOJI_DATA.sadness,  a: "#4FA3FF", b: "#5B5FE8" },
    love:     { img: EMOJI_DATA.love,     a: "#FF4F8B", b: "#FFA6D9" },
    anger:    { img: EMOJI_DATA.anger,    a: "#FF4A3D", b: "#FF8A3D" },
    fear:     { img: EMOJI_DATA.fear,     a: "#9D6BFF", b: "#5A3FD0" },
    surprise: { img: EMOJI_DATA.surprise, a: "#35E0E6", b: "#668CFF" },
  };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const input = $("#textInput"), counter = $("#counter"), clearBtn = $("#clearBtn");
  const analyzeBtn = $("#analyzeBtn"), errBox = $("#error");
  const hero = $("#home"), stats = $("#insights");

  /* =========================================================
     Health  (GET /health)
  ========================================================= */
  function setHealth(state, apiText, modelText) {
    $("#status").className = "status " + state;
    $("#status span").textContent = state === "ok" ? "Model online" : state === "warn" ? "Model loading" : "Server offline";
    $("#miniStatus").className = "mini-status " + state;
    $("#dApi").className = "d " + (state === "down" ? "down" : "ok");
    $("#dModel").className = "d " + state;
    $("#tApi").textContent = apiText;
    $("#tModel").textContent = modelText;
  }
  async function checkHealth() {
    try {
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 6000);
      const res = await fetch(`${API_BASE}/health`, { signal: c.signal });
      clearTimeout(t);
      if (!res.ok) throw 0;
      const d = await res.json();
      if (d.model_loaded) setHealth("ok", "Operational", "Loaded");
      else setHealth("warn", "Operational", "Not loaded");
    } catch { setHealth("down", "Offline", "Unknown"); }
  }
  checkHealth();
  setInterval(checkHealth, 20000);

  /* =========================================================
     Composer
  ========================================================= */
  function updateCount() {
    const n = input.value.length;
    counter.textContent = `${n} / ${MAX_CHARS}`;
    counter.classList.toggle("near", n > MAX_CHARS * 0.85 && n < MAX_CHARS);
    counter.classList.toggle("max", n >= MAX_CHARS);
    clearBtn.hidden = n === 0;
  }
  const hideErr = () => (errBox.hidden = true);
  const showErr = (m) => { errBox.textContent = m; errBox.hidden = false; errBox.style.animation = "none"; void errBox.offsetWidth; errBox.style.animation = ""; };

  input.addEventListener("input", () => { updateCount(); hideErr(); });
  input.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") analyze(); });
  clearBtn.addEventListener("click", () => { input.value = ""; updateCount(); input.focus(); });
  $("#examples").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-text]"); if (!b) return;
    input.value = b.dataset.text; updateCount(); hideErr(); input.focus();
  });
  analyzeBtn.addEventListener("click", analyze);

  /* =========================================================
     Predict  (POST /predict) — real BiGRU result only
  ========================================================= */
  function detailText(d) {
    if (typeof d === "string") return d;
    if (Array.isArray(d) && d[0]) {
      if (d[0].type === "string_too_long") return `Too long. Keep it under ${MAX_CHARS} characters.`;
      if (d[0].type === "string_too_short") return "Write something first.";
      return d[0].msg || null;
    }
    return null;
  }

  let analysisCount = 0;

  async function analyze() {
    const text = input.value.trim();
    hideErr();
    if (!text) { showErr("Write something first. The analyzer needs text."); input.focus(); return; }
    if (text.length > MAX_CHARS) { showErr(`Too long. Keep it under ${MAX_CHARS} characters.`); return; }

    analyzeBtn.disabled = true; analyzeBtn.classList.add("busy");
    hero.classList.add("busy"); stats.classList.add("loading");
    const t0 = performance.now();

    try {
      const c = new AbortController(); const timer = setTimeout(() => c.abort(), 30000);
      let res;
      try {
        res = await fetch(`${API_BASE}/predict`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }), signal: c.signal,
        });
      } finally { clearTimeout(timer); }
      const ms = Math.round(performance.now() - t0);

      let data = null; try { data = await res.json(); } catch {}

      if (!res.ok) {
        if (res.status === 503) throw new Error("Model is still loading. Try again in a few seconds.");
        if (res.status >= 500) throw new Error(detailText(data?.detail) || "Server error while predicting. Check the FastAPI console.");
        throw new Error(detailText(data?.detail) || `Request failed (${res.status}).`);
      }

      // backend key is spelled "all_probabilites"; the correct spelling also works
      const probs = data?.all_probabilites || data?.all_probabilities;
      const emotion = String(data?.predicted_emotion || "").toLowerCase();
      const conf = Number(data?.confidence);
      if (!probs || typeof probs !== "object" || !EMO[emotion] || !Number.isFinite(conf)) {
        throw new Error("The server sent a response this page can't read.");
      }

      const wait = 900 - (performance.now() - t0);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      render(text, emotion, conf, probs, ms);
    } catch (err) {
      if (err.name === "AbortError") showErr("The server took too long. Try again.");
      else if (err.name === "TypeError") showErr("Can't reach the server. Is FastAPI running? Check the API URL.");
      else showErr(err.message);
      checkHealth();
    } finally {
      analyzeBtn.disabled = false; analyzeBtn.classList.remove("busy");
      hero.classList.remove("busy"); stats.classList.remove("loading");
    }
  }

  /* =========================================================
     Rendering helpers
  ========================================================= */
  function theme(emotion) {
    const e = EMO[emotion], r = document.documentElement.style;
    r.setProperty("--a", e ? e.a : "#C4A1FF");
    r.setProperty("--b", e ? e.b : "#668CFF");
  }

  function countUp(el, to, decimals = 1, suffix = "%") {
    const fmt = (v) => `${v.toFixed(decimals)}${suffix}`;
    if (REDUCED) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    (function tick(t) {
      const p = Math.min((t - t0) / 1300, 1), k = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(to * k);
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------- Chart ---------- */
  const SVG_NS = "http://www.w3.org/2000/svg";
  const Y0 = 200, YH = 176;
  const xAt = (i) => ((i + 0.5) / 6) * 640;
  const yAt = (p) => Y0 - p * YH;
  const gridL = $("#gridL"), line = $("#line"), area = $("#area"), dotsG = $("#dots");
  let curVals = ORDER.map(() => 0), lastProbs = null, topIdx = -1;

  [0, 0.25, 0.5, 0.75, 1].forEach((p) => {
    const l = document.createElementNS(SVG_NS, "line");
    l.setAttribute("x1", 0); l.setAttribute("x2", 640); l.setAttribute("y1", yAt(p)); l.setAttribute("y2", yAt(p));
    const t = document.createElementNS(SVG_NS, "text");
    t.setAttribute("x", 0); t.setAttribute("y", yAt(p) - 5); t.textContent = `${p * 100}%`;
    gridL.append(l, t);
  });
  ORDER.forEach(() => dotsG.appendChild(document.createElementNS(SVG_NS, "circle")));
  const xl = $("#xlabels");
  ORDER.forEach((k) => {
    const d = document.createElement("div");
    const im = document.createElement("img"); im.src = EMO[k].img; im.alt = "";
    d.append(im, document.createTextNode(k));
    d.dataset.k = k; xl.appendChild(d);
  });

  function smooth(p) {
    const cy = (v) => clamp(v, 12, Y0 + 3);
    let d = `M${p[0].x.toFixed(1)},${p[0].y.toFixed(1)}`;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
      d += ` C${(p1.x + (p2.x - p0.x) / 6).toFixed(1)},${cy(p1.y + (p2.y - p0.y) / 6).toFixed(1)} ${(p2.x - (p3.x - p1.x) / 6).toFixed(1)},${cy(p2.y - (p3.y - p1.y) / 6).toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
  }
  function drawChart(vals) {
    const pts = vals.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
    const d = smooth(pts);
    line.setAttribute("d", d);
    area.setAttribute("d", `${d} L${pts[5].x},${Y0} L${pts[0].x},${Y0} Z`);
    $$("circle", dotsG).forEach((c, i) => {
      c.setAttribute("cx", pts[i].x); c.setAttribute("cy", pts[i].y);
      c.setAttribute("r", i === topIdx ? 9 : 6);
      c.classList.toggle("top", i === topIdx);
    });
  }
  function tweenChart(to) {
    const from = [...curVals];
    if (REDUCED) { curVals = to; drawChart(curVals); return; }
    const t0 = performance.now();
    (function f(t) {
      const p = Math.min((t - t0) / 1100, 1), k = 1 - Math.pow(1 - p, 3);
      curVals = to.map((v, i) => from[i] + (v - from[i]) * k);
      drawChart(curVals);
      if (p < 1) requestAnimationFrame(f);
    })(t0);
  }
  drawChart(curVals);

  // hover tooltip
  const chart = $("#chart"), tip = $("#tip"), svg = $("#chartSvg");
  chart.addEventListener("pointermove", (e) => {
    if (!lastProbs) return;
    const r = svg.getBoundingClientRect();
    const i = clamp(Math.floor(((e.clientX - r.left) / r.width) * 6), 0, 5);
    const k = ORDER[i];
    tip.innerHTML = "";
    const im = document.createElement("img"); im.src = EMO[k].img; im.alt = "";
    const b = document.createElement("b"); b.textContent = k;
    tip.append(im, b, document.createTextNode(` ${((lastProbs[k] || 0) * 100).toFixed(1)}%`));
    tip.style.left = `${(xAt(i) / 640) * r.width}px`;
    tip.style.top = `${(yAt(lastProbs[k] || 0) / 230) * r.height}px`;
    tip.hidden = false;
  });
  chart.addEventListener("pointerleave", () => (tip.hidden = true));

  /* ---------- History ---------- */
  let history = [];
  try { history = JSON.parse(localStorage.getItem("emotisense_history") || "[]").filter((h) => EMO[h.e]).slice(0, 10); } catch {}
  const histList = $("#histList"), histEmpty = $("#histEmpty"), histClear = $("#histClear");
  const ago = (ts) => {
    const s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 45) return "just now"; if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`; return `${Math.round(s / 86400)} d ago`;
  };
  function renderHistory() {
    histList.innerHTML = "";
    history.forEach((h) => {
      const li = document.createElement("li");
      const im = document.createElement("img"); im.src = EMO[h.e].img; im.alt = "";
      const t = document.createElement("div"); t.className = "t";
      const b = document.createElement("b"); b.textContent = h.e;
      const s = document.createElement("span"); s.textContent = h.t;
      t.append(b, s);
      const p = document.createElement("div"); p.className = "p";
      p.textContent = `${h.p.toFixed(0)}%`;
      const sm = document.createElement("small"); sm.textContent = ago(h.ts); p.appendChild(sm);
      li.append(im, t, p); histList.appendChild(li);
    });
    histEmpty.hidden = history.length > 0; histClear.hidden = history.length === 0;
  }
  histClear.addEventListener("click", () => { history = []; try { localStorage.removeItem("emotisense_history"); } catch {} renderHistory(); });
  renderHistory();
  setInterval(renderHistory, 30000);

  /* ---------- Particle burst ---------- */
  function burst(fromEl, c1, c2) {
    if (REDUCED) return;
    const cv = $("#spark"), dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const ctx = cv.getContext("2d"); if (!ctx) return; ctx.scale(dpr, dpr);
    const r = fromEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const ps = Array.from({ length: 70 }, () => {
      const a = Math.random() * 6.283, s = 2 + Math.random() * 7;
      return { x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 3.6, l: 1, c: [c1, c2, "#C8FF3D", "#fff"][(Math.random() * 4) | 0] };
    });
    (function f() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let alive = false;
      ps.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vx *= .965; p.vy = p.vy * .965 + .1; p.l -= .014;
        if (p.l <= 0) return; alive = true;
        ctx.globalAlpha = p.l; ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      });
      if (alive) requestAnimationFrame(f); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })();
  }

  /* ---------- Main render ---------- */
  function render(text, emotion, conf, probs, ms) {
    theme(emotion);
    const pct = clamp(conf * 100, 0, 100);
    const rows = ORDER.map((k) => [k, Number(probs[k]) || 0]).sort((a, b) => b[1] - a[1]);
    const [second, secondP] = rows[1];
    analysisCount++;

    // stat cards
    $("#sImg").src = EMO[emotion].img; $("#sImg").hidden = false; $("#icoEmo").classList.add("has");
    $("#sEmo").textContent = emotion; $("#sEmoSub").textContent = "Top prediction";
    countUp($("#sConf"), pct);
    const sub = $("#sConfSub");
    sub.textContent = pct >= 80 ? "Very sure" : pct >= 60 ? "Fairly sure" : "Mixed signals";
    sub.className = pct >= 80 ? "up" : "";
    $("#sImg2").src = EMO[second].img; $("#sImg2").hidden = false; $("#icoRun").classList.add("has");
    $("#sRun").textContent = second;
    $("#sRunSub").textContent = `${(secondP * 100).toFixed(1)}% · ${(pct - secondP * 100).toFixed(1)} pts behind`;
    $("#sCount").textContent = String(analysisCount);
    $("#tMs").textContent = `${ms} ms`;

    // chart
    topIdx = ORDER.indexOf(emotion);
    lastProbs = probs;
    area.classList.add("on");
    $("#chartTag").textContent = `Top: ${emotion}`; $("#chartTag").classList.add("live");
    $$("#xlabels div").forEach((d) => d.classList.toggle("top", d.dataset.k === emotion));
    tweenChart(ORDER.map((k) => Number(probs[k]) || 0));

    // ring + legend
    const fg = $("#ringFg");
    fg.style.transition = "none"; fg.style.strokeDashoffset = CIRC; void fg.getBoundingClientRect(); fg.style.transition = "";
    requestAnimationFrame(() => (fg.style.strokeDashoffset = CIRC * (1 - pct / 100)));
    countUp($("#pct"), pct);
    const lg = $("#legend"); lg.innerHTML = "";
    rows.forEach(([k, p]) => {
      const li = document.createElement("li"); li.style.setProperty("--c", EMO[k].a);
      if (k === emotion) li.className = "top";
      const dot = document.createElement("i"); const sp = document.createElement("span");
      sp.textContent = `${(p * 100).toFixed(1)}%`;
      li.append(dot, document.createTextNode(k), sp); lg.appendChild(li);
    });

    // 3D ring: pop the matching emoji
    $$(".slot").forEach((s) => s.classList.toggle("hit", s.dataset.e === emotion));
    setTimeout(() => $$(".slot").forEach((s) => s.classList.remove("hit")), 3500);

    // history
    history.unshift({ t: text.length > 70 ? text.slice(0, 67) + "…" : text, e: emotion, p: pct, ts: Date.now() });
    history = history.slice(0, 10);
    try { localStorage.setItem("emotisense_history", JSON.stringify(history)); } catch {}
    renderHistory();

    burst($("#icoEmo"), EMO[emotion].a, EMO[emotion].b);
    stats.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  }

  /* =========================================================
     Page behaviour
  ========================================================= */
  const side = $("#side"), scrim = $("#scrim"), burger = $("#burger"), menu = $("#menu");
  function drawer(open) {
    side.classList.toggle("open", open); scrim.classList.toggle("open", open); burger.setAttribute("aria-expanded", open);
  }
  burger.addEventListener("click", () => drawer(!side.classList.contains("open")));
  scrim.addEventListener("click", () => drawer(false));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) drawer(false); });

  const spy = new IntersectionObserver((es) => es.forEach((en) => {
    if (en.isIntersecting) $$("a", menu).forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#${en.target.id}`));
  }), { rootMargin: "-40% 0px -55% 0px" });
  ["home", "analyzer", "insights", "history", "how", "about"].forEach((id) => { const s = document.getElementById(id); s && spy.observe(s); });

  const rv = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); rv.unobserve(en.target); } }), { threshold: 0.12 });
  $$(".rv").forEach((el) => rv.observe(el));

  if (!REDUCED && CAN_HOVER) {
    // 3D parallax: emoji ring follows the mouse
    const stage = $("#stage");
    addEventListener("pointermove", (e) => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      stage.style.setProperty("--ry", `${x * 28}deg`);
      stage.style.setProperty("--rx", `${-y * 20}deg`);
    }, { passive: true });

    // 3D tilt on cards
    $$(".tilt").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        if (!card.classList.contains("in")) return;
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transition = "transform .08s linear";
        card.style.transform = `perspective(800px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(8px)`;
      });
      card.addEventListener("pointerleave", () => { card.style.transition = "transform .6s cubic-bezier(.2,.8,.2,1)"; card.style.transform = ""; });
    });
  }

  // Background: floating 3D emojis + twinkling stars
  const fl = $("#floaters");
  if (fl && !REDUCED) {
    const R = Math.random, n = innerWidth < 700 ? 8 : 14;
    for (let i = 0; i < n; i++) {
      const im = document.createElement("img"); im.src = EMOJI_DATA[ORDER[i % 6]]; im.alt = "";
      const s = im.style;
      s.setProperty("--x", `${(R() * 96).toFixed(1)}%`); s.setProperty("--s", `${(34 + R() * 64).toFixed(0)}px`);
      s.setProperty("--o", (0.16 + R() * 0.26).toFixed(2)); s.setProperty("--bl", `${(R() * 2.4).toFixed(1)}px`);
      s.setProperty("--t", `${(20 + R() * 22).toFixed(1)}s`); s.setProperty("--d", `${(-R() * 34).toFixed(1)}s`);
      s.setProperty("--dx", `${((R() - 0.5) * 220).toFixed(0)}px`);
      fl.appendChild(im);
    }
    for (let i = 0; i < (innerWidth < 700 ? 24 : 46); i++) {
      const st = document.createElement("span"); st.className = "star"; const s = st.style;
      s.setProperty("--x", `${(R() * 100).toFixed(1)}%`); s.setProperty("--y", `${(R() * 100).toFixed(1)}%`);
      s.setProperty("--z", `${(2 + R() * 3).toFixed(1)}px`); s.setProperty("--t", `${(2.5 + R() * 4).toFixed(1)}s`); s.setProperty("--d", `${(-R() * 6).toFixed(1)}s`);
      fl.appendChild(st);
    }
  }

  updateCount();
})();