// 업무메이트 — 화면 동작
const $ = (s) => document.querySelector(s);
const bridge = window.api || {};
const KEY = "workmate.v2";

/* ═════════ 테마 · 색 ═════════ */
const THEMES = {
  mono:     { name: "모노 블랙",   bg: "#ffffff", g1: "#f1f1f1", g2: "#f8f8f8", acc: "#1f1f1f", ink: "#1f1f1f", sub: "#9a9a9a", line: "#ededed", line2: "#cfcfcf" },
  sage:     { name: "세이지",     bg: "#f7f7f2", g1: "#e4ebdf", g2: "#f3f1e6", acc: "#55654f", ink: "#333a30", sub: "#8c9486", line: "#e8ebe2", line2: "#c3cbbb" },
  terra:    { name: "테라코타",   bg: "#faf6f2", g1: "#f1e1d6", g2: "#f7efe7", acc: "#a8644a", ink: "#3f3029", sub: "#a08f84", line: "#efe5dd", line2: "#d9c6b8" },
  lavender: { name: "더스티 라벤더", bg: "#f8f7fa", g1: "#e6e2ef", g2: "#f3f0f4", acc: "#6c6284", ink: "#37334a", sub: "#958fa6", line: "#ebe8f0", line2: "#cbc5d8" },
  butter:   { name: "버터·브라운", bg: "#fbf9f3", g1: "#f5ecd2", g2: "#faf5e8", acc: "#7a5c3e", ink: "#3e3426", sub: "#a39780", line: "#efe9da", line2: "#d8ccb0" },
};
const DARK = { bg: "#1f2124", g1: "#2c3035", g2: "#26282c", ink: "#ece8e1", sub: "#8d8a85", line: "#32353a", line2: "#4a4d52" };
const CHART = [
  "#fff6d6","#ffe9d6","#ffe1dc","#fde4ec","#ede7f8","#e3eefa","#dff3ec","#e8efdf",
  "#f8e7a6","#fcd2b0","#f9c1b8","#f6c4d3","#d8ccf0","#c5dcf4","#bfe6d7","#d2e0c2",
  "#f3d77e","#f6b98d","#f2a597","#eea6bd","#c1b1e6","#a9c9ea","#9fd6c2","#b9cfa3",
  "#d9b95a","#d9956a","#d6837a","#cf8399","#9c8bc7","#7fa6cf","#74b59d","#93ad7c",
  "#a8893f","#a8704f","#a8625c","#a35f73","#75679c","#5a7fa6","#4f8a73","#6c8459",
  "#ffffff","#f8f8f8","#ededed","#d9d9d9","#bdbdbd","#8a8a8a","#4a4a4a","#1f1f1f",
];
const TARGETS = [["acc", "포인트"], ["card", "카드"], ["bg", "배경"], ["ink", "글자"]];

/* ═════════ 글꼴 ═════════ */
const FONTS = [
  ["corncorn", "콘콘체 (기본)", '"Corncorn"'],
  ["malgun",   "맑은 고딕",     '"Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo"'],
  ["dotum",    "돋움",          '"Dotum", "돋움", "DotumChe"'],
  ["gulim",    "굴림",          '"Gulim", "굴림", "GulimChe"'],
  ["batang",   "바탕",          '"Batang", "바탕", "AppleMyungjo"'],
  ["gungsuh",  "궁서",          '"Gungsuh", "궁서"'],
  ["nanum",    "나눔고딕",       '"NanumGothic", "나눔고딕"'],
  ["system",   "시스템 기본",    'system-ui'],
];

/* ═════════ 상태 ═════════ */
const DEFAULT = {
  settings: { salary: 3000000, start: "09:00", end: "18:00", lunchStart: "12:00", lunchEnd: "13:00",
              workdays: [1, 2, 3, 4, 5], payday: 25, leaveTotal: 15, alertMin: 10, otRate: 1.5 },
  notes: {}, memo: "", todos: [], tab: "calendar", pinned: true, theme: "mono", custom: {}, dark: false,
  font: "corncorn", leave: {}, ot: {}, goals: [], alerted: {}, character: "",
};
let state;
try { state = Object.assign(structuredClone(DEFAULT), JSON.parse(localStorage.getItem(KEY) || "{}")); }
catch { state = structuredClone(DEFAULT); }
state.settings = Object.assign(structuredClone(DEFAULT.settings), state.settings);
["custom", "leave", "ot", "alerted", "notes"].forEach((k) => (state[k] = state[k] || {}));
state.goals = state.goals || [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

const won = (n) => "₩" + Math.floor(Math.max(0, n)).toLocaleString("ko-KR");
const comma = (n) => Math.floor(n).toLocaleString("ko-KR");
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const toMin = Wage.toMin;
const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.floor(min % 60)).padStart(2, "0")}`;
const nowMin = (d) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
const DOW = "일월화수목금토";

/* ═════════ 하루 계산 (연차·반차·야근 반영) ═════════ */
function dayCalc(date, at) {
  // date: 계산할 날짜, at: 그 날의 '현재 시각' (지난 날이면 23:59)
  const base = state.settings, key = ymd(date);
  const hourly = Wage.hourlyWage(base, date);
  const leave = state.leave[key];
  const eff = Object.assign({}, base);
  if (leave === "am") eff.start = base.lunchEnd;
  if (leave === "pm") eff.end = base.lunchStart;
  const st = Wage.status(eff, at, hourly);
  if (leave === "full") { st.phase = "leave"; st.earned = 0; }
  // 야근
  const ot = state.ot[key];
  let otMin = 0, otRun = false;
  if (ot) {
    otRun = !ot.to;
    const endM = ot.to ? toMin(ot.to) : nowMin(at);
    otMin = Math.max(0, endM - toMin(ot.from));
  }
  const otPay = (hourly * otMin / 60) * (Number(base.otRate) || 1);
  return { st, eff, hourly, leave, ot, otMin, otRun, otPay, total: st.earned + otPay,
           dailyPay: hourly * Wage.dailyMinutes(eff) / 60 };
}

/* ═════════ 색 적용 ═════════ */
function colors() {
  let t = Object.assign({}, THEMES[state.theme] || THEMES.mono);
  if (state.dark) t = Object.assign(t, DARK, { acc: state.theme === "mono" ? "#e8e8e8" : `color-mix(in srgb, ${t.acc} 55%, #ffffff)` });
  const c = state.custom;
  if (c.acc) t.acc = c.acc;
  if (c.bg) t.bg = c.bg;
  if (c.ink) t.ink = c.ink;
  if (c.card) { t.g1 = c.card; t.g2 = `color-mix(in srgb, ${c.card} 55%, ${t.bg})`; }
  return t;
}
function applyTheme() {
  const t = colors(), r = document.documentElement.style;
  ["bg", "g1", "g2", "acc", "ink", "sub", "line", "line2"].forEach((k) => r.setProperty("--" + k, t[k]));
  r.colorScheme = state.dark ? "dark" : "light";
  $("#btnDark").classList.toggle("on", !!state.dark);
  $("#darkSwitch").classList.toggle("on", !!state.dark);
  drawWalker(); if (!$("#settings").hidden) renderChars();
}

/* ═════════ 걷는 캐릭터 (기본 5종 + 내가 넣은 그림 + 사용자가 올린 그림) ═════════ */
const EYES = (ink) => `<circle cx="25" cy="36" r="1.3" fill="${ink}" stroke="none"/><circle cx="35" cy="36" r="1.3" fill="${ink}" stroke="none"/><path d="M28.5 40.5 q1.5 1.2 3 0"/>`;
const BODY = (fill) => `<path d="M14 40 C14 26 21 19 30 19 C39 19 46 26 46 40 C46 48 39 52 30 52 C21 52 14 48 14 40 Z" fill="${fill}"/>`;
const LINE = (inner, ink) => `<svg viewBox="0 0 60 60" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
// 캐릭터 그림이 하나도 없을 때만 보이는 작은 점 (목록에는 안 나와요)
const FALLBACK = (ink, fill) => `<svg viewBox="0 0 60 60"><circle cx="30" cy="44" r="7" fill="${ink}"/></svg>`;
let packChars = [];   // characters.js 에 적은 그림 (이미지가 실제로 있는 것만)
let userChars = [];   // 사용자가 올린 그림 (IndexedDB)
function loadPackChars() {
  const list = Array.isArray(window.MY_CHARACTERS) ? window.MY_CHARACTERS : [];
  return Promise.all(list.map((c, n) => new Promise((res) => {
    const frames = (c.frames || []).slice(0, 2).map((f) => "characters/" + f);
    if (!frames.length) return res(null);
    const img = new Image();
    img.onload = () => res({ id: "pack:" + n, name: c.name || "캐릭터 " + (n + 1), frames });
    img.onerror = () => res(null);
    img.src = frames[0];
  }))).then((r) => (packChars = r.filter(Boolean)));
}
function allChars() {
  return [
    ...packChars,
    ...userChars.map((u) => ({ id: "user:" + u.id, name: u.name, frames: u.urls, user: true })),
  ];
}
function currentChar() { const all = allChars(); return all.find((c) => c.id === state.character) || all[0] || { id: "none", name: "", fallback: true }; }
let walkerFrame = 0;
function charHTML(c, frame = 0) {
  if (c.fallback) { const t = colors(); return FALLBACK(t.ink, t.bg); }
  const src = c.frames[frame % c.frames.length];
  return `<img src="${src}" alt="">`;
}
// 걷는 캐릭터: 컷을 모두 미리 겹쳐 두고 보이는 것만 바꿔요 (그림을 다시 불러오지 않아서 깜빡이지 않음)
let walkerKey = "";
function drawWalker() {
  const c = currentChar(), w = $("#walker"), key = c.id + "|" + (c.frames || []).join("|");
  if (c.fallback || !c.frames) { w.innerHTML = charHTML(c, 0); walkerKey = ""; return; }
  if (walkerKey !== key) {
    w.innerHTML = c.frames.map((src, i) => `<img class="wf${i === 0 ? " on" : ""}" src="${src}" alt="">`).join("");
    walkerKey = key; walkerFrame = 0;
  }
  w.querySelectorAll(".wf").forEach((im, i) => im.classList.toggle("on", i === walkerFrame % c.frames.length));
}
setInterval(() => {
  const c = currentChar();
  if (!c.frames || c.frames.length < 2) return;
  walkerFrame = (walkerFrame + 1) % c.frames.length; drawWalker();
}, 1200);

// 사용자가 올린 그림 저장소 (글꼴과 같은 방식)
const CDB = new Promise((res, rej) => {
  if (!window.indexedDB) return rej(new Error("no idb"));
  const r = indexedDB.open("workmate-chars", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("chars", { keyPath: "id" });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const cAll = async () => { const db = await CDB; return new Promise((res) => { const q = db.transaction("chars").objectStore("chars").getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); };
const cPut = async (v) => { const db = await CDB; return new Promise((res, rej) => { const t = db.transaction("chars", "readwrite"); t.objectStore("chars").put(v); t.oncomplete = res; t.onerror = () => rej(t.error); }); };
const cDel = async (id) => { const db = await CDB; return new Promise((res) => { const t = db.transaction("chars", "readwrite"); t.objectStore("chars").delete(id); t.oncomplete = res; }); };
async function loadUserChars() {
  try {
    userChars = (await cAll()).map((u) => Object.assign(u, { urls: u.frames.map((f) => URL.createObjectURL(new Blob([f.data], { type: f.type }))) }));
  } catch { userChars = []; }
}
function renderChars() {
  const g = $("#charGrid"); if (!g) return; g.innerHTML = "";
  allChars().forEach((c) => {
    const b = document.createElement("button");
    b.className = c.id === currentChar().id ? "on" : "";
    b.innerHTML = `<span class="pic">${charHTML(c)}</span><span class="nm"></span>${c.user ? '<span class="x" title="삭제">✕</span>' : ""}`;
    b.querySelector(".nm").textContent = c.name;
    b.onclick = async (e) => {
      if (e.target.classList.contains("x")) {
        await cDel(c.id.slice(5)); userChars = userChars.filter((u) => "user:" + u.id !== c.id);
        if (state.character === c.id) state.character = "";
      } else state.character = c.id;
      save(); walkerFrame = 0; drawWalker(); renderChars();
    };
    g.appendChild(b);
  });
  updateCharHint();
}
async function readFrames(files) {
  if (files.some((f) => f.size > 5 * 1024 * 1024)) throw new Error("big");
  const frames = await Promise.all(files.map(async (f) => ({ data: await f.arrayBuffer(), type: f.type || "image/png" })));
  const urls = frames.map((f) => URL.createObjectURL(new Blob([f.data], { type: f.type })));
  await Promise.all(urls.map((u) => new Promise((res, rej) => { const i = new Image(); i.onload = res; i.onerror = rej; i.src = u; })));
  return { frames, urls };
}
// 선택된 내 캐릭터에 그림이 1장이면 '움직임 컷 추가' 버튼 보이기
function updateCharHint() {
  const c = currentChar(), one = !!c.user && c.frames.length === 1;
  $("#charAdd2").hidden = !one;
  $("#charHint").textContent = one ? `'${c.name}'에 2번째 그림을 넣으면 번갈아 움직여요` : "내 그림도 쓸 수 있어요 (PNG 추천)";
}
$("#charFile2").onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = "";
  const c = currentChar(); if (!f || !c.user) return;
  try {
    const { frames, urls } = await readFrames([f]);
    const u = userChars.find((x) => "user:" + x.id === c.id);
    u.frames.push(frames[0]); u.urls.push(urls[0]);
    await cPut({ id: u.id, name: u.name, frames: u.frames });
    walkerFrame = 0; drawWalker(); renderChars();
    $("#charMsg").textContent = "두 장이 번갈아 움직여요";
  } catch (err) { $("#charMsg").textContent = err.message === "big" ? "그림 한 장은 5MB 이하로 올려주세요" : "이 파일은 그림으로 읽을 수 없어요"; }
};
$("#charFile").onchange = async (e) => {
  const files = [...e.target.files].slice(0, 2); e.target.value = "";
  if (!files.length) return;
  if (files.some((f) => f.size > 5 * 1024 * 1024)) { $("#charMsg").textContent = "그림 한 장은 5MB 이하로 올려주세요"; return; }
  files.sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }));   // 1번 → 2번 순서
  try {
    const frames = await Promise.all(files.map(async (f) => ({ data: await f.arrayBuffer(), type: f.type || "image/png" })));
    const urls = frames.map((f) => URL.createObjectURL(new Blob([f.data], { type: f.type })));
    await new Promise((res, rej) => { const i = new Image(); i.onload = res; i.onerror = rej; i.src = urls[0]; });   // 그림인지 확인
    const id = Date.now().toString(36);
    const name = files[0].name.replace(/\.[^.]+$/, "").replace(/[_-]?\d+$/, "") || "내 캐릭터";
    await cPut({ id, name, frames });
    userChars.push({ id, name, frames, urls });
    state.character = "user:" + id; save(); walkerFrame = 0; drawWalker(); renderChars();
    $("#charMsg").textContent = files.length > 1 ? "두 장이 번갈아 움직여요" : "올렸어요! '움직임 컷 추가'로 2번째 그림을 넣을 수 있어요";
  } catch { $("#charMsg").textContent = "이 파일은 그림으로 읽을 수 없어요"; }
};

/* ═════════ 말풍선 ═════════ */
let bubbleUntil = 0;
function say(text, sec = 8) { $("#bubble").textContent = text; $("#bubble").hidden = false; bubbleUntil = Date.now() + sec * 1000; placeBubble(); }
function placeBubble() {
  if (Date.now() > bubbleUntil) { $("#bubble").hidden = true; return; }
  const p = parseFloat($("#walker").dataset.p) || 0, b = $("#bubble");
  if (p > 55) { b.style.left = ""; b.style.right = `calc(${100 - p}% + 30px)`; }
  else { b.style.right = ""; b.style.left = `calc(${p}% + 30px)`; }
}

/* ═════════ 메인 카드 (1초마다) ═════════ */
function hm(min) {
  const h = Math.floor(min / 60), m = Math.floor(min % 60);
  return `${h}<small>시간</small>${String(m).padStart(2, "0")}<small>분</small>`;
}
function tick() {
  const now = new Date(), s = state.settings, c = dayCalc(now, now), st = c.st;
  const daily = Wage.dailyMinutes(c.eff);
  const pay = Wage.daysToPayday(Number(s.payday) || 25, now);
  const payTxt = pay === 0 ? "월급날 오늘!" : `월급날 D-${pay}`;
  let label, big, p;
  if (c.otRun) {
    label = `야근 중 · ${c.ot.from}부터`; big = hm(c.otMin); p = 100;
  } else if (st.phase === "leave") {
    label = "오늘은 연차"; big = "푹 쉬세요"; p = 0;
  } else {
    const leaveTag = c.leave === "am" ? "오전 반차 · " : c.leave === "pm" ? "오후 반차 · " : "";
    label = leaveTag + { before: "출근까지", work: "퇴근까지", lunch: "퇴근까지", done: "오늘 근무 끝", off: "오늘은 쉬는 날" }[st.phase];
    big = st.phase === "before" ? hm(st.toStart) : st.phase === "done" ? (c.otMin ? `퇴근!<small>야근 ${Math.floor(c.otMin / 60)}시간 ${Math.floor(c.otMin % 60)}분</small>` : "퇴근!")
        : st.phase === "off" ? (pay === 0 ? "월급날!" : `D-${pay}<small>월급날까지</small>`) : hm(st.toEnd);
    const worked = Wage.workedMinutes(c.eff, now);
    p = st.phase === "done" ? 100 : st.phase === "work" || st.phase === "lunch" ? Math.min(100, (worked / (daily || 1)) * 100) : 0;
  }
  $("#phase").textContent = label;
  $("#remain").innerHTML = big;
  $("#trackFill").style.width = p + "%";
  $("#walker").dataset.p = p;
  $("#walker").style.left = `clamp(26px, ${p}%, calc(100% - 26px))`;   // 양 끝에서 잘리지 않게
  $("#walker").classList.toggle("step", st.phase === "work" || c.otRun);
  $("#card").classList.toggle("ot", c.otRun);
  $("#earnCap").textContent = !s.salary ? "설정에서 월급을 넣어주세요"
    : c.otMin ? `오늘 번 돈 · 야근 수당 ×${s.otRate} +${comma(c.otPay)}`
    : `오늘 번 돈 · 시급 ${comma(c.hourly)} · ${payTxt}`;
  $("#earned").textContent = won(c.total);
  $("#gaugeFill").style.width = p + "%";
  $("#gaugePct").textContent = Math.floor(p) + "%";

  // 야근 버튼: 근무 끝난 뒤(오늘이 근무일, 연차 아님)에만
  const canOt = st.phase === "done" && c.leave !== "full";
  const ob = $("#otBtn");
  ob.hidden = !(canOt || c.otRun);
  ob.textContent = c.otRun ? "야근 끝" : c.ot ? "야근 이어서" : "야근 시작";
  ob.classList.toggle("run", c.otRun);
  document.querySelector(".gauge").hidden = !ob.hidden;   // 퇴근 후엔 진행률 대신 야근 버튼

  renderCardGoal(now);
  checkAlerts(now);
  placeBubble();
  if (!$("#p-goal").hidden) renderGoalsLive();
}
$("#otBtn").onclick = () => {
  const now = new Date(), key = ymd(now), c = dayCalc(now, now);
  if (c.otRun) { state.ot[key].to = hhmm(nowMin(now)); say(`야근 ${Math.floor(c.otMin / 60)}시간 ${Math.floor(c.otMin % 60)}분, 수고했어요`, 6); }
  else if (c.ot) { state.ot[key].to = null; }
  else { state.ot[key] = { from: c.eff.end, to: null }; say(`${c.eff.end}부터 야근 수당이 쌓여요`, 5); }
  save(); tick();
};
setInterval(tick, 1000);

/* ═════════ 1. 일정 알림 ═════════ */
// "10:00 회의", "10시 회의", "10시30분 회의", "1030 회의" 처럼 줄 맨 앞의 시간을 읽어요
function parseSchedule(text) {
  const out = [];
  (text || "").split("\n").forEach((line) => {
    const m = line.trim().match(/^(\d{1,2})(?:[:시.]\s*(\d{1,2})?\s*분?|(\d{2}))\s*(.*)$/);
    if (!m) return;
    const h = +m[1], mi = +(m[2] || m[3] || 0);
    if (h > 23 || mi > 59) return;
    out.push({ min: h * 60 + mi, time: hhmm(h * 60 + mi), title: (m[4] || "일정").trim() || "일정" });
  });
  return out;
}
function checkAlerts(now) {
  const lead = Number(state.settings.alertMin) || 0;
  if (!lead) return;
  const key = ymd(now), cur = nowMin(now);
  parseSchedule(state.notes[key]).forEach((ev) => {
    const id = `${key} ${ev.time} ${ev.title}`;
    if (state.alerted[id]) return;
    if (cur >= ev.min - lead && cur < ev.min) {
      state.alerted[id] = 1; save();
      const left = Math.ceil(ev.min - cur);
      say(`${left}분 뒤 ${ev.title}`, 60);
      try { new Notification("업무메이트", { body: `${ev.time} ${ev.title} (${left}분 전)`, silent: false }); } catch {}
    }
  });
  // 지난 알림 기록 정리 (7일 지난 것)
  const old = ymd(new Date(now.getTime() - 7 * 86400000));
  for (const k of Object.keys(state.alerted)) if (k.slice(0, 10) < old) delete state.alerted[k];
}

/* ═════════ 카드 출근·퇴근 시간 직접 수정 ═════════ */
function normTime(v) {
  const d = String(v).replace(/[^0-9]/g, "");
  if (!d) return null;
  let h, m;
  if (d.length <= 2) { h = +d; m = 0; } else { h = +d.slice(0, d.length - 2); m = +d.slice(-2); }
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function syncTimes() { $("#tStart").value = state.settings.start; $("#tEnd").value = state.settings.end; }
["start", "end"].forEach((k) => {
  const el = $(k === "start" ? "#tStart" : "#tEnd");
  el.onfocus = () => el.select();
  el.onkeydown = (e) => { if (e.key === "Enter") el.blur(); if (e.key === "Escape") { syncTimes(); el.blur(); } };
  el.onchange = el.onblur = () => { const t = normTime(el.value); if (t) { state.settings[k] = t; save(); tick(); } syncTimes(); };
});

/* ═════════ 탭 ═════════ */
const TABS = ["calendar", "memo", "todo", "goal"];
function setTab(tab) {
  if (!TABS.includes(tab)) tab = "calendar";
  state.tab = tab; save();
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  TABS.forEach((t) => ($("#p-" + t).hidden = t !== tab));
  if (tab === "goal") renderGoals();
}
document.querySelectorAll("#tabs button").forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));

/* ═════════ 캘린더 + 5. 연차·반차 ═════════ */
let view = new Date(); view.setDate(1);
let selected = ymd(new Date());
const LEAVE_VAL = { full: 1, am: 0.5, pm: 0.5 };
const LEAVE_TAG = { full: "연", am: "오전", pm: "오후" };
function leaveUsed(year) {
  return Object.entries(state.leave).reduce((s, [k, v]) => s + (k.startsWith(year + "-") ? LEAVE_VAL[v] || 0 : 0), 0);
}
function renderCal() {
  const y = view.getFullYear(), m = view.getMonth();
  $("#calTitle").textContent = `${y}. ${m + 1}`;
  const used = leaveUsed(new Date(selected).getFullYear()), total = Number(state.settings.leaveTotal) || 0;
  $("#leaveLeft").textContent = `남은 연차 ${(total - used).toFixed(1).replace(".0", "")}일`;
  const g = $("#calGrid"); g.innerHTML = "";
  DOW.split("").forEach((d) => g.insertAdjacentHTML("beforeend", `<div class="dow">${d}</div>`));
  const start = new Date(y, m, 1 - new Date(y, m, 1).getDay()), today = ymd(new Date());
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (i >= 35 && d.getMonth() !== m) break;
    const k = ymd(d), el = document.createElement("div"), lv = state.leave[k];
    el.className = "d" + (d.getMonth() !== m ? " other" : "") + (k === today ? " today" : "") +
      (k === selected ? " sel" : "") + (state.notes[k] ? " has" : "") + (lv ? " leave" : "");
    if (lv) el.dataset.l = LEAVE_TAG[lv];
    el.innerHTML = `<span>${d.getDate()}</span>`;
    el.onclick = () => { selected = k; renderCal(); };
    g.appendChild(el);
  }
  const sd = new Date(selected + "T00:00");
  $("#noteDate").textContent = `${sd.getMonth() + 1}월 ${sd.getDate()}일 (${DOW[sd.getDay()]})`;
  $("#dayNote").value = state.notes[selected] || "";
  document.querySelectorAll(".leaveBtns button").forEach((b) => b.classList.toggle("on", state.leave[selected] === b.dataset.leave));
}
document.querySelectorAll(".leaveBtns button").forEach((b) => (b.onclick = () => {
  const v = b.dataset.leave;
  if (state.leave[selected] === v) delete state.leave[selected]; else state.leave[selected] = v;
  save(); renderCal(); tick();
}));
$("#prevM").onclick = () => { view.setMonth(view.getMonth() - 1); renderCal(); };
$("#nextM").onclick = () => { view.setMonth(view.getMonth() + 1); renderCal(); };
$("#dayNote").oninput = (e) => {
  const v = e.target.value;
  if (v.trim()) state.notes[selected] = v; else delete state.notes[selected];
  save(); document.querySelector("#calGrid .d.sel")?.classList.toggle("has", !!v.trim());
};

/* ═════════ 메모 · 할 일 ═════════ */
$("#memo").value = state.memo;
$("#memo").oninput = (e) => { state.memo = e.target.value; save(); };
function renderTodos() {
  const ul = $("#todoList"); ul.innerHTML = "";
  state.todos.forEach((t, i) => {
    const li = document.createElement("li");
    li.className = t.done ? "done" : "";
    li.innerHTML = `<button class="bx"></button><span></span><button class="del">삭제</button>`;
    li.querySelector("span").textContent = t.text;
    li.querySelector(".bx").onclick = () => {
      t.done = !t.done; save(); renderTodos();
      if (state.todos.every((x) => x.done)) say("오늘 할 일 끝! 최고예요", 6);
    };
    li.querySelector(".del").onclick = () => { state.todos.splice(i, 1); save(); renderTodos(); };
    ul.appendChild(li);
  });
  const done = state.todos.filter((t) => t.done).length;
  $("#todoCount").textContent = state.todos.length ? (done === state.todos.length ? "오늘 할 일 끝!" : `${done} / ${state.todos.length}`) : "";
}
$("#todoForm").onsubmit = (e) => {
  e.preventDefault();
  const v = $("#todoInput").value.trim(); if (!v) return;
  state.todos.push({ text: v, done: false }); save(); $("#todoInput").value = ""; renderTodos();
};

/* ═════════ 8. 목표 (갖고 싶은 것) ═════════ */
// 목표를 만든 날부터 오늘까지 번 돈(야근 포함, 연차 제외)이 쌓여요
function earnedSince(fromKey, now) {
  let sum = 0;
  const d = new Date(fromKey + "T00:00"), todayKey = ymd(now);
  for (let i = 0; i < 800 && ymd(d) < todayKey; i++) {
    const end = new Date(d); end.setHours(23, 59, 59);
    sum += dayCalc(d, end).total;
    d.setDate(d.getDate() + 1);
  }
  return sum + dayCalc(now, now).total;
}
// 남은 금액을 채우려면 앞으로 며칠 더 일해야 하는지 (근무일 기준)
function workdaysNeeded(remain, now) {
  if (remain <= 0) return 0;
  const d = new Date(now); let n = 0, left = remain;
  const today = dayCalc(now, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59));
  left -= Math.max(0, today.dailyPay - dayCalc(now, now).st.earned);   // 오늘 남은 근무분
  if (left <= 0) return 0;
  for (let i = 0; i < 2000; i++) {
    d.setDate(d.getDate() + 1);
    if (!state.settings.workdays.includes(d.getDay()) || state.leave[ymd(d)] === "full") continue;
    const pay = Wage.hourlyWage(state.settings, d) * Wage.dailyMinutes(state.settings) / 60;
    if (pay <= 0) return Infinity;
    n++; left -= pay;
    if (left <= 0) return n;
  }
  return Infinity;
}
let goalCache = "";
function renderGoalsLive() {
  // 1초마다 숫자만 바뀌므로, 바뀐 내용이 있을 때만 다시 그림
  const now = new Date(), today = dayCalc(now, now).total;
  const sig = state.goals.map((g) => Math.floor(earnedSince(g.since, now))).join(",") + "|" + Math.floor(today);
  if (sig !== goalCache) renderGoals();
}
function renderGoals() {
  const now = new Date(), today = dayCalc(now, now).total;
  const first = state.goals.find((g) => earnedSince(g.since, now) < g.price);
  $("#goalToday").innerHTML = first
    ? `오늘 번 ${won(today)} = <b>${escapeHtml(first.name)}</b>의 ${((today / first.price) * 100).toFixed(1)}%`
    : state.goals.length ? "목표를 모두 채웠어요!" : "갖고 싶은 것과 금액을 적으면 언제 살 수 있는지 계산해 드려요.";
  const ul = $("#goalList"); ul.innerHTML = "";
  const sigParts = [];
  state.goals.forEach((g, i) => {
    const got = earnedSince(g.since, now);
    sigParts.push(Math.floor(got));
    const pct = Math.min(100, (got / g.price) * 100);
    const need = workdaysNeeded(g.price - got, now);
    const when = pct >= 100 ? "달성! 사러 가요" : need === 0 ? "오늘 퇴근하면 달성" : need === Infinity ? "월급을 설정해 주세요" : `앞으로 ${need}일 근무`;
    const li = document.createElement("li");
    li.innerHTML = `<div class="gr"><span class="gn"></span><span class="cap">${won(g.price)}</span></div>
      <div class="gbar"><i style="width:${pct}%"></i></div>
      <div class="gr"><span class="cap">${won(got)} · ${Math.floor(pct)}%</span><span class="cap">${when}</span>
      <button class="del">삭제</button></div>`;
    li.querySelector(".gn").textContent = g.name;
    li.querySelector(".del").onclick = () => { state.goals.splice(i, 1); save(); renderGoals(); cgStamp = ""; tick(); };
    ul.appendChild(li);
  });
  goalCache = sigParts.join(",") + "|" + Math.floor(today);
}
function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
commaInput($("#goalPrice"));
$("#goalForm").onsubmit = (e) => {
  e.preventDefault();
  const name = $("#goalName").value.trim(), price = Number($("#goalPrice").value.replace(/[^0-9]/g, ""));
  if (!name || !price) { say("이름과 금액을 적어주세요", 3); return; }
  state.goals.push({ name, price, since: ymd(new Date()) }); save();
  $("#goalName").value = ""; $("#goalPrice").value = ""; renderGoals(); cgStamp = ""; tick();
};

// 카드 오른쪽 위: 아직 못 채운 첫 번째 목표 (1분마다 다시 계산)
let cgStamp = "";
function renderCardGoal(now) {
  const stamp = `${state.goals.map((g) => g.name + g.price + g.since).join("|")}|${now.getHours()}:${now.getMinutes()}|${Math.floor(dayCalc(now, now).total / 1000)}`;
  if (stamp === cgStamp) return; cgStamp = stamp;
  const box = $("#cardGoal");
  if (!state.goals.length) { box.hidden = true; return; }
  const list = state.goals.map((g) => ({ g, got: earnedSince(g.since, now) }));
  const cur = list.find((x) => x.got < x.g.price);
  box.hidden = false;
  if (!cur) { $("#cgName").textContent = "목표 달성!"; $("#cgFill").style.width = "100%"; $("#cgInfo").textContent = "사러 가요"; return; }
  const pct = Math.min(100, (cur.got / cur.g.price) * 100), need = workdaysNeeded(cur.g.price - cur.got, now);
  $("#cgName").textContent = cur.g.name;
  $("#cgFill").style.width = pct + "%";
  $("#cgInfo").textContent = `${Math.floor(pct)}% · ` + (need === 0 ? "오늘 퇴근하면!" : need === Infinity ? "월급 설정 필요" : `${need}일 남음`);
}
$("#cardGoal").onclick = () => { if (document.body.classList.contains("folded")) $("#btnFold").click(); setTab("goal"); };

/* ═════════ 설정 ═════════ */
let draftDays = [], draftAlert = 10, draftOt = 1.5;
function pills(box, opts, cur, onPick) {
  box.innerHTML = "";
  opts.forEach(([v, label]) => {
    const b = document.createElement("button");
    b.textContent = label; b.className = v === cur ? "on" : "";
    b.onclick = () => { onPick(v); pills(box, opts, v, onPick); preview(); };
    box.appendChild(b);
  });
}
function readForm() {
  const t = (id, d) => normTime($(id).value) || d;
  return Object.assign({}, state.settings, {
    salary: Number($("#sSalary").value.replace(/[^0-9]/g, "")) || 0, start: t("#sStart", "09:00"), end: t("#sEnd", "18:00"),
    lunchStart: t("#sLunchS", "12:00"), lunchEnd: t("#sLunchE", "13:00"), workdays: draftDays.slice(),
    payday: Number($("#sPayday").value) || 25, leaveTotal: Number($("#sLeave").value) || 0,
    alertMin: draftAlert, otRate: draftOt });
}
function preview() {
  const s = readForm(), st = Wage.status(s, new Date());
  $("#calcPreview").innerHTML = `이번 달 근무일 ${st.workdays}일 × 하루 ${st.dailyHours.toFixed(1)}시간<br>` +
    `→ 시급 ${won(st.hourly)} · 일급 ${won(st.hourly * st.dailyHours)}<br>` +
    `야근 1시간 = ${won(st.hourly * s.otRate)}`;
}
function openSettings() {
  const s = state.settings;
  $("#sSalary").value = s.salary ? Number(s.salary).toLocaleString("ko-KR") : ""; $("#sStart").value = s.start; $("#sEnd").value = s.end;
  $("#sLunchS").value = s.lunchStart; $("#sLunchE").value = s.lunchEnd; $("#sPayday").value = s.payday; $("#sLeave").value = s.leaveTotal;
  draftDays = s.workdays.slice(); draftAlert = Number(s.alertMin); draftOt = Number(s.otRate);
  const box = $("#sDays"); box.innerHTML = "";
  [1, 2, 3, 4, 5, 6, 0].forEach((d) => {
    const b = document.createElement("button");
    b.textContent = DOW[d]; b.className = draftDays.includes(d) ? "on" : "";
    b.onclick = () => { draftDays = draftDays.includes(d) ? draftDays.filter((x) => x !== d) : [...draftDays, d]; b.classList.toggle("on"); preview(); };
    box.appendChild(b);
  });
  pills($("#sAlert"), [[0, "끔"], [5, "5분 전"], [10, "10분 전"], [30, "30분 전"]], draftAlert, (v) => (draftAlert = v));
  pills($("#sOt"), [[1, "1배"], [1.5, "1.5배"], [2, "2배"]], draftOt, (v) => (draftOt = v));
  renderChars(); $("#charMsg").textContent = ""; $("#help").hidden = true; $("#btnHelp").classList.remove("on");
  preview(); $("#colors").hidden = true; $("#settings").hidden = false;
}
document.querySelectorAll("#settings input").forEach((i) => (i.oninput = preview));
// 월급: 입력하는 대로 쉼표 자동 (커서 위치 유지)
function commaInput(el, after) {
  el.addEventListener("input", () => {
    const before = el.value, pos = el.selectionStart ?? before.length;
    const digitsLeft = before.slice(0, pos).replace(/[^0-9]/g, "").length;
    const n = before.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "");
    el.value = n ? Number(n).toLocaleString("ko-KR") : "";
    let i = 0, seen = 0;
    while (i < el.value.length && seen < digitsLeft) { if (/\d/.test(el.value[i])) seen++; i++; }
    try { el.setSelectionRange(i, i); } catch {}
    after && after();
  });
}
$("#sSalary").oninput = null;
commaInput($("#sSalary"), preview);
$("#btnSettings").onclick = () => ($("#settings").hidden ? openSettings() : ($("#settings").hidden = true));
$("#sCancel").onclick = () => ($("#settings").hidden = true);
$("#sSave").onclick = () => {
  state.settings = readForm(); save(); syncTimes(); renderCal(); tick(); $("#settings").hidden = true;
  if (state.settings.alertMin && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
};

/* ═════════ 글꼴 (기본 + 내 TTF) ═════════ */
// 올린 폰트는 IndexedDB에 보관 (용량 제한이 넉넉함)
const DB = new Promise((res, rej) => {
  const r = indexedDB.open("workmate-fonts", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("fonts", { keyPath: "id" });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const dbAll = async () => { const db = await DB; return new Promise((res) => { const q = db.transaction("fonts").objectStore("fonts").getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); };
const dbPut = async (v) => { const db = await DB; return new Promise((res, rej) => { const t = db.transaction("fonts", "readwrite"); t.objectStore("fonts").put(v); t.oncomplete = res; t.onerror = () => rej(t.error); }); };
const dbDel = async (id) => { const db = await DB; return new Promise((res) => { const t = db.transaction("fonts", "readwrite"); t.objectStore("fonts").delete(id); t.oncomplete = res; }); };
let userFonts = [];
async function loadUserFonts() {
  try { userFonts = await dbAll(); } catch { userFonts = []; }
  for (const f of userFonts) {
    try { const ff = new FontFace("UF_" + f.id, f.data); await ff.load(); document.fonts.add(ff); } catch { f.broken = true; }
  }
}
function fontStack(id) {
  if (id && id.startsWith("user:")) return `"UF_${id.slice(5)}"`;
  return (FONTS.find((f) => f[0] === id) || FONTS[0])[2];
}
function applyFont() { document.documentElement.style.setProperty("--font", fontStack(state.font)); }
function renderFonts() {
  const sel = $("#fontSel"); sel.innerHTML = "";
  const g1 = document.createElement("optgroup"); g1.label = "기본 글꼴";
  FONTS.forEach(([id, name]) => g1.appendChild(new Option(name, id)));
  sel.appendChild(g1);
  if (userFonts.length) {
    const g2 = document.createElement("optgroup"); g2.label = "내가 올린 글꼴";
    userFonts.forEach((f) => g2.appendChild(new Option(f.name + (f.broken ? " (읽을 수 없음)" : ""), "user:" + f.id)));
    sel.appendChild(g2);
  }
  sel.value = state.font;
  const isUser = state.font.startsWith("user:");
  $("#fontMsg").innerHTML = isUser ? `<button id="fontDel" class="cap">이 글꼴 삭제</button>` : "";
  if (isUser) $("#fontDel").onclick = async () => {
    await dbDel(state.font.slice(5)); userFonts = userFonts.filter((f) => "user:" + f.id !== state.font);
    state.font = "corncorn"; save(); applyFont(); renderFonts();
  };
}
$("#fontSel").onchange = (e) => { state.font = e.target.value; save(); applyFont(); renderFonts(); };
$("#fontFile").onchange = async (e) => {
  const file = e.target.files[0]; e.target.value = "";
  if (!file) return;
  if (file.size > 30 * 1024 * 1024) { $("#fontMsg").textContent = "30MB 이하 글꼴만 올릴 수 있어요"; return; }
  try {
    const data = await file.arrayBuffer();
    const id = Date.now().toString(36);
    const ff = new FontFace("UF_" + id, data); await ff.load(); document.fonts.add(ff);   // 깨진 파일이면 여기서 실패
    const name = file.name.replace(/\.(ttf|otf|woff2?)$/i, "");
    await dbPut({ id, name, data });
    userFonts.push({ id, name, data });
    state.font = "user:" + id; save(); applyFont(); renderFonts();
  } catch { $("#fontMsg").textContent = "이 파일은 글꼴로 읽을 수 없어요 (TTF·OTF 파일인지 확인해 주세요)"; }
};

/* ═════════ 색상 ═════════ */
let cTarget = "acc";
function currentOf(k) { const t = colors(); return k === "card" ? (state.custom.card || t.g1) : t[k]; }
function renderColors() {
  const P = $("#cPresets"); P.innerHTML = "";
  Object.entries(THEMES).forEach(([k, t]) => {
    const b = document.createElement("button");
    b.className = state.theme === k ? "on" : "";
    b.innerHTML = `<div class="sw"><i style="background:${t.bg}"></i><i style="background:${t.g1}"></i><i style="background:${t.acc}"></i></div>${t.name}`;
    b.onclick = () => { state.theme = k; state.custom = {}; save(); applyTheme(); renderColors(); };
    P.appendChild(b);
  });
  const T = $("#cTargets"); T.innerHTML = "";
  TARGETS.forEach(([k, name]) => {
    const b = document.createElement("button");
    b.className = k === cTarget ? "on" : "";
    b.innerHTML = `<i style="background:${currentOf(k)}"></i>${name}`;
    b.onclick = () => { cTarget = k; renderColors(); };
    T.appendChild(b);
  });
  const G = $("#cChart"); G.innerHTML = "";
  const cur = String(currentOf(cTarget)).toLowerCase();
  CHART.forEach((hex) => {
    const b = document.createElement("button");
    b.style.background = hex; b.title = hex; b.className = cur === hex ? "on" : "";
    b.onclick = () => setColor(hex);
    G.appendChild(b);
  });
  if (/^#[0-9a-f]{6}$/i.test(cur)) $("#cPick").value = cur;
  $("#cHex").textContent = /^#/.test(cur) ? cur.toUpperCase() : "";
  renderFonts();
}
function setColor(hex) { state.custom[cTarget] = hex; save(); applyTheme(); renderColors(); }
$("#cPick").oninput = (e) => setColor(e.target.value);
$("#btnColors").onclick = () => {
  $("#settings").hidden = true; $("#help").hidden = true; $("#btnHelp").classList.remove("on");
  if ($("#colors").hidden) { renderColors(); $("#colors").hidden = false; } else $("#colors").hidden = true;
};
$("#cDone").onclick = () => ($("#colors").hidden = true);
$("#cReset").onclick = () => { state.custom = {}; save(); applyTheme(); renderColors(); };
function toggleDark() { state.dark = !state.dark; save(); applyTheme(); if (!$("#colors").hidden) renderColors(); }
$("#btnDark").onclick = toggleDark;
$("#darkSwitch").onclick = toggleDark;

/* ═════════ 홈 (메인 화면으로) ═════════ */
$("#btnHome").onclick = () => {
  closeSheets(); $("#btnHelp").classList.remove("on");
  if (document.body.classList.contains("folded")) $("#btnFold").click();
  view = new Date(); view.setDate(1); selected = ymd(new Date());
  setTab("calendar"); renderCal(); tick();
};

/* ═════════ 사용법 ═════════ */
function closeSheets(except) { ["settings", "colors", "help"].forEach((id) => { if (id !== except) $("#" + id).hidden = true; }); }
$("#btnHelp").onclick = () => { const h = $("#help"); closeSheets("help"); h.hidden = !h.hidden; $("#btnHelp").classList.toggle("on", !h.hidden); };
$("#hDone").onclick = () => { $("#help").hidden = true; $("#btnHelp").classList.remove("on"); };
// 처음 실행할 때 한 번 사용법 보여주기
if (!state.seenHelp) { state.seenHelp = true; save(); setTimeout(() => $("#btnHelp").click(), 300); }

/* ═════════ 창 버튼 ═════════ */
$("#btnClose").onclick = () => (bridge.close ? bridge.close() : (applyMode("tab"), updateTab()));
$("#btnPin").onclick = () => { state.pinned = !state.pinned; save(); $("#btnPin").classList.toggle("on", state.pinned); bridge.setPinned?.(state.pinned); };
$("#btnFold").onclick = () => {
  const folded = document.body.classList.toggle("folded");
  $("#btnFold").textContent = folded ? "펼치기" : "접기";
  bridge.setFolded?.(folded);
};

/* ═════════ 화면 끝 넣기 · 자동 실행 ═════════ */
$("#edgeTab").onclick = () => (bridge.open ? bridge.open() : applyMode(document.body.dataset.last || "full"));
function applyMode(m) {
  if (m !== "tab") document.body.dataset.last = m;
  document.body.classList.toggle("tab", m === "tab");
  document.body.classList.toggle("folded", m === "fold");
  $("#btnFold").textContent = m === "fold" ? "펼치기" : "접기";
}
bridge.onMode?.(applyMode);
bridge.getMode?.().then(applyMode);
function renderAuto(on) { if (bridge.setAutoStart) pills($("#sAuto"), [[1, "켜기"], [0, "끄기"]], on ? 1 : 0, (v) => bridge.setAutoStart(!!v)); }
if (bridge.getAutoStart) { bridge.getAutoStart().then(renderAuto); bridge.onAutoStart?.(renderAuto); } else $("#autoRow").hidden = true;
// 탭에는 "퇴근까지" + "371분"처럼 남은 분으로
function updateTab() {
  const ph = $("#phase").textContent.split("·").pop().trim();   // "점심시간 · 퇴근까지" → "퇴근까지"
  const t = $("#remain").textContent;
  const h = (t.match(/(\d+)\s*시간/) || [])[1], m = (t.match(/(\d+)\s*분/) || [])[1];
  const time = h || m ? `${(+h || 0) * 60 + (+m || 0)}분` : t.trim();
  $("#etTime").innerHTML = `<b>${ph}</b><span>${time}</span>`;
}
setInterval(() => { if (document.body.classList.contains("tab")) updateTab(); }, 1000);
bridge.onMode?.((m) => m === "tab" && updateTab());

/* ═════════ 시작 ═════════ */
$("#btnPin").classList.toggle("on", state.pinned); bridge.setPinned?.(state.pinned);
applyFont(); applyTheme(); syncTimes(); setTab(state.tab); renderCal(); renderTodos(); tick();
loadUserFonts().then(() => { applyFont(); renderFonts(); });
Promise.all([loadPackChars(), loadUserChars()]).then(() => { drawWalker(); if (!$("#settings").hidden) renderChars(); });
