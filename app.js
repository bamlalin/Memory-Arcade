// ============================================================================
// Constants & State
// ============================================================================
const THEMES = {
  pink: "#F6C5D0",
  latte: "#DFC7B2",
  matcha: "#CFE3C8",
  butter: "#F7E3A1",
};

const COLOR_OPTIONS = [
  { key: "pink", label: "ชมพู", hex: "#F6C5D0" },
  { key: "butter", label: "เหลืองเนย", hex: "#F7E3A1" },
  { key: "matcha", label: "มัทฉะ", hex: "#CFE3C8" },
  { key: "latte", label: "ลาเต้", hex: "#DFC7B2" },
];

const EMOJI_OPTIONS = ["🧸", "💌", "🐰", "🎟️", "🌸", "💖", "🍵", "✨"];

const DEFAULT_ITEMS = [
  {
    emoji: "🧸",
    color: "pink",
    title: "กอดอุ่นๆ หนึ่งที",
    msg: "ขอบคุณที่อยู่ข้างๆ กันเสมอนะ วันไหนเหนื่อยๆ แวะมากอดกันได้เลย 🤍",
  },
  {
    emoji: "💌",
    color: "butter",
    title: "คูปองตามใจ 1 วัน",
    msg: "สิทธิ์พิเศษ: เลือกร้านอร่อยที่อยากกินได้ 1 มื้อ เดี๋ยวพาไปเลี้ยงเองนะ!",
  },
  {
    emoji: "🐰",
    color: "matcha",
    title: "คนเก่งของเค้า",
    msg: "ช่วงนี้เก่งมากๆ แล้วนะ อย่ากดดันตัวเองเกินไป พักผ่อนเยอะๆ ด้วยนะเป็นห่วง",
  },
];

const PRESETS = {
  claw: {
    type: "claw",
    theme: "pink",
    title: "ตู้คีบความทรงจำ",
    items: DEFAULT_ITEMS.map((x) => ({ ...x })),
  },
  gashapon: {
    type: "gashapon",
    theme: "butter",
    title: "ตู้กาชาปองโมเมนต์",
    items: [
      {
        emoji: "💖",
        color: "pink",
        title: "คิดถึงนะ",
        msg: "ส่งพลังบวกให้แบบเต็มหลอด อย่าลืมดูแลตัวเองด้วย",
      },
      {
        emoji: "🎟️",
        color: "butter",
        title: "คูปองชานม 1 แก้ว",
        msg: "แคปหน้านี้มาแลกชานมหรือขนมแก้วโปรดได้เลย ฟรี! ไม่มีวันหมดอายุ",
      },
      {
        emoji: "🍵",
        color: "matcha",
        title: "มัทฉะซักแก้ว",
        msg: "วางงานสัก 5 นาที แล้วค่อยกลับมาลุยต่อนะ",
      },
      {
        emoji: "✨",
        color: "latte",
        title: "แคปซูลแรร์",
        msg: "วันนี้โชคดีเป็นพิเศษ ขอให้เจอแต่เรื่องดีๆ",
      },
    ],
  },
};

let soundOn = true;
let audioCtx = null;
let activeData = null;

let createType = "claw";
let createTheme = "pink";
let createItems = DEFAULT_ITEMS.map((x) => ({ ...x }));

let clawX = 0.5;
let moveDir = 0;
let rafId = null;
let clawBusy = false;
let caughtSet = new Set();
let tokenPositions = [];
let liftedToken = null;

let gachaBusy = false;
let foundSet = new Set();

let pendingModalTimer = null;
let capsulePopping = false;
let pendingPrizeStage = null;

let typewriterTimer = null;
let msgFadeTimer = null;
let activeCouponItem = null;
let isTypingCoupon = false;

// ============================================================================
// Audio & Navigation
// ============================================================================
function tone(freq, dur = 0.08, type = "triangle") {
  if (!soundOn) return;
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.08, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + dur);
  } catch (_) {}
}

function toggleSound() {
  soundOn = !soundOn;
  document.getElementById("sound-toggle").textContent = soundOn ? "🔊" : "🔇";
}

function applyCabinetTheme(themeKey) {
  document.documentElement.style.setProperty(
    "--cabinet-theme",
    THEMES[themeKey] || THEMES.pink,
  );
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === themeKey);
  });
}

function showView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById("view-" + name).classList.add("active");
  const subnav = document.getElementById("subnav");
  subnav.style.display = name === "home" ? "none" : "flex";
  document.getElementById("subnav-caption").textContent =
    name === "create" ? "✨ สร้างลิงก์ส่งต่อ" : "🎀 Memory Arcade";
}

function startMachine(data) {
  activeData = JSON.parse(JSON.stringify(data));
  applyCabinetTheme(activeData.theme || "pink");
  if (activeData.type === "claw") {
    initClaw();
    showView("claw");
  } else {
    initGacha();
    showView("gashapon");
  }
}

function resetCurrentMachine() {
  if (activeData) startMachine(activeData);
}

// ============================================================================
// Create Form & Share Encoding
// ============================================================================
function getLimits() {
  return createType === "claw" ? { min: 1, max: 3 } : { min: 3, max: 5 };
}

function openCreate(presetType = "claw") {
  createType = presetType;
  createTheme = presetType === "claw" ? "pink" : "butter";
  document.getElementById("f-title").value =
    presetType === "claw" ? "ตู้คีบความทรงจำ" : "ตู้กาชาปองโมเมนต์";
  createItems = JSON.parse(JSON.stringify(PRESETS[presetType].items));
  syncCreateControls();
  renderGiftCards();
  document.getElementById("share-box").style.display = "none";
  showView("create");
}

function setCreateType(type) {
  syncItemsFromDom();
  createType = type;
  const { min, max } = getLimits();
  while (createItems.length < min) {
    createItems.push({
      emoji: "🌸",
      color: "latte",
      title: "คนเก่งของเค้า",
      msg: "ส่งกำลังใจให้เสมอนะ",
    });
  }
  if (createItems.length > max) createItems = createItems.slice(0, max);
  syncCreateControls();
  renderGiftCards();
}

function setTheme(themeKey) {
  createTheme = themeKey;
  applyCabinetTheme(themeKey);
}

function syncCreateControls() {
  document.getElementById("type-claw").classList.toggle("active", createType === "claw");
  document.getElementById("type-gashapon").classList.toggle("active", createType === "gashapon");
  applyCabinetTheme(createTheme);
  const { max } = getLimits();
  document.getElementById("items-count-label").textContent =
    `4. รายการของขวัญ (${createItems.length}/${max})`;
  document.getElementById("btn-add-item").disabled = createItems.length >= max;
}

function syncItemsFromDom() {
  const cards = Array.from(document.querySelectorAll(".gift-card"));
  if (!cards.length) return;
  createItems = cards.map((card) => ({
    emoji: card.querySelector(".g-emoji").value,
    color: card.querySelector(".g-color").value,
    title: card.querySelector(".g-title").value,
    msg: card.querySelector(".g-msg").value,
  }));
}

function renderGiftCards() {
  const wrap = document.getElementById("f-items");
  const { min, max } = getLimits();
  wrap.innerHTML = "";
  createItems.forEach((item, idx) => {
    const div = document.createElement("div");
    div.className = "gift-card";
    const emojiOpts = EMOJI_OPTIONS.map(
      (e) => `<option value="${e}" ${item.emoji === e ? "selected" : ""}>${e}</option>`,
    ).join("");
    const colorOpts = COLOR_OPTIONS.map(
      (c) => `<option value="${c.key}" ${item.color === c.key ? "selected" : ""}>${c.label}</option>`,
    ).join("");
    div.innerHTML = `
      <div class="gift-top">
        <div class="gift-selectors">
          <select class="mini-select g-emoji" style="width:74px;">${emojiOpts}</select>
          <select class="mini-select g-color" style="max-width:132px;">${colorOpts}</select>
        </div>
        ${createItems.length > min ? `<button type="button" class="del-btn" onclick="removeGiftItem(${idx})">ลบ</button>` : ""}
      </div>
      <input type="text" class="text-input g-title" value="${escapeAttr(item.title)}" placeholder="หัวข้อของขวัญ" />
      <textarea class="textarea-input g-msg" rows="2" placeholder="ข้อความที่อยากบอก...">${escapeText(item.msg)}</textarea>
    `;
    wrap.appendChild(div);
  });
  document.getElementById("items-count-label").textContent =
    `4. รายการของขวัญ (${createItems.length}/${max})`;
  document.getElementById("btn-add-item").disabled = createItems.length >= max;
}

function addGiftItem() {
  syncItemsFromDom();
  const { max } = getLimits();
  if (createItems.length >= max) return;
  createItems.push({ emoji: "🌸", color: "latte", title: "ของขวัญชิ้นใหม่", msg: "" });
  renderGiftCards();
}

function removeGiftItem(idx) {
  syncItemsFromDom();
  const { min } = getLimits();
  if (createItems.length <= min) return;
  createItems.splice(idx, 1);
  renderGiftCards();
}

function escapeAttr(s) {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function escapeText(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

function collectCreateData() {
  syncItemsFromDom();
  const title =
    document.getElementById("f-title").value.trim() ||
    (createType === "claw" ? "ตู้คีบความทรงจำ" : "ตู้กาชาปองโมเมนต์");
  return {
    type: createType,
    theme: createTheme,
    title,
    items: createItems.map((it) => ({
      emoji: it.emoji,
      color: it.color,
      bg: THEMES[it.color] || THEMES.pink,
      title: it.title.trim() || "ของขวัญพิเศษ",
      msg: it.msg.trim(),
    })),
  };
}

function bytesToBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 ? "=".repeat(4 - (b64.length % 4)) : "";
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function compactPayload(data) {
  return {
    t: data.type === "gashapon" ? "g" : "c",
    th: data.theme || "pink",
    n: data.title || "",
    i: (data.items || []).map((it) => ({
      e: it.emoji || "🎁",
      c: it.color || "pink",
      n: it.title || "",
      m: it.msg || "",
    })),
  };
}

function expandPayload(raw) {
  if (raw && Array.isArray(raw.i)) {
    const type = raw.t === "g" ? "gashapon" : "claw";
    const theme = raw.th || "pink";
    return {
      type,
      theme,
      title: raw.n || (type === "claw" ? "ตู้คีบความทรงจำ" : "ตู้กาชาปองโมเมนต์"),
      items: raw.i.map((it) => ({
        emoji: it.e || "🎁",
        color: it.c || "pink",
        bg: THEMES[it.c] || THEMES.pink,
        title: it.n || "ของขวัญพิเศษ",
        msg: it.m || "",
      })),
    };
  }
  return raw;
}

async function encodeShareHash(data) {
  const jsonStr = JSON.stringify(compactPayload(data));
  const utf8Bytes = new TextEncoder().encode(jsonStr);

  if (typeof CompressionStream === "function") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const writer = cs.writable.getWriter();
      writer.write(utf8Bytes);
      writer.close();
      const compressedBuf = await new Response(cs.readable).arrayBuffer();
      return "z=" + bytesToBase64Url(new Uint8Array(compressedBuf));
    } catch (_) {}
  }

  return "m=" + bytesToBase64Url(utf8Bytes);
}

async function decodeShareHash(hash) {
  if (!hash) return null;

  if (hash.startsWith("#z=")) {
    const bytes = base64UrlToBytes(hash.slice(3));
    if (typeof DecompressionStream !== "function") return null;
    const ds = new DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const text = await new Response(ds.readable).text();
    return expandPayload(JSON.parse(text));
  }

  if (hash.startsWith("#m=")) {
    const rawPart = hash.slice(3);
    try {
      const text = new TextDecoder().decode(base64UrlToBytes(rawPart));
      return expandPayload(JSON.parse(text));
    } catch (_) {
      const legacy = JSON.parse(decodeURIComponent(escape(atob(rawPart))));
      return expandPayload(legacy);
    }
  }

  return null;
}

async function makeShareLink() {
  const data = collectCreateData();
  const hashPart = await encodeShareHash(data);
  const url = `${location.origin}${location.pathname}#${hashPart}`;

  const input = document.getElementById("share-url");
  input.value = url;
  document.getElementById("share-box").style.display = "block";

  let note = document.getElementById("share-len-note");
  if (!note) {
    note = document.createElement("div");
    note.id = "share-len-note";
    note.style.marginTop = "6px";
    note.style.fontSize = "0.85rem";
    input.insertAdjacentElement("afterend", note);
  }

  note.textContent =
    url.length > 2000
      ? `ความยาวลิงก์ ${url.length} ตัวอักษร (ค่อนข้างยาว บางแอปแชทอาจตัดลิงก์)`
      : `ความยาวลิงก์ ${url.length} ตัวอักษร (พร้อมส่ง)`;
}

function copyShare() {
  const el = document.getElementById("share-url");
  el.select();
  navigator.clipboard?.writeText(el.value);
}

function previewForm() {
  startMachine(collectCreateData());
}

// ============================================================================
// Collection Slots & Prize Stage
// ============================================================================
function renderCollectionSlots(containerId, countId, unlockedSet) {
  const total = activeData.items.length;
  document.getElementById(countId).textContent = `${unlockedSet.size}/${total}`;
  const wrap = document.getElementById(containerId);
  wrap.innerHTML = "";
  activeData.items.forEach((item, i) => {
    const s = document.createElement("button");
    s.type = "button";
    const isFound = unlockedSet.has(i);
    s.className = "slot" + (isFound ? " found" : "");
    s.textContent = isFound ? item.emoji || "🎁" : "?";
    if (isFound) {
      s.style.background = THEMES[item.color] || item.bg || "var(--butter)";
      s.title = `เปิดดู: ${item.title || "ของขวัญพิเศษ"}`;
      s.onclick = () => {
        tone(620, 0.06);
        openCoupon(item, { skipReveal: true });
      };
    } else {
      s.disabled = true;
      s.title = "ยังไม่ได้เปิด";
    }
    wrap.appendChild(s);
  });
}

function setPrizeStageMystery(stageEl, btnClass, item) {
  if (!stageEl) return;
  stageEl.innerHTML = "";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = btnClass;
  btn.style.background = THEMES[item.color] || item.bg || "#F6C5D0";
  btn.textContent = "🎁 แตะเพื่อแง้มเปิด!";
  btn.onclick = () => {
    tone(660, 0.08);
    pendingPrizeStage = { stageEl, btnClass, item };
    openCoupon(item, { skipReveal: false, fromStage: true });
  };
  stageEl.appendChild(btn);
}

function revealPrizeStage(stageEl, btnClass, item) {
  if (!stageEl || !item) return;
  stageEl.innerHTML = "";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = btnClass;
  btn.style.background = THEMES[item.color] || item.bg || "#F6C5D0";
  btn.textContent = `${item.emoji || "🎁"} ${item.title || "ของขวัญพิเศษ"}`;
  btn.onclick = () => {
    tone(660, 0.08);
    openCoupon(item, { skipReveal: true });
  };
  stageEl.appendChild(btn);
}

// ============================================================================
// Claw Machine
// ============================================================================
function initClaw() {
  document.getElementById("claw-heading").textContent =
    activeData.title || "ตู้คีบความทรงจำ";
  caughtSet.clear();
  clawBusy = false;
  clawX = 0.5;
  pendingPrizeStage = null;

  if (liftedToken) {
    liftedToken.remove();
    liftedToken = null;
  }

  const stage = document.getElementById("claw-prize-stage");
  if (stage) stage.innerHTML = '<span class="claw-stage-empty">ช่องรับของขวัญ</span>';

  document.getElementById("claw-rope").style.height = "22px";
  document.getElementById("claw-status").textContent =
    "เลื่อนหัวคีบให้ตรงกับแคปซูล แล้วกด “กดคีบ!” นะ";
  document.getElementById("claw-refill").style.display = "none";

  const container = document.getElementById("claw-tokens");
  container.innerHTML = "";
  const count = activeData.items.length;
  tokenPositions = activeData.items.map((_, i) =>
    count === 1 ? 0.5 : 0.2 + (i * 0.6) / (count - 1),
  );
  activeData.items.forEach((item, i) => {
    const el = document.createElement("div");
    el.className = "prize-token";
    el.id = "token-" + i;
    el.textContent = item.emoji || "🧸";
    el.style.background = THEMES[item.color] || item.bg || "#F6C5D0";
    el.style.left = tokenPositions[i] * 100 + "%";
    container.appendChild(el);
  });

  renderClawBgBalls();
  updateClawVisual();
  updateClawCounter();
  renderCollectionSlots("claw-slots", "claw-count", caughtSet);
}

function renderClawBgBalls() {
  const wrap = document.getElementById("claw-bg-balls");
  if (!wrap) return;
  wrap.innerHTML = "";

  const palette = activeData?.items?.length
    ? activeData.items.map((it) => THEMES[it.color] || it.bg || "#F6C5D0")
    : Object.values(THEMES);

  const layers = [
    { x: 8, bottom: -6, size: 64, rot: -18, op: 0.52 },
    { x: 22, bottom: -10, size: 70, rot: 12, op: 0.56 },
    { x: 36, bottom: -4, size: 62, rot: -8, op: 0.5 },
    { x: 50, bottom: -12, size: 72, rot: 16, op: 0.56 },
    { x: 64, bottom: -6, size: 64, rot: -14, op: 0.52 },
    { x: 78, bottom: -10, size: 68, rot: 9, op: 0.54 },
    { x: 92, bottom: -4, size: 60, rot: -22, op: 0.5 },
    { x: 11, bottom: 26, size: 50, rot: 18, op: 0.34 },
    { x: 34.5, bottom: 24, size: 48, rot: -12, op: 0.32 },
    { x: 50, bottom: 20, size: 46, rot: 7, op: 0.28 },
    { x: 65.5, bottom: 24, size: 48, rot: -14, op: 0.32 },
    { x: 89, bottom: 26, size: 50, rot: 15, op: 0.34 },
  ];

  layers.forEach((b, i) => {
    const el = document.createElement("div");
    el.className = "claw-bg-ball";
    el.style.left = `${b.x}%`;
    el.style.bottom = `${b.bottom}px`;
    el.style.width = `${b.size}px`;
    el.style.height = `${b.size}px`;
    el.style.background = palette[i % palette.length];
    el.style.setProperty("--bg-rot", `${b.rot}deg`);
    el.style.opacity = String(b.op);
    wrap.appendChild(el);
  });
}

function updateClawVisual() {
  document.getElementById("claw-carriage").style.left = clawX * 100 + "%";
}

function startMove(dir) {
  if (!clawBusy) {
    moveDir = dir;
    if (!rafId) loopMove();
  }
}

function stopMove() {
  moveDir = 0;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function loopMove() {
  if (moveDir !== 0 && !clawBusy) {
    clawX = Math.max(0.12, Math.min(0.88, clawX + moveDir * 0.0055));
    updateClawVisual();
  }
  rafId = requestAnimationFrame(loopMove);
}

function bindHold(id, dir) {
  const btn = document.getElementById(id);
  btn.addEventListener("pointerdown", () => {
    tone(440, 0.05);
    startMove(dir);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) =>
    btn.addEventListener(ev, stopMove),
  );
}

bindHold("btn-left", -1);
bindHold("btn-right", 1);

const glass = document.getElementById("claw-window");
glass.addEventListener("pointermove", (e) => {
  if (e.buttons !== 1 || clawBusy) return;
  const rect = glass.getBoundingClientRect();
  clawX = Math.max(0.12, Math.min(0.88, (e.clientX - rect.left) / rect.width));
  updateClawVisual();
});

function dropClaw() {
  if (clawBusy) return;
  stopMove();
  clawBusy = true;

  const carriage = document.getElementById("claw-carriage");
  const rope = document.getElementById("claw-rope");
  const status = document.getElementById("claw-status");
  status.textContent = "กำลังหย่อนหัวคีบ... ลุ้นๆ! 🤞";

  carriage.classList.add("dropping");
  tone(300, 0.12);
  rope.style.transition = "height 1.15s ease-in-out";
  rope.style.height = "188px";

  setTimeout(() => {
    let hitIdx = -1;
    let bestDist = 0.11;

    tokenPositions.forEach((pos, i) => {
      if (caughtSet.has(i)) return;
      const dist = Math.abs(pos - clawX);
      if (dist < bestDist) {
        bestDist = dist;
        hitIdx = i;
      }
    });

    if (hitIdx >= 0) {
      const src = document.getElementById(`token-${hitIdx}`);
      src.style.visibility = "hidden";

      liftedToken = document.createElement("div");
      liftedToken.className = "prize-token lifted-prize";
      liftedToken.textContent = src.textContent;
      liftedToken.style.background = src.style.background;
      carriage.appendChild(liftedToken);
    }

    tone(hitIdx >= 0 ? 660 : 220, 0.12);
    rope.style.transition = "height 1.25s ease-in-out";
    rope.style.height = "22px";

    setTimeout(() => {
      carriage.classList.remove("dropping");
      if (hitIdx >= 0) {
        caughtSet.add(hitIdx);
        const item = activeData.items[hitIdx];
        const src = document.getElementById(`token-${hitIdx}`);
        src.classList.add("taken");
        src.style.visibility = "";
        updateClawCounter();
        renderCollectionSlots("claw-slots", "claw-count", caughtSet);

        const stage = document.getElementById("claw-prize-stage");
        setPrizeStageMystery(stage, "claw-prize-ball", item);
        pendingPrizeStage = { stageEl: stage, btnClass: "claw-prize-ball", item };
        status.textContent = "คีบติดแล้ว! แตะลูกบอลในช่องรับเพื่อแง้มเปิด ✨";

        clearTimeout(pendingModalTimer);
        pendingModalTimer = setTimeout(() => {
          if (liftedToken) {
            liftedToken.remove();
            liftedToken = null;
          }
          openCoupon(item, { skipReveal: false, fromStage: true });
          clawBusy = false;
        }, 520);
      } else {
        status.textContent = "วืดนิดเดียว! ลองเลื่อนให้ตรงกลางแคปซูลอีกทีนะ";
        clawBusy = false;
      }
    }, 1300);
  }, 1220);
}

function updateClawCounter() {
  const rem = activeData.items.length - caughtSet.size;
  document.getElementById("claw-left").textContent = `เหลือ ${rem} ชิ้น`;
  if (rem === 0) {
    document.getElementById("claw-status").textContent =
      "เย้! คีบครบทุกชิ้นแล้ว ขอบคุณที่เล่นนะ 🥰";
    document.getElementById("claw-refill").style.display = "block";
  }
}

// ============================================================================
// Gashapon Machine
// ============================================================================
function initGacha() {
  document.getElementById("gacha-heading").textContent =
    activeData.title || "ตู้กาชาปองโมเมนต์";
  foundSet.clear();
  gachaBusy = false;
  pendingPrizeStage = null;
  document.getElementById("gacha-chute").textContent = "ช่องรับแคปซูล";
  document.getElementById("gacha-status").textContent =
    "กดปุ่มหรือแตะลูกบิดเพื่อหมุนสุ่มแคปซูลนะ";

  const globe = document.getElementById("gacha-globe");
  globe.innerHTML = "";

  const coords = [
    [34, 24, -10],
    [86, 24, 7],
    [138, 24, -6],
    [190, 24, 13],
    [60, 72, -14],
    [114, 74, 9],
    [166, 72, -8],
  ];

  coords.forEach(([x, y, rot], i) => {
    const it = activeData.items[i % activeData.items.length];
    const b = document.createElement("div");
    b.className = "dome-ball";
    b.style.left = x + "px";
    b.style.bottom = y + "px";
    b.style.background = THEMES[it.color] || it.bg || "#F6C5D0";
    b.style.setProperty("--rot", `${rot}deg`);
    b.style.setProperty("--delay", `${(i * 0.22).toFixed(2)}s`);
    b.style.setProperty("--tilt", i % 2 === 0 ? "3.5deg" : "-3.5deg");
    globe.appendChild(b);
  });

  renderCollectionSlots("gacha-slots", "gacha-count", foundSet);
}

function spinGacha() {
  if (gachaBusy) return;
  gachaBusy = true;
  const knob = document.getElementById("gacha-knob");
  const globe = document.getElementById("gacha-globe");
  const chute = document.getElementById("gacha-chute");

  knob.classList.add("spin");
  globe.classList.add("shake");
  tone(380, 0.12);
  setTimeout(() => tone(540, 0.12), 200);
  setTimeout(() => {
    knob.classList.remove("spin");
    globe.classList.remove("shake");
    const idx = Math.floor(Math.random() * activeData.items.length);
    const item = activeData.items[idx];
    foundSet.add(idx);
    renderCollectionSlots("gacha-slots", "gacha-count", foundSet);

    setPrizeStageMystery(chute, "chute-ball", item);
    pendingPrizeStage = { stageEl: chute, btnClass: "chute-ball", item };

    document.getElementById("gacha-status").textContent =
      "แคปซูลเด้งออกมาแล้ว! แตะที่ลูกบอลเพื่อแง้มเปิด ✨";
    tone(780, 0.18);

    clearTimeout(pendingModalTimer);
    pendingModalTimer = setTimeout(() => {
      openCoupon(item, { skipReveal: false, fromStage: true });
      gachaBusy = false;
    }, 520);
  }, 950);
}

// ============================================================================
// Reveal & Coupon Modal
// ============================================================================
function clearCouponAnimations() {
  clearTimeout(pendingModalTimer);
  clearTimeout(typewriterTimer);
  clearTimeout(msgFadeTimer);
  pendingModalTimer = null;
  typewriterTimer = null;
  msgFadeTimer = null;
  isTypingCoupon = false;
}

function revealCouponInstant(item) {
  const titleEl = document.getElementById("c-title");
  const bodyEl = document.getElementById("c-msg");
  const modal = document.querySelector(".coupon-modal");

  titleEl.textContent = item?.title || "ของขวัญพิเศษ";
  titleEl.classList.remove("typing");

  bodyEl.textContent = item?.msg || "";
  bodyEl.style.opacity = "1";
  bodyEl.style.transform = "translateY(0)";
  bodyEl.style.transition = "opacity 0.28s ease, transform 0.28s ease";

  modal?.classList.remove("typing-active");
  isTypingCoupon = false;
}

function startCouponTypewriter(item) {
  const titleEl = document.getElementById("c-title");
  const bodyEl = document.getElementById("c-msg");
  const modal = document.querySelector(".coupon-modal");

  const fullTitle = item?.title || "ของขวัญพิเศษ";
  const fullMsg = item?.msg || "";

  clearTimeout(typewriterTimer);
  clearTimeout(msgFadeTimer);

  titleEl.textContent = "";
  titleEl.classList.add("typing");

  bodyEl.textContent = fullMsg;
  bodyEl.style.transition = "none";
  bodyEl.style.opacity = "0";
  bodyEl.style.transform = "translateY(6px)";

  modal?.classList.add("typing-active");
  isTypingCoupon = true;

  let i = 0;
  const stepMs = fullTitle.length > 18 ? 34 : 52;

  const tick = () => {
    i += 1;
    titleEl.textContent = fullTitle.slice(0, i);
    if (i < fullTitle.length) {
      typewriterTimer = setTimeout(tick, stepMs);
    } else {
      titleEl.classList.remove("typing");
      msgFadeTimer = setTimeout(() => {
        bodyEl.style.transition = "opacity 0.32s ease, transform 0.32s ease";
        bodyEl.style.opacity = "1";
        bodyEl.style.transform = "translateY(0)";
        modal?.classList.remove("typing-active");
        isTypingCoupon = false;
      }, 110);
    }
  };

  typewriterTimer = setTimeout(tick, 140);
}

function skipCouponTypewriter() {
  if (!activeCouponItem) return;
  if (!isTypingCoupon && document.getElementById("c-msg").style.opacity === "1") {
    return;
  }
  clearTimeout(typewriterTimer);
  clearTimeout(msgFadeTimer);
  revealCouponInstant(activeCouponItem);
}

function openCoupon(item, { skipReveal = false, fromStage = false } = {}) {
  clearCouponAnimations();
  capsulePopping = false;
  if (!fromStage) pendingPrizeStage = null;
  activeCouponItem = item;

  const modal = document.querySelector(".coupon-modal");
  const stage = document.getElementById("reveal-ball-stage");
  const hint = document.getElementById("reveal-hint");
  const bodyEl = document.getElementById("c-msg");
  const ballColor = THEMES[item.color] || item.bg || "#F6C5D0";

  document.getElementById("c-emoji").textContent = item.emoji || "🎟️";
  document.getElementById("c-title").textContent = item.title || "ของขวัญพิเศษ";
  bodyEl.textContent = item.msg || "";

  if (modal && stage && hint) {
    document.getElementById("reveal-emoji").textContent = item.emoji || "🎁";
    stage.style.setProperty("--reveal-color", ballColor);
    stage.classList.remove("popped");
    hint.textContent = "แตะที่ลูกบอลเพื่อแง้มเปิด ✨";

    modal.classList.remove("revealing", "opened", "typing-active");
    if (skipReveal) {
      modal.classList.add("opened");
      revealCouponInstant(item);
    } else {
      modal.classList.add("revealing");
      bodyEl.style.transition = "none";
      bodyEl.style.opacity = "0";
      bodyEl.style.transform = "translateY(6px)";
    }

    if (!modal.dataset.skipBound) {
      modal.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        if (e.target.closest("#reveal-ball-stage")) return;
        skipCouponTypewriter();
      });
      modal.dataset.skipBound = "1";
    }
  }

  document.getElementById("coupon-backdrop").classList.add("open");
}

function popCapsuleModal() {
  if (capsulePopping) return;
  capsulePopping = true;

  const modal = document.querySelector(".coupon-modal");
  const stage = document.getElementById("reveal-ball-stage");
  const hint = document.getElementById("reveal-hint");

  stage.classList.add("popped");
  hint.textContent = "กำลังเลื่อนกระดาษข้อความ... 💌";
  tone(880, 0.09);

  pendingModalTimer = setTimeout(() => {
    modal.classList.remove("revealing");
    modal.classList.add("opened");
    if (pendingPrizeStage) {
      revealPrizeStage(
        pendingPrizeStage.stageEl,
        pendingPrizeStage.btnClass,
        pendingPrizeStage.item,
      );
      pendingPrizeStage = null;
    }
    capsulePopping = false;
    if (activeCouponItem) startCouponTypewriter(activeCouponItem);
  }, 560);
}

function closeCoupon() {
  clearCouponAnimations();
  capsulePopping = false;
  activeCouponItem = null;
  const bodyEl = document.getElementById("c-msg");
  if (bodyEl) {
    bodyEl.style.transition = "";
    bodyEl.style.opacity = "";
    bodyEl.style.transform = "";
  }
  document.querySelector(".coupon-modal")?.classList.remove("typing-active");
  document.getElementById("coupon-backdrop").classList.remove("open");
}

// ============================================================================
// Bootstrap
// ============================================================================
window.addEventListener("DOMContentLoaded", async () => {
  if (!location.hash.startsWith("#m=") && !location.hash.startsWith("#z=")) return;
  try {
    const decoded = await decodeShareHash(location.hash);
    if (decoded?.items?.length) startMachine(decoded);
  } catch (_) {}
});