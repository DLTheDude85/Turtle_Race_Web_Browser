// Turtle Race (browser version) — behaviour.
// PRIVACY: this file never uses localStorage, sessionStorage, cookies or any network call. Everything lives in the variables below,
// so closing or refreshing the page starts completely fresh.
(function () {
  "use strict";

  // ---------- settings ----------
  var COLORS = [
    { id: "red", name: "Red", hex: "#e5282b" }, { id: "green", name: "Green", hex: "#1f8f3a" },
    { id: "blue", name: "Blue", hex: "#2a5bd7" }, { id: "yellow", name: "Yellow", hex: "#f7d417" },
    { id: "pink", name: "Pink", hex: "#ff8fb8" }, { id: "orange", name: "Orange", hex: "#ff8a1f" },
    { id: "purple", name: "Purple", hex: "#7a35b8" }, { id: "black", name: "Black", hex: "#1c1c1c" },
    { id: "grey", name: "Grey", hex: "#9a9a9a" }
  ];
  var LIGHT = { yellow: 1, pink: 1, grey: 1, orange: 1 };   // colors that need dark text on top
  var W = 960, H = 540, LEFT = 120, START_X = 150, FINISH_X = 850, TOP = 56, BOTTOM = 520;
  var MAX_PICKS = 40;

  // ---------- state (in memory only) ----------
  var picks = [];                 // [{name, color}]
  var wins = {};                  // color id -> wins
  var races = 0;
  var racers = [];                // active turtles
  var state = "idle";             // idle | countdown | racing | winner | paused
  var prevState = "idle";
  var timer = 0;                  // seconds in the current state
  var winnerId = null;
  var raceSeconds = 20, count = 8;
  var chosen = "red";
  var last = 0;

  var $ = function (id) { return document.getElementById(id); };
  var cv = $("board"), ctx = cv.getContext("2d");

  function colorOf(id) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].id === id) return COLORS[i]; return COLORS[0]; }
  function activeColors() { return COLORS.slice(0, count); }

  // ---------- picks UI ----------
  function buildSwatches() {
    var box = $("swatches"); box.textContent = "";
    COLORS.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "sw"; b.style.background = c.hex;
      b.setAttribute("role", "radio"); b.setAttribute("aria-label", c.name);
      b.setAttribute("aria-checked", c.id === chosen ? "true" : "false");
      b.title = c.name;
      b.addEventListener("click", function () { chosen = c.id; buildSwatches(); });
      box.appendChild(b);
    });
  }
  function renderPicks() {
    var ul = $("picks"); ul.textContent = "";
    picks.forEach(function (p, i) {
      var li = document.createElement("li");
      var d = document.createElement("span"); d.className = "dot"; d.style.background = colorOf(p.color).hex;
      var t = document.createElement("span"); t.textContent = p.name;       // textContent: typed names can never inject HTML
      var x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Remove " + p.name);
      x.addEventListener("click", function () { picks.splice(i, 1); renderPicks(); renderScores(); });
      li.appendChild(d); li.appendChild(t); li.appendChild(x); ul.appendChild(li);
    });
  }
  $("pickForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("nameInput").value.replace(/\s+/g, " ").trim().slice(0, 14);
    if (!name || picks.length >= MAX_PICKS) { $("nameInput").focus(); return; }
    // A pick for a turtle that is not racing (e.g. Grey when only 8 race) is allowed; it simply cannot win until that turtle is added.
    picks.push({ name: name, color: chosen });
    $("nameInput").value = ""; $("nameInput").focus();
    renderPicks(); renderScores();
  });

  // ---------- scoreboard UI ----------
  function fansOf(id) { return picks.filter(function (p) { return p.color === id; }).map(function (p) { return p.name; }); }
  function leaders() {
    var best = 0; activeColors().forEach(function (c) { best = Math.max(best, wins[c.id] || 0); });
    return best === 0 ? [] : activeColors().filter(function (c) { return (wins[c.id] || 0) === best; });
  }
  function renderScores() {
    var box = $("board2"); box.textContent = "";
    var list = activeColors().slice().sort(function (a, b) { return (wins[b.id] || 0) - (wins[a.id] || 0); });
    var best = Math.max(1, wins[list[0].id] || 0);
    var lead = leaders().map(function (c) { return c.id; });
    list.forEach(function (c) {
      var n = wins[c.id] || 0, f = fansOf(c.id);
      var row = document.createElement("div"); row.className = "row" + (lead.indexOf(c.id) >= 0 ? " lead" : "");
      var d = document.createElement("span"); d.className = "dot"; d.style.background = c.hex; d.style.width = d.style.height = "20px";
      var nm = document.createElement("span"); nm.className = "nm"; nm.textContent = c.name;
      var bar = document.createElement("span"); bar.className = "bar";
      var i = document.createElement("i"); i.style.width = (n / best * 100) + "%"; i.style.background = c.hex; bar.appendChild(i);
      var num = document.createElement("span"); num.className = "n"; num.textContent = n;
      row.appendChild(d); row.appendChild(nm); row.appendChild(bar); row.appendChild(num);
      if (f.length) { var w = document.createElement("span"); w.className = "who"; w.textContent = f.join(", "); row.appendChild(w); }
      box.appendChild(row);
    });
    $("raceCount").textContent = "Races: " + races;
  }

  // ---------- racing ----------
  function laneH() { return (BOTTOM - TOP) / count; }
  function laneY(i) { return TOP + laneH() * (i + 0.5); }
  function newRace() {
    racers = activeColors().map(function (c, i) {
      return { id: c.id, hex: c.hex, y: laneY(i), x: START_X, mood: 1, boost: 0 };
    });
    state = "countdown"; timer = 0; winnerId = null;
  }
  function step(r, base, dt) {
    var k = dt * 60;                                     // 1 at 60 frames per second
    r.mood = Math.max(0.55, Math.min(1.45, r.mood + (Math.random() - 0.5) * 0.1 * k));
    var f = r.mood;
    if (r.boost > 0) { r.boost -= k; f += 0.7; }
    else if (Math.random() < 0.004 * k) r.boost = 20 + Math.random() * 30;
    r.x += base * f * (0.6 + Math.random() * 0.8) * k;   // random burst each frame keeps races close
  }
  function finishRace(id) {
    winnerId = id; wins[id] = (wins[id] || 0) + 1; races++;
    state = "winner"; timer = 0; renderScores();
  }

  function update(dt) {
    if (state === "countdown") { timer += dt; if (timer >= 3) { state = "racing"; timer = 0; } }
    else if (state === "racing") {
      var base = (FINISH_X - START_X) / (raceSeconds * 60);
      var win = null;
      racers.forEach(function (r) { step(r, base, dt); if (r.x >= FINISH_X && (!win || r.x > win.x)) win = r; });
      if (win) finishRace(win.id);
    }
    else if (state === "winner") { timer += dt; if (timer >= 5) newRace(); }
  }

  // ---------- drawing ----------
  function text(s, x, y, size, color, align, weight) {
    ctx.font = (weight || "700") + " " + size + "px system-ui, Segoe UI, Roboto, sans-serif";
    ctx.fillStyle = color; ctx.textAlign = align || "left"; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
  }
  function drawTurtle(x, y, hex, s) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "#3b7d3b";                                       // legs, head, tail
    [[-.5, -.7], [.35, -.7], [-.5, .7], [.35, .7]].forEach(function (p) { ctx.beginPath(); ctx.ellipse(p[0] * s, p[1] * s, s * .28, s * .2, 0, 0, 7); ctx.fill(); });
    ctx.beginPath(); ctx.arc(s * 1.05, 0, s * .36, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * .95, 0); ctx.lineTo(-s * 1.35, s * .12); ctx.lineTo(-s * .95, s * .22); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s * 1.2, -s * .13, s * .1, 0, 7); ctx.fill();
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(s * 1.23, -s * .13, s * .05, 0, 7); ctx.fill();
    ctx.fillStyle = hex; ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = 2;   // shell in the turtle's color
    ctx.beginPath(); ctx.ellipse(0, 0, s * .95, s * .72, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-s * .4, -s * .6); ctx.lineTo(-s * .2, 0); ctx.lineTo(-s * .4, s * .6);
    ctx.moveTo(s * .35, -s * .6); ctx.lineTo(s * .2, 0); ctx.lineTo(s * .35, s * .6); ctx.moveTo(-s * .2, 0); ctx.lineTo(s * .2, 0); ctx.stroke();
    ctx.restore();
  }
  function draw() {
    ctx.fillStyle = "#f5f0e6"; ctx.fillRect(0, 0, W, H);
    if (state !== "idle" && state !== "winner") text("TURTLE RACE", (LEFT + FINISH_X + 60) / 2, 30, 28, "#222", "center", "800");
    var lh = laneH();
    activeColors().forEach(function (c, i) {
      ctx.fillStyle = i % 2 ? "#f5f0e6" : "#ebe3d0"; ctx.fillRect(LEFT, TOP + lh * i, FINISH_X + 60 - LEFT, lh);
      var y = laneY(i);
      ctx.fillStyle = c.hex; ctx.strokeStyle = "#222"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(22, y, 9, 0, 7); ctx.fill(); ctx.stroke();
      text(c.name.toUpperCase(), 38, y, 17, "#222");
    });
    // finish line (checkered)
    var sq = 12, cols = 2;
    for (var yy = TOP, row = 0; yy < BOTTOM; yy += sq, row++) for (var cc = 0; cc < cols; cc++) {
      ctx.fillStyle = (row + cc) % 2 ? "#fff" : "#111"; ctx.fillRect(FINISH_X + 10 + cc * sq, yy, sq, Math.min(sq, BOTTOM - yy));
    }
    text("FINISH", FINISH_X + 22, BOTTOM + 14, 13, "#222", "center");
    var s = Math.min(lh * 0.34, 20);
    if (!racers.length) activeColors().forEach(function (c, i) { drawTurtle(START_X, laneY(i), c.hex, s); });
    racers.forEach(function (r) { drawTurtle(r.x, r.y, r.hex, s); });
    // the right-hand strip: leader / status
    if (state === "idle") {
      ctx.fillStyle = "#2a5bd7"; ctx.fillRect(LEFT, 8, FINISH_X + 60 - LEFT, 44);
      text("Add your picks, then press Start racing", (LEFT + FINISH_X + 60) / 2, 30, 22, "#fff", "center", "800");
    }
    if (state === "countdown") {
      var n = 3 - Math.floor(timer);
      text(String(n), (START_X + FINISH_X) / 2, H / 2, 150, "rgba(20,30,60,.82)", "center", "900");
    }
    if (state === "winner") {
      var w = colorOf(winnerId), fans = fansOf(winnerId);
      ctx.fillStyle = w.hex; ctx.fillRect(LEFT, 8, FINISH_X + 60 - LEFT, 44);
      ctx.strokeStyle = "#222"; ctx.lineWidth = 2; ctx.strokeRect(LEFT, 8, FINISH_X + 60 - LEFT, 44);
      var ink = LIGHT[w.id] ? "#111" : "#fff";
      var label = w.name.toUpperCase() + " WINS!";
      if (fans.length) label += "   Fans: " + fans.join(", ");
      text(label.length > 52 ? label.slice(0, 51) + "…" : label, (LEFT + FINISH_X + 60) / 2, 30, 24, ink, "center", "800");
    }
    if (state === "paused") overlay("Paused", "Press Space or Resume to continue");
  }
  function overlay(a, b) {
    ctx.fillStyle = "rgba(11,18,32,.72)"; ctx.fillRect(LEFT, H / 2 - 52, FINISH_X + 60 - LEFT, 104);
    text(a, (LEFT + FINISH_X + 60) / 2, H / 2 - (b ? 14 : 0), 30, "#fff", "center", "800");
    if (b) text(b, (LEFT + FINISH_X + 60) / 2, H / 2 + 24, 18, "#cbd5ef", "center", "500");
  }

  function loop(t) {
    var dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
    if (state !== "paused" && state !== "idle") update(dt);
    draw(); requestAnimationFrame(loop);
  }

  // ---------- buttons ----------
  function setButtons() {
    var on = state !== "idle";
    $("startBtn").disabled = on; $("nextBtn").disabled = !on; $("endBtn").disabled = !on; $("pauseBtn").disabled = !on;
    $("pauseBtn").textContent = state === "paused" ? "Resume" : "Pause";
  }
  function start() { if (state === "idle") { newRace(); setButtons(); } }
  function togglePause() {
    if (state === "idle") return;
    if (state === "paused") state = prevState; else { prevState = state; state = "paused"; }
    setButtons();
  }
  function nextRace() { if (state !== "idle" && state !== "paused") { newRace(); } }
  function endSession() {
    if (state === "idle") return;
    if (state !== "paused") { prevState = state; state = "paused"; setButtons(); }
    var lead = leaders(), body = $("mBody"); body.textContent = "";
    var p = document.createElement("p"); p.className = "small";
    if (!lead.length) { p.textContent = "No races finished yet."; body.appendChild(p); }
    else {
      p.textContent = lead.length > 1 ? "Champions (a tie!)" : "Champion"; body.appendChild(p);
      var names = [];
      lead.forEach(function (c) {
        var s = document.createElement("div"); s.className = "champ"; s.style.background = c.hex;
        s.style.color = LIGHT[c.id] ? "#111" : "#fff"; s.textContent = c.name + " - " + wins[c.id] + " wins"; body.appendChild(s);
        names = names.concat(fansOf(c.id));
      });
      var q = document.createElement("p"); q.className = "small"; q.textContent = names.length ? "Prize winner" + (names.length > 1 ? "s" : "") : "Nobody picked the winning turtle.";
      body.appendChild(q);
      if (names.length) { var pz = document.createElement("div"); pz.className = "prize"; pz.textContent = names.join(", "); body.appendChild(pz); }
    }
    $("modal").hidden = false; $("keepBtn").focus();
  }
  function closeModal() { $("modal").hidden = true; if (state === "paused") togglePause(); }
  function fresh() {                       // wipes everything: picks, scores, race
    picks = []; wins = {}; races = 0; racers = []; state = "idle"; $("modal").hidden = true;
    renderPicks(); renderScores(); setButtons();
  }
  function resetScores() { if (races === 0 || confirm("Reset all scores to zero?")) { wins = {}; races = 0; renderScores(); } }

  $("startBtn").addEventListener("click", start);
  $("pauseBtn").addEventListener("click", togglePause);
  $("nextBtn").addEventListener("click", nextRace);
  $("endBtn").addEventListener("click", endSession);
  $("keepBtn").addEventListener("click", closeModal);
  $("freshBtn").addEventListener("click", fresh);
  $("resetBtn").addEventListener("click", resetScores);
  $("lenSel").addEventListener("change", function () { raceSeconds = +this.value; });
  $("countSel").addEventListener("change", function () {
    count = +this.value; renderScores(); if (state !== "idle") newRace(); else racers = [];
  });
  document.addEventListener("keydown", function (e) {
    var t = e.target && e.target.tagName; if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
    if (e.key === " " && t !== "BUTTON") { e.preventDefault(); if (state === "idle") start(); else togglePause(); }
    else if (e.key === "n" || e.key === "N") nextRace();
    else if (e.key === "e" || e.key === "E") endSession();
  });

  buildSwatches(); renderScores(); setButtons(); requestAnimationFrame(loop);
})();
