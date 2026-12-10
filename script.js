/* ===== Settings: change this ===== */
const WHATSAPP_NUMBER = "919999999999"; // country code + number, no + or spaces

const $ = (id) => document.getElementById(id);
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const REDUCED = matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ===== 1. Loading page ===== */
(function loader() {
  const qr = $("qr"), bar = $("bar"), pct = $("pct"), loader = $("loader");
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9;
    const finder = (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
    const cell = document.createElement("i");
    if (!finder && Math.random() < 0.45) cell.style.visibility = "hidden";
    cell.style.animationDelay = (Math.random() * 1.2).toFixed(2) + "s";
    qr.appendChild(cell);
  }
  let value = 0, ready = document.readyState === "complete";
  const minTime = 2200, start = performance.now();
  window.addEventListener("load", () => (ready = true));
  const tick = setInterval(() => {
    const el = performance.now() - start;
    value = Math.min(ready ? 100 : 90, value + Math.max(1, (el / minTime) * 3));
    bar.style.width = value + "%"; pct.textContent = Math.floor(value);
    if (value >= 100 && el >= minTime) {
      clearInterval(tick); loader.classList.add("done");
      document.body.classList.remove("is-loading");
      setTimeout(() => loader.remove(), 900);
    }
  }, 40);
})();

/* ===== 2. Data ===== */
const dishes = [
  { id: 1, em: "🥟", price: 120, cat: "starters", n: { en: "Veg Momos", hi: "वेज मोमोज", te: "వెజ్ మోమోస్" } },
  { id: 2, em: "🍛", price: 220, cat: "meals", n: { en: "Paneer Thali", hi: "पनीर थाली", te: "పనీర్ థాలీ" } },
  { id: 3, em: "🍕", price: 260, cat: "meals", n: { en: "Margherita Pizza", hi: "मार्गरीटा पिज़्ज़ा", te: "మార్గరీటా పిజ్జా" } },
  { id: 4, em: "☕", price: 40, cat: "drinks", n: { en: "Masala Chai", hi: "मसाला चाय", te: "మసాలా చాయ్" } },
  { id: 5, em: "🧋", price: 110, cat: "drinks", n: { en: "Cold Coffee", hi: "कोल्ड कॉफ़ी", te: "కోల్డ్ కాఫీ" } },
  { id: 6, em: "🍮", price: 80, cat: "desserts", n: { en: "Gulab Jamun", hi: "गुलाब जामुन", te: "గులాబ్ జామున్" } },
];
const CATS = ["all", "starters", "meals", "drinks", "desserts"];
const T = {
  en: { add: "Add", sold: "Sold out", empty: "Add items to order", place: "Place order", items: "items", search: "Search dishes", none: "No dishes found",
        cat: { all: "All", starters: "Starters", meals: "Meals", drinks: "Drinks", desserts: "Desserts" } },
  hi: { add: "जोड़ें", sold: "खत्म", empty: "आइटम जोड़ें", place: "ऑर्डर करें", items: "आइटम", search: "व्यंजन खोजें", none: "कुछ नहीं मिला",
        cat: { all: "सभी", starters: "स्टार्टर", meals: "भोजन", drinks: "पेय", desserts: "मिठाई" } },
  te: { add: "జోడించు", sold: "అయిపోయింది", empty: "ఐటెమ్స్ జోడించండి", place: "ఆర్డర్ చేయండి", items: "ఐటెమ్స్", search: "వంటకాలు వెతకండి", none: "ఏమీ దొరకలేదు",
        cat: { all: "అన్నీ", starters: "స్టార్టర్స్", meals: "భోజనం", drinks: "పానీయాలు", desserts: "డెజర్ట్స్" } },
};
const state = { table: 5, qrTable: 5, lang: "en", cat: "all", q: "", orders: 24,
  counts: { 1: 14, 2: 9, 3: 7, 4: 21, 5: 6, 6: 8 }, off: {}, rSum: 175, rN: 38 };
const DAY = [["10–12", 780], ["12–2", 2200], ["2–4", 1350], ["4–6", 910], ["6–8", 1540], ["8–10", 840]];
const WEEK = [["Tue", 5200], ["Wed", 4800], ["Thu", 5900], ["Fri", 6100], ["Sat", 7400], ["Sun", 9100]];
state.disc = 0; state.issued = 340;
const cart = {}, orders = {};
const FLOW = ["NEW", "ACCEPTED", "PREPARING", "READY", "SERVED"];
const ACTIONS = ["Accept order", "Start preparing", "Mark ready", "Mark served"];
const MSGS = ["", "Order accepted by the kitchen", "Your food is being prepared", "Your food is ready!", "Enjoy your meal!"];
let orderNo = 100, latest = 0;

function tween(el, to, fmt = (n) => Math.round(n)) {
  const from = el._v || 0, t0 = performance.now(), d = 700;
  el._v = to;
  (function f(t) {
    const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(f);
  })(t0);
}
let ac;
function beep() {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    [880, 1175].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + i * 0.14;
      o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.12, s); g.gain.exponentialRampToValueAtTime(0.001, s + 0.13);
      o.start(s); o.stop(s + 0.14);
    });
  } catch (_) {}
}
function burst(el) {
  const r = el.getBoundingClientRect(), icons = ["🍕", "🥟", "☕", "🍛", "⭐"];
  for (let i = 0; i < 10; i++) {
    const s = document.createElement("span");
    s.className = "burst"; s.textContent = icons[i % 5];
    s.style.left = r.left + r.width / 2 + "px"; s.style.top = r.top + "px";
    s.style.setProperty("--dx", Math.random() * 240 - 120 + "px");
    s.style.setProperty("--dy", -60 - Math.random() * 140 + "px");
    document.body.appendChild(s); setTimeout(() => s.remove(), 950);
  }
}

/* ===== 3. Phone ===== */
const menu = $("menu"), cartBtn = $("cart"), status = $("phoneStatus"), tickets = $("tickets");

const RATE = 5; // coins per ₹1 of discount (the restaurant sets this)
let coins = 0;
try { coins = +localStorage.getItem("dq_coins") || 0; } catch (_) {}
function saveCoins() {
  try { localStorage.setItem("dq_coins", coins); } catch (_) {}
  $("wallet").textContent = "🪙 " + coins;
}
function cartInfo() {
  let qty = 0, total = 0;
  dishes.forEach((d) => { const q = cart[d.id] || 0; qty += q; total += q * d.price; });
  const max = Math.min(Math.floor(coins / RATE), total);
  return { qty, total, max, disc: $("useCoins").checked ? max : 0 };
}
function renderCart() {
  const t = T[state.lang], { qty, total, max, disc } = cartInfo();
  $("redeem").hidden = !(qty && max >= 1);
  if ($("redeem").hidden) $("useCoins").checked = false;
  $("rc").textContent = max * RATE; $("rv").textContent = max;
  cartBtn.disabled = !qty;
  cartBtn.textContent = qty ? `${t.place} · ${qty} ${t.items} · ${inr(total - disc)}` : t.empty;
}
$("useCoins").addEventListener("change", renderCart);
function syncPlay() {
  const o = orders[latest], b = $("playBtn");
  if (!o || o.rejected || o.played) { b.hidden = true; return; }
  b.hidden = false; b.disabled = !o.paid;
  b.textContent = o.paid ? "🎮 Play Ludo & earn coins" : "🔒 Pay to unlock a game";
}
function renderMenu() {
  const t = T[state.lang];
  $("search").placeholder = t.search;
  $("chips").innerHTML = CATS.map((c) => `<button data-c="${c}" class="${c === state.cat ? "on" : ""}">${t.cat[c]}</button>`).join("");
  menu.innerHTML = "";
  const list = dishes.filter((d) => (state.cat === "all" || d.cat === state.cat) &&
    (!state.q || d.n.en.toLowerCase().includes(state.q) || d.n[state.lang].toLowerCase().includes(state.q)));
  if (!list.length) menu.innerHTML = `<p class="none">${t.none}</p>`;
  dishes.forEach((d) => { if (state.off[d.id]) delete cart[d.id]; });
  list.forEach((d) => {
    const off = state.off[d.id], q = cart[d.id] || 0;
    const row = document.createElement("div");
    row.className = "item" + (off ? " off" : "");
    row.innerHTML = `<span class="em">${d.em}</span><span>${d.n[state.lang]}<small>${off ? t.sold : inr(d.price)}</small></span>
      <button class="add" data-id="${d.id}" ${off ? "disabled" : ""}>${off ? "–" : t.add}${q ? `<span class="n"> · ${q}</span>` : ""}</button>`;
    menu.appendChild(row);
  });
  renderCart();
}
menu.addEventListener("click", (e) => {
  const b = e.target.closest(".add");
  if (!b) return;
  cart[b.dataset.id] = (cart[b.dataset.id] || 0) + 1;
  status.textContent = ""; renderMenu();
});
$("chips").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) { state.cat = b.dataset.c; renderMenu(); }
});
$("search").addEventListener("input", (e) => { state.q = e.target.value.trim().toLowerCase(); renderMenu(); });
$("lang").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  state.lang = b.dataset.l;
  document.querySelectorAll("#lang button").forEach((x) => x.classList.toggle("on", x === b));
  renderMenu();
});

cartBtn.addEventListener("click", () => {
  if (cartBtn.disabled) return; // blocks double taps
  cartBtn.disabled = true;
  const lines = [], items = {};
  dishes.forEach((d) => {
    const q = cart[d.id];
    if (q) { lines.push(`${q}× ${d.n.en}`); items[d.id] = q; state.counts[d.id] += q; }
  });
  state.orders++; orderNo++; latest = orderNo;
  const disc = cartInfo().disc;
  orders[orderNo] = { items, paid: false, disc, played: false };
  if (disc) { coins -= disc * RATE; saveCoins(); state.disc += disc; lines.push(`coins −${inr(disc)}`); }
  $("useCoins").checked = false;
  addTicket(orderNo, lines);
  burst(cartBtn); beep();
  Object.keys(cart).forEach((k) => delete cart[k]);
  $("rate").hidden = true;
  renderMenu(); renderDash(true);
  cartBtn.disabled = true;
  status.textContent = `Order #${orderNo} sent to the kitchen`;
  syncPlay();
});

/* ===== 4. Kitchen screen: accept, reject, payment ===== */
function addTicket(no, lines) {
  tickets.querySelector(".empty")?.remove();
  const t = document.createElement("div");
  t.className = "ticket NEW"; t.dataset.no = no; t.dataset.state = 0;
  t.innerHTML = `<header><span>#${no} · Table ${state.table}</span><span class="st">NEW</span></header><p>${lines.join(", ")}</p>
    <div class="t-actions"><button class="tn">${ACTIONS[0]}</button><button class="tr">Reject</button><button class="tp">UPI: Pending</button></div>`;
  tickets.prepend(t);
}
tickets.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const t = b.closest(".ticket"), no = Number(t.dataset.no), o = orders[no];
  let s = Number(t.dataset.state);
  if (b.classList.contains("tp")) {
    o.paid = !o.paid;
    b.textContent = o.paid ? "UPI: Paid ✓" : "UPI: Pending";
    b.classList.toggle("paid", o.paid);
    if (no === latest) {
      if (o.paid && !o.played && !o.rejected) status.textContent = "Payment confirmed ✓ Play a quick game and earn coins!";
      syncPlay();
    }
  } else if (b.classList.contains("tr")) {
    t.classList.remove(FLOW[s]); t.classList.add("REJECTED"); t.dataset.state = -1;
    t.querySelector(".st").textContent = "REJECTED";
    t.querySelectorAll(".tn,.tr").forEach((x) => x.remove());
    Object.entries(o.items).forEach(([id, q]) => (state.counts[id] -= q));
    o.rejected = true; state.orders--;
    if (o.disc) { coins += o.disc * RATE; saveCoins(); state.disc -= o.disc; renderCart(); }
    renderDash();
    if (no === latest) status.textContent = "Sorry, the kitchen can't take this order right now";
    syncPlay();
  } else if (b.classList.contains("tn")) {
    t.classList.remove(FLOW[s]); s++; t.classList.add(FLOW[s]); t.dataset.state = s;
    t.querySelector(".st").textContent = FLOW[s];
    t.querySelector(".tr")?.remove();
    if (s < 4) b.textContent = ACTIONS[s]; else b.remove();
    if (no === latest) {
      status.textContent = MSGS[s];
      if (s === 3) beep();
      if (s === 4) $("rate").hidden = false;
    }
  }
});
$("rate").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const v = Number(b.dataset.v);
  state.rSum += v; state.rN++;
  $("rate").hidden = true; status.textContent = `Thanks for rating ${v}★`;
  renderDash(true, "kpiS");
});

/* ===== Ludo Dash mini game ===== */
const RING = 20, START = { you: 0, bot: 10 }, WIN = 50, PLAYED = 10;
const G = { p: { you: 0, bot: 0 }, over: false, practice: false, session: 0, reward: 0 };
const FACE = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cellPos = (i) => (i < 6 ? [0, i] : i < 11 ? [i - 5, 5] : i < 16 ? [5, 15 - i] : [20 - i, 0]);
const cellOf = (w) => (START[w] + G.p[w]) % RING;
(function buildBoard() {
  for (let i = 0; i < RING; i++) {
    const [r, c] = cellPos(i), d = document.createElement("div");
    d.className = "gc" + (i === 0 ? " sy" : i === 10 ? " sb" : "");
    d.style.gridRow = r + 1; d.style.gridColumn = c + 1; d.dataset.i = i;
    $("gBoard").appendChild(d);
  }
})();
function drawTokens() {
  document.querySelectorAll("#gBoard .tok").forEach((t) => t.remove());
  ["you", "bot"].forEach((w) => {
    if (G.p[w] >= RING) return;
    const t = document.createElement("span");
    t.className = "tok " + w;
    document.querySelector(`#gBoard .gc[data-i="${cellOf(w)}"]`).appendChild(t);
  });
}
const updateProg = () => ($("gProg").textContent = `You: ${Math.min(G.p.you, RING)}/${RING} · Bot: ${Math.min(G.p.bot, RING)}/${RING}`);
function openGame(practice) {
  G.session++; G.p = { you: 0, bot: 0 }; G.over = false; G.practice = practice;
  if (!practice) { orders[latest].played = true; syncPlay(); }
  $("die").textContent = FACE[0]; $("gEnd").hidden = true; $("roll").disabled = false;
  $("gMsg").textContent = "Race once around the board. A 6 gives an extra turn. Land on the bot to send it back!";
  $("gMode").textContent = practice ? "(preview)" : "";
  drawTokens(); updateProg(); $("game").hidden = false; $("roll").focus();
}
function closeGame() { G.session++; $("game").hidden = true; }
async function play(who) {
  const sid = G.session, ok = async (ms) => { await sleep(ms); return sid === G.session; };
  const opp = who === "you" ? "bot" : "you";
  for (let i = 0; i < 6; i++) { $("die").textContent = FACE[Math.floor(Math.random() * 6)]; if (!(await ok(70))) return; }
  const r = 1 + Math.floor(Math.random() * 6);
  $("die").textContent = FACE[r - 1];
  $("gMsg").textContent = `${who === "you" ? "You" : "The bot"} rolled ${r}`;
  if (!(await ok(300))) return;
  for (let s = 0; s < r && G.p[who] < RING; s++) { G.p[who]++; drawTokens(); if (!(await ok(110))) return; }
  const c = cellOf(who);
  if (G.p[who] < RING && G.p[opp] > 0 && G.p[opp] < RING && c === cellOf(opp) && c !== 0 && c !== 10) {
    G.p[opp] = 0; drawTokens();
    $("gMsg").textContent = who === "you" ? "You sent the bot back to start!" : "The bot sent you back to start!";
    if (!(await ok(600))) return;
  }
  updateProg();
  if (G.p[who] >= RING) return finish(who);
  if (r === 6) { $("gMsg").textContent += " · extra turn!"; if (!(await ok(600))) return; }
  if (who === "you") { if (r === 6) return yourTurn(); if (!(await ok(500))) return; return play("bot"); }
  if (r === 6) return play("bot");
  yourTurn();
}
function yourTurn() { $("roll").disabled = false; $("gMsg").textContent = "Your turn: roll the dice!"; }
function finish(who) {
  G.over = true; G.reward = who === "you" ? WIN : PLAYED;
  $("gRes").textContent = (who === "you" ? `🎉 You won! +${WIN} coins` : `Good game! +${PLAYED} coins for playing`) + (G.practice ? " (preview: no coins added)" : "");
  $("gEnd").hidden = false; $("roll").disabled = true;
}
$("roll").addEventListener("click", () => { if (!G.over) { $("roll").disabled = true; play("you"); } });
$("gCollect").addEventListener("click", () => {
  if (!G.practice) {
    coins += G.reward; state.issued += G.reward; saveCoins();
    status.textContent = `You earned +${G.reward} coins! Use them on your next order.`;
    renderCart(); renderDash(true, "kpiC");
  }
  closeGame();
});
$("playBtn").addEventListener("click", () => { if (!$("playBtn").disabled) openGame(false); });
$("tryGame").addEventListener("click", () => openGame(true));
$("gClose").addEventListener("click", closeGame);
$("game").addEventListener("click", (e) => { if (e.target === $("game")) closeGame(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("game").hidden) closeGame(); });

/* ===== 5. Owner dashboard ===== */
const BASE_REV = dishes.reduce((a, d) => a + state.counts[d.id] * d.price, 0);
state.range = "day";
const revenue = () => dishes.reduce((a, d) => a + state.counts[d.id] * d.price, 0) - state.disc;
function renderBars(rev) {
  const data = state.range === "day" ? [...DAY, ["Now", Math.max(0, rev - BASE_REV)]] : [...WEEK, ["Today", rev]];
  const max = Math.max(1, ...data.map((d) => d[1])), k = (v) => (v >= 1000 ? (v / 1000).toFixed(1) + "k" : Math.round(v));
  const box = $("vbars");
  box.innerHTML = data.map(([l, v], i) =>
    `<div class="vb${i === 6 ? " now" : ""}" title="${inr(v)}"><em>₹${k(v)}</em><i></i><span>${l}</span></div>`).join("");
  requestAnimationFrame(() => requestAnimationFrame(() =>
    box.querySelectorAll("i").forEach((el, i) => (el.style.height = Math.max(3, (data[i][1] / max) * 140) + "px"))));
}
$("seg").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  state.range = b.dataset.r;
  document.querySelectorAll("#seg button").forEach((x) => x.classList.toggle("on", x === b));
  renderBars(revenue());
});
function renderDash(bump, only) {
  const rev = revenue();
  tween($("kOrders"), state.orders);
  tween($("kRev"), rev, inr);
  tween($("kAvg"), state.orders ? rev / state.orders : 0, inr);
  tween($("kCoins"), state.issued);
  tween($("kRate"), state.rSum / state.rN, (n) => n.toFixed(1) + "★");
  const max = Math.max(1, ...Object.values(state.counts));
  $("bars").innerHTML = dishes.map((d) =>
    `<div class="bar-row"><span>${d.em} ${d.n.en}</span><span class="track"><i style="width:${(state.counts[d.id] / max) * 100}%"></i></span><b>${state.counts[d.id]}</b></div>`).join("");
  renderBars(rev);
  if (bump) (only ? [only] : ["kpiO", "kpiR", "kpiA"]).forEach((id) => {
    const k = $(id); k.classList.remove("bump"); void k.offsetWidth; k.classList.add("bump");
  });
}
$("avail").innerHTML = dishes.map((d) =>
  `<label class="sw"><span>${d.em} ${d.n.en}<small>${inr(d.price)}</small></span><input type="checkbox" role="switch" data-id="${d.id}" checked aria-label="${d.n.en} available"></label>`).join("");
$("avail").addEventListener("change", (e) => { state.off[e.target.dataset.id] = !e.target.checked; renderMenu(); });
let dashSeen = false;
new IntersectionObserver((es, o) => {
  if (es[0].isIntersecting && !dashSeen) {
    dashSeen = true;
    ["kOrders", "kRev", "kAvg", "kRate", "kCoins"].forEach((id) => ($(id)._v = 0));
    renderDash(); o.disconnect();
  }
}, { threshold: 0.3 }).observe($("dashboard"));

/* ===== 6. Table QR generator ===== */
function rng(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function renderQR() {
  const g = $("qrBig"), N = 15, r = rng(state.qrTable * 7919);
  g.innerHTML = "";
  for (let i = 0; i < N * N; i++) {
    const y = Math.floor(i / N), x = i % N;
    const fin = (y < 5 && x < 5) || (y < 5 && x > 9) || (y > 9 && x < 5);
    let on;
    if (fin) {
      const ly = y > 9 ? y - 10 : y, lx = x > 9 ? x - 10 : x;
      on = ly === 0 || ly === 4 || lx === 0 || lx === 4 || (ly === 2 && lx === 2);
    } else on = r() < 0.5;
    const c = document.createElement("i");
    if (!on) c.className = "o";
    c.style.animationDelay = (x + y) * 12 + "ms";
    g.appendChild(c);
  }
  $("qrTitle").textContent = "Table " + state.qrTable;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", Number(b.dataset.t) === state.qrTable));
}
for (let i = 1; i <= 8; i++) {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.t = i; b.textContent = i; b.setAttribute("aria-label", "Table " + i);
  $("tabs").appendChild(b);
}
$("tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) { state.qrTable = Number(b.dataset.t); renderQR(); }
});
$("tryTable").addEventListener("click", () => {
  state.table = state.qrTable;
  $("tableTag").textContent = "Table " + state.table;
  status.textContent = `Table ${state.table} selected`;
  $("top").scrollIntoView({ behavior: "smooth" });
});

/* ===== 7. Feature tabs, journey steps, now/later ===== */
const FEATURES = {
  a: ["Opens from the table QR on any phone", [["QR scanning", "Open the menu through the table QR"], ["Digital menu", "Food photos and prices"], ["Categories", "Starters, meals, drinks, desserts"], ["Search", "Find any dish fast"], ["Cart", "Add and remove items"], ["Table number", "We know which table is ordering"], ["Order placement", "Send the order in one tap"], ["Order tracking", "See the order status"]]],
  b: ["Run the restaurant from your phone", [["Dashboard", "Daily orders and revenue"], ["Menu management", "Add, edit and delete dishes"], ["Food availability", "Mark items available or sold out"], ["Table management", "Create tables and their QR codes"], ["Order management", "Accept, reject and update orders"], ["Sales reports", "Daily and weekly summaries"], ["Staff accounts", "Separate admin and kitchen logins"]]],
  c: ["Orders appear on their own, with a sound", [["New orders", "Appear automatically"], ["Table number", "Shown on every order"], ["Dish and quantity", "Clear at a glance"], ["Accept or reject", "One tap"], ["Preparing", "Mark when cooking starts"], ["Ready", "Tell the floor it is done"]]],
};
function tabs(id, fn) {
  const box = $(id);
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    fn(b.dataset.k);
  });
}
function renderFeatures(k) {
  const [head, rows] = FEATURES[k];
  $("fpanel").innerHTML = `<p class="fhead">${head}</p><div class="fgrid">${rows.map(([t, d], i) =>
    `<div class="frow" style="animation-delay:${i * 60}ms"><b>${t}</b><span>${d}</span></div>`).join("")}</div>`;
}
tabs("ftabs", renderFeatures);

const J = {
  customer: [["Sit down", "Customer takes a table."], ["Scan", "Scans the QR code on the table."], ["Browse", "Views the digital menu."], ["Choose", "Adds food to the cart."], ["Order", "Places the order, no app needed."]],
  restaurant: [["Receive", "Order appears on the dashboard."], ["Kitchen", "Kitchen staff see it instantly."], ["Prepare", "Staff mark it Preparing."], ["Serve", "Order moves to Ready, then Served."], ["Review", "Owner checks orders and sales."]],
  start: [["Share your menu", "Send dishes, prices and photos. We set up a sample account first."], ["We build it", "Categories, languages, branding, owner and kitchen screens."], ["QR codes", "One printable code per table, each checked."], ["Testing", "Many orders at once, sold-out dishes, staff logins, phone screens."], ["Go live", "Short staff training, then you start taking orders."]],
};
const stepsEl = $("steps");
let active = 0, stepsVisible = false, paused = false;
const mark = () => [...stepsEl.children].forEach((li, i) => li.classList.toggle("active", i === active));
function renderSteps(k) {
  stepsEl.innerHTML = J[k].map(([t, d], i) => `<li style="animation-delay:${i * 90}ms"><b>${t}</b><span>${d}</span></li>`).join("");
  active = 0; mark();
}
tabs("jtabs", renderSteps);
stepsEl.addEventListener("mouseenter", () => (paused = true));
stepsEl.addEventListener("mouseleave", () => (paused = false));
new IntersectionObserver((es) => (stepsVisible = es[0].isIntersecting)).observe($("how"));
setInterval(() => { if (stepsVisible && !paused && !REDUCED) { active = (active + 1) % 5; mark(); } }, 1600);

const NOWLATER = {
  now: ["QR menu", "Customer ordering", "Admin dashboard", "Kitchen dashboard", "Table management", "Basic reports"],
  later: ["GST invoicing", "Inventory management", "Employee attendance", "AI food recommendations", "Zomato / Swiggy integration", "Multi-branch management"],
};
function renderChips(k) {
  $("chipbox").innerHTML = NOWLATER[k].map((c, i) =>
    `<span class="chip ${k === "later" ? "l" : ""}" style="animation-delay:${i * 70}ms">${k === "now" ? "✓ " : "⏳ "}${c}</span>`).join("");
}
tabs("ltabs", renderChips);
document.querySelectorAll(".flip").forEach((f) => f.addEventListener("click", () => f.classList.toggle("flipped")));

/* ===== 8. Polish: typing, progress, tilt, reveal, lightbox ===== */
(function typing() {
  const el = $("typed"), words = ["cafés", "bakeries", "cloud kitchens", "family restaurants", "fast-food outlets"];
  if (REDUCED) return;
  let w = 0, i = 0, del = false;
  (function step() {
    const word = words[w];
    el.textContent = word.slice(0, i);
    if (!del && i < word.length) { i++; setTimeout(step, 90); }
    else if (!del) { del = true; setTimeout(step, 1400); }
    else if (i > 0) { i--; setTimeout(step, 45); }
    else { del = false; w = (w + 1) % words.length; setTimeout(step, 250); }
  })();
})();
addEventListener("scroll", () => {
  const h = document.documentElement.scrollHeight - innerHeight;
  $("progress").style.width = (h > 0 ? (scrollY / h) * 100 : 0) + "%";
}, { passive: true });

const demoEl = document.querySelector(".demo");
if (matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) {
  demoEl.addEventListener("mousemove", (e) => {
    const r = demoEl.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    demoEl.style.transform = `perspective(1000px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
  });
  demoEl.addEventListener("mouseleave", () => (demoEl.style.transform = ""));
}
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
}), { threshold: 0.15 });
document.querySelectorAll(".plan,.qrcard,.dash>*,.mosaic figure,.flip,details,.fpanel").forEach((el, i) => {
  el.classList.add("rv"); el.style.transitionDelay = (i % 3) * 90 + "ms"; io.observe(el);
});
(function lightbox() {
  const lb = $("lb"), big = lb.querySelector("img");
  document.querySelectorAll(".mosaic img").forEach((im) =>
    im.addEventListener("click", () => { big.src = im.src; big.alt = im.alt; lb.hidden = false; }));
  lb.addEventListener("click", () => (lb.hidden = true));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") lb.hidden = true; });
})();
$("wa").href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi DineQbit! I'd like a free demo.")}`;

/* ===== Stats counters ===== */
(function counters() {
  const run = (el) => {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), suf = el.dataset.suffix || "";
    if (REDUCED) { el.textContent = to + suf; return; }
    const t0 = performance.now();
    (function f(t) {
      const p = Math.min(1, (t - t0) / 1200);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))) + suf;
      if (p < 1) requestAnimationFrame(f);
    })(t0);
  };
  const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { run(e.target); o.unobserve(e.target); } }), { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach((e) => o.observe(e));
})();

/* ===== 9. Pricing buttons + contact form -> WhatsApp ===== */
document.querySelectorAll("[data-plan]").forEach((b) => b.addEventListener("click", () => ($("plan").value = b.dataset.plan)));
(function form() {
  const f = $("form"), msg = $("formMsg");
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    let ok = true;
    ["name", "restaurant", "phone"].forEach((n) => {
      const el = f.elements[n];
      const bad = !el.value.trim() || (n === "phone" && !/^[0-9+\s-]{10,15}$/.test(el.value.trim()));
      el.classList.toggle("bad", bad);
      if (bad) ok = false;
    });
    if (!ok) { msg.textContent = "Please fill in your name, restaurant and a valid phone number."; return; }
    msg.textContent = "";
    const x = f.elements;
    const text = `Hi DineQbit! I'd like a free demo.\nName: ${x.name.value}\nRestaurant: ${x.restaurant.value}\nPhone: ${x.phone.value}\nPackage: ${x.plan.value}`;
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  });
})();

/* ===== Init ===== */
saveCoins();
renderMenu(); renderDash(); renderQR(); renderFeatures("a"); renderSteps("customer"); renderChips("now");
$("year").textContent = new Date().getFullYear();