const cvs = document.getElementById('game'), ctx = cvs.getContext('2d');
const mcvs = document.getElementById('mini'), mctx = mcvs.getContext('2d');
let W = cvs.width = innerWidth, H = cvs.height = innerHeight;
onresize = () => { W = cvs.width = innerWidth; H = cvs.height = innerHeight; };

function toast(t) {
  const m = document.getElementById('msg');
  m.textContent = t; m.style.display = 'block';
  clearTimeout(m.t); m.t = setTimeout(() => m.style.display = 'none', 2000);
}
function closePanels() { document.querySelectorAll('.panel').forEach(p => p.style.display = 'none'); }
function openPanel(id) {
  const p = document.getElementById(id), v = p.style.display === 'block';
  closePanels(); if (!v) p.style.display = 'block';
}

document.getElementById('b-help').onclick = () => openPanel('p-help');
document.getElementById('b-dir').onclick = () => openPanel('p-dir');
document.getElementById('b-set').onclick = () => openPanel('p-set');
document.getElementById('b-full').onclick = () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  else document.exitFullscreen().catch(() => {});
};

let hp = 100, arm = 100, mon = 25000, stars = 0, god = false, fp = false, sens = 0.005, wIdx = 0, lastShot = 0, firing = false;
let timeOfDay = 0.35, punchAnim = 0, aimZoom = 1;
const wpns = new Array(
  { id: 'fist', name: 'Кулаки (∞)', auto: false, rate: 350, dmg: 12, rng: 7 },
  { id: 'pistol', name: 'Пистолет', auto: false, rate: 280, dmg: 45, rng: 38 }
);

function hud() {
  document.getElementById('hp').textContent = Math.ceil(hp);
  document.getElementById('arm').textContent = Math.ceil(arm);
  document.getElementById('mon').textContent = mon.toLocaleString('ru-RU');
  document.getElementById('wpn').textContent = wpns.at(wIdx).name;
  document.getElementById('str').textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

window.buyArm = () => { if (mon < 2000) return toast('Мало рублей!'); mon -= 2000; arm = 100; hud(); toast('Броня 100%'); };
window.buyW = (id, name, cost, auto, rate, dmg) => {
  if (wpns.some(w => w.id === id)) return toast('Уже куплено');
  if (mon < cost) return toast('Мало рублей!');
  mon -= cost; wpns.push({ id, name, auto, rate, dmg, rng: 55 }); wIdx = wpns.length - 1; hud(); toast('Куплено: ' + name);
};
window.buyCar = () => { if (mon < 30000) return toast('Мало рублей!'); mon -= 30000; hud(); spawnVeh('hyper'); closePanels(); };
window.tune = () => {
  if (!car) return toast('Сядьте в авто!');
  if (mon < 3000) return toast('Нужно 3 000 ₽');
  mon -= 3000; stars = 0; hud(); car.mult = 1.65; car.col = '#9d174d'; toast('СТО: Тюнинг и сброс розыска!');
};

document.getElementById('s-fp').onclick = e => { fp = !fp; e.target.textContent = fp ? '1-е лицо' : '3-е лицо'; };
document.getElementById('s-sens').oninput = e => { sens = e.target.value * 0.001; };
document.getElementById('s-joy').onclick = e => {

  const j = document.getElementById('joy'), h = j.style.display === 'none';
  j.style.display = h ? 'block' : 'none'; e.target.textContent = h ? 'Показан' : 'Скрыт';
};
document.getElementById('d-god').onclick = () => { god = !god; toast('Бессмертие: ' + (god ? 'ВКЛ' : 'ВЫКЛ')); };
document.getElementById('d-mon').onclick = () => { mon += 50000; hud(); toast('+50 000 ₽'); };
document.getElementById('d-s1').onclick = () => { stars = Math.min(5, stars + 1); hud(); };
document.getElementById('d-s0').onclick = () => { stars = 0; hud(); };
document.getElementById('d-car').onclick = () => spawnVeh('sport');
document.getElementById('d-hel').onclick = () => spawnVeh('heli');
document.getElementById('d-ngt').onclick = () => {
  timeOfDay = (timeOfDay > 0.22 && timeOfDay < 0.78) ? 0.92 : 0.42;
  toast(timeOfDay > 0.22 && timeOfDay < 0.78 ? 'Время: День' : 'Время: Ночь (фонари включены)');
};

const viewPresets = new Array(
  { name: 'Минимальная', bld: 160, ground: 140, road: 160, obj: 110, span: 180 },
  { name: 'Средняя', bld: 260, ground: 220, road: 240, obj: 170, span: 240 },
  { name: 'Максимальная', bld: 380, ground: 300, road: 340, obj: 240, span: 240 },
  { name: 'Ультра', bld: 560, ground: 400, road: 520, obj: 340, span: 240 }
);
let viewIdx = 1;
document.getElementById('s-dist').onclick = e => {
  viewIdx = (viewIdx + 1) % viewPresets.length;
  e.target.textContent = viewPresets.at(viewIdx).name;
};


const pl = { x: -35, y: 0, z: 35, yaw: 0, pitch: 0.14, vy: 0 };
let car = null;

let escapeTimer = 0;
const roads = new Array(-210, -140, -70, 0, 70, 140, 210);
const blds = new Array(), trees = new Array(), poles = new Array(), lamps = new Array(), barrels = new Array();
const peds = new Array(), copPeds = new Array(), copBullets = new Array(), vehs = new Array(), bullets = new Array(), booms = new Array(), cashDrops = new Array();

const bStyles = new Array(
  { wall: '#8c6d53', roof: '#4a3b32', win: '#93c5fd' },
  { wall: '#5c738a', roof: '#334155', win: '#bae6fd' },
  { wall: '#6b7c68', roof: '#3f4a3c', win: '#cbd5e1' },
  { wall: '#9a7b56', roof: '#52402b', win: '#bfdbfe' },
  { wall: '#6e6a7c', roof: '#3b3845', win: '#cbd5e1' },
  { wall: '#8a5a5a', roof: '#4a2e2e', win: '#bae6fd' }
);

for (let x = -175; x <= 175; x += 70) {
  for (let z = -175; z <= 175; z += 70) {
    lamps.push({ x: x + 22, z: z - 22 });
    lamps.push({ x: x - 22, z: z + 22 });
    if (x === -35 && z === 35) {
      for (let tx = -54; tx <= -16; tx += 19) {
        for (let tz = 16; tz <= 54; tz += 19) {
          if (Math.abs(tx + 35) < 9 && Math.abs(tz - 35) < 9) continue;
          trees.push({ x: tx, z: tz });
        }
      }
      poles.push({ x: x + 25, z: z + 25, fall: false });
      continue;
    }
    const w = 32 + Math.abs((x * 7 + z) % 8), d = 32 + Math.abs((z * 5 + x) % 8), h = 24 + Math.abs((x * 13 + z * 3) % 52);
    let lbl = '';
    if (x === 35 && z === -35) lbl = 'АММУ-НАЦИЯ';
    if (x === 35 && z === 35) lbl = 'АВТОСАЛОН';
    if (x === -35 && z === -35) lbl = 'БОЛЬНИЦА';
    if (x === -105 && z === 105) lbl = 'ПОЛИЦИЯ';
    const st = (x === -35 && z === -35)
      ? { wall: '#cbd5e1', roof: '#64748b', win: '#93c5fd' }
      : (x === -105 && z === 105)
        ? { wall: '#334155', roof: '#1e293b', win: '#60a5fa' }
        : bStyles.at(Math.abs(x * 3 + z * 5) % bStyles.length);
    blds.push({ x, z, w, d, h, col: st.wall, roof: st.roof, win: st.win, lbl });
    poles.push({ x: x + 25, z: z + 25, fall: false });
    trees.push({ x: x - 24, z: z - 24 });
       if ((x + z) % 140 === 0) barrels.push({ x: x + 21, z: z - 21, ok: true });
  }
}



const pedCols = new Array('#9f4a54', '#4b779e', '#6d597a', '#b56576', '#588157', '#a68a64', '#52796f');
const npcCarCols = new Array('#b58900', '#4f46e5', '#2a9d8f', '#c26d2d', '#7f4f24', '#5c677d');
const qBlocks = new Array(-140, -70, 0, 70);

function spawnVeh(type) {
  const heli = type === 'heli', col = heli ? '#2d6a4f' : (type === 'hyper' ? '#b45309' : '#991b1b');
  vehs.push({ x: pl.x + Math.sin(pl.yaw) * 14, y: 0, z: pl.z + Math.cos(pl.yaw) * 14, yaw: pl.yaw, spd: 0, mult: type === 'hyper' ? 1.55 : 1.2, heli, npc: false, col, dir: 1, horiz: false });
  toast(heli ? 'Вертолёт создан!' : 'Машина создана!');
}

function updateTraffic(carPct, pedPct) {
  for (let i = vehs.length - 1; i >= 0; i--) { if (vehs.at(i).npc) vehs.splice(i, 1); }
  const carCount = Math.round(6 * (carPct / 100));
  for (let i = 0; i < carCount; i++) {
    const r = roads.at(i % roads.length), horiz = i % 2 === 0, dir = (Math.floor(i / 2) % 2 === 0) ? 1 : -1;
    const lane = dir > 0 ? 3.2 : -3.2, pos = -165 + ((i * 53) % 330);
    vehs.push({ x: horiz ? pos : r + lane, y: 0, z: horiz ? r - lane : pos, yaw: horiz ? (dir > 0 ? 1.57 : -1.57) : (dir > 0 ? 0 : Math.PI), spd: 0.28 + (i % 3) * 0.05, mult: 1, heli: false, npc: true, horiz, col: npcCarCols.at(i % npcCarCols.length), dir });
  }
  peds.length = 0;
  const pedCount = Math.round(26 * (pedPct / 100));
  for (let i = 0; i < pedCount; i++) {
    const r = roads.at(i % roads.length), side = i % 2 === 0 ? 9.2 : -9.2, horiz = i % 4 < 2;
    const bStart = qBlocks.at(Math.floor(i / 2) % qBlocks.length), min = bStart + 12, max = bStart + 58;
    const spd = (i % 2 === 0 ? 1 : -1) * (0.04 + (i % 3) * 0.008), mid = min + ((i * 17) % (max - min));
    peds.push({ x: horiz ? mid : r + side, z: horiz ? r + side : mid, min, max, horiz, spd, dir: horiz ? (spd > 0 ? 1.57 : -1.57) : (spd > 0 ? 0 : Math.PI), hp: 60, col: pedCols.at(i % pedCols.length), isGirl: i % 2 === 1, angry: false, hitCd: 0, punch: 0 });
  }
}

spawnVeh('sport');
updateTraffic(300, 200);

document.getElementById('s-cars').oninput = e => {
  const v = parseInt(e.target.value, 10);
  document.getElementById('lbl-cars').textContent = v + '%';
  updateTraffic(v, parseInt(document.getElementById('s-peds').value, 10));
};
document.getElementById('s-peds').oninput = e => {
  const v = parseInt(e.target.value, 10);
  document.getElementById('lbl-peds').textContent = v + '%';
  updateTraffic(parseInt(document.getElementById('s-cars').value, 10), v);
};


let audioCtx = null, idleOsc = null, idleGain = null;

function playCarStartSound() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;

  // Короткая прокрутка стартера (0.0 - 0.95 сек, как на 00:00-00:01 записи)
  const crank = audioCtx.createOscillator();
  const crankMod = audioCtx.createOscillator();
  const crankModGain = audioCtx.createGain();
  const crankGain = audioCtx.createGain();
  crank.type = 'sawtooth';
  crank.frequency.setValueAtTime(52, now);
  crank.frequency.linearRampToValueAtTime(68, now + 0.85);
  crank.frequency.exponentialRampToValueAtTime(118, now + 1.08);
  crankMod.frequency.setValueAtTime(11, now);
  crankModGain.gain.setValueAtTime(16, now);
  crankGain.gain.setValueAtTime(0.001, now);
  crankGain.gain.linearRampToValueAtTime(0.16, now + 0.08);
  crankGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
  crankMod.connect(crankModGain);
  crankModGain.connect(crank.frequency);
  crank.connect(crankGain);
  crankGain.connect(audioCtx.destination);
  crank.start(now);
  crankMod.start(now);
  crank.stop(now + 1.18);
  crankMod.stop(now + 1.18);

  // Переход в ровный низкий холостой ход (после 00:02)
  stopIdleSound();
  idleOsc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  idleGain = audioCtx.createGain();
  idleOsc.type = 'sawtooth';
  idleOsc.frequency.setValueAtTime(42, now + 0.95);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(150, now + 0.95);
  idleGain.gain.setValueAtTime(0.001, now);
  idleGain.gain.setValueAtTime(0.001, now + 0.95);
  idleGain.gain.linearRampToValueAtTime(0.075, now + 1.25);
  idleOsc.connect(filter);
  filter.connect(idleGain);
  idleGain.connect(audioCtx.destination);
  idleOsc.start(now + 0.95);
}

function stopIdleSound() {
  function playMakarovShot() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;

  // Шумовой хлопок пороховых газов + короткое эхо (0.00 - 0.26 сек)
  const len = Math.floor(audioCtx.sampleRate * 0.26);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / audioCtx.sampleRate;
    const env = t < 0.03 ? Math.exp(-t * 48) : 0.34 * Math.exp(-(t - 0.03) * 18);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = buf;

  const band = audioCtx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(1650, now);
  band.frequency.exponentialRampToValueAtTime(520, now + 0.14);
  band.Q.setValueAtTime(0.85, now);

  const nGain = audioCtx.createGain();
  nGain.gain.setValueAtTime(0.95, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

  noise.connect(band);
  band.connect(nGain);
  nGain.connect(audioCtx.destination);
  noise.start(now);

  // Плотный низкочастотный толчок ствола
  const punch = audioCtx.createOscillator();
  const pGain = audioCtx.createGain();
  punch.type = 'triangle';
  punch.frequency.setValueAtTime(190, now);
  punch.frequency.exponentialRampToValueAtTime(44, now + 0.085);
  pGain.gain.setValueAtTime(0.65, now);
  pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
  punch.connect(pGain);
  pGain.connect(audioCtx.destination);
  punch.start(now);
  punch.stop(now + 0.1);

  // Металлический щелчок отката затвора ПМ
  const slide = audioCtx.createOscillator();
  const sGain = audioCtx.createGain();
  slide.type = 'square';
  slide.frequency.setValueAtTime(2400, now + 0.025);
  slide.frequency.exponentialRampToValueAtTime(780, now + 0.055);
  sGain.gain.setValueAtTime(0.0001, now);
  sGain.gain.setValueAtTime(0.11, now + 0.025);
  sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  slide.connect(sGain);
  sGain.connect(audioCtx.destination);
  slide.start(now + 0.025);
  slide.stop(now + 0.065);
}

  if (idleOsc) {
    try { idleOsc.stop(); } catch (e) {}
    idleOsc = null;
    idleGain = null;
  }
}




function toggleVeh() {
  if (car) {
    stopIdleSound();
    pl.x = car.x + 2.5; pl.y = 0; pl.z = car.z; car = null;
    return toast('Вы вышли');
  }
  let best = null, minD = 7;
  vehs.forEach(v => { const d = Math.hypot(pl.x - v.x, pl.z - v.z); if (d < minD) { minD = d; best = v; } });
  if (best) {
    car = best;
    car.npc = false;
    if (car.engineOn) playCarStartSound();
    toast(best.heli ? 'В вертолёте (Пробел — вверх)' : (car.engineOn ? 'За рулём!' : 'Нажмите E, чтобы завести двигатель'));
  } else toast('Подойдите ближе к транспорту');
}


document.getElementById('a-wpn').onclick = () => { wIdx = (wIdx + 1) % wpns.length; hud(); toast(wpns.at(wIdx).name); };
document.getElementById('a-car').onclick = toggleVeh;
document.getElementById('a-jmp').onmousedown = document.getElementById('a-jmp').ontouchstart = () => {
  if (car && car.heli) car.y += 2; else if (pl.y <= 0.1) pl.vy = 0.28;
};

const keys = new Set();
onkeydown = e => {
  keys.add(e.code);
  if (e.code === 'KeyF') toggleVeh();
  if (e.code === 'KeyE') {
    if (car && !car.heli) {
      car.engineOn = !car.engineOn;
      if (car.engineOn) {
        playCarStartSound();
        toast('🔑 Двигатель запущен');
      } else {
        stopIdleSound();
        toast('Двигатель заглушён');
      }
      return;
    }
    for (let i = cashDrops.length - 1; i >= 0; i--) {
      const c = cashDrops.at(i);
      if (Math.hypot(pl.x - c.x, pl.z - c.z) < 4.5) {
        mon += c.amt;
        cashDrops.splice(i, 1);
        hud();
        toast('💵 Подобрано +' + c.amt.toLocaleString('ru-RU') + ' ₽');
        break;
      }
    }
  }


  if (e.code.startsWith('Digit')) { const i = parseInt(e.code.slice(5), 10) - 1; if (wpns.at(i)) { wIdx = i; hud(); } }
};
onkeyup = e => keys.delete(e.code);

let rHold = false, lastX = 0, lastY = 0;
oncontextmenu = e => e.preventDefault();
cvs.onmousedown = e => {
  if (document.pointerLockElement !== cvs && cvs.requestPointerLock) cvs.requestPointerLock();
  if (e.button === 2) { rHold = true; lastX = e.clientX; lastY = e.clientY; }
  if (e.button === 0) { firing = true; shoot(); }
};
onmouseup = e => { if (e.button === 2) rHold = false; if (e.button === 0) firing = false; };
onmousemove = e => {
  if (document.pointerLockElement === cvs) {
    pl.yaw += e.movementX * sens;
    pl.pitch = Math.max(-0.35, Math.min(0.55, pl.pitch + e.movementY * sens));
  } else if (rHold) {
    pl.yaw += (e.clientX - lastX) * sens;
    pl.pitch = Math.max(-0.35, Math.min(0.55, pl.pitch + (e.clientY - lastY) * sens));
    lastX = e.clientX;
    lastY = e.clientY;
  }
};

let tId = null, pt = { x: 0, y: 0 }, joy = { x: 0, y: 0 };
cvs.addEventListener('touchstart', e => {
  const t = e.changedTouches.item(0);
  tId = t.identifier;
  pt = { x: t.clientX, y: t.clientY };
}, { passive: true });
cvs.addEventListener('touchmove', e => {
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches.item(i);
    if (t.identifier === tId) {
      pl.yaw += (t.clientX - pt.x) * 0.008;
      pl.pitch = Math.max(-0.35, Math.min(0.55, pl.pitch + (t.clientY - pt.y) * 0.008));
      pt = { x: t.clientX, y: t.clientY };
    }
  }
}, { passive: true });


const jZone = document.getElementById('joy'), stk = document.getElementById('stick');
jZone.addEventListener('touchmove', e => {
  e.preventDefault();
  const r = jZone.getBoundingClientRect(), t = e.touches.item(0);
  const dx = Math.max(-38, Math.min(38, t.clientX - r.left - 55)), dy = Math.max(-38, Math.min(38, t.clientY - r.top - 55));
  stk.style.transform = `translate(${dx}px,${dy}px)`;
  joy = { x: dx / 38, y: dy / 38 };
}, { passive: false });
jZone.addEventListener('touchend', () => { stk.style.transform = 'translate(0,0)'; joy = { x: 0, y: 0 }; });

const fBtn = document.getElementById('a-fire');
fBtn.onmousedown = () => { firing = true; shoot(); };
fBtn.onmouseup = () => firing = false;
fBtn.ontouchstart = e => { e.preventDefault(); firing = true; shoot(); };
fBtn.ontouchend = () => firing = false;
function wallBetween(ax, az, bx, bz) {
  const steps = 12;
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    if (blds.some(b => Math.abs(x - b.x) < b.w * 0.5 && Math.abs(z - b.z) < b.d * 0.5)) return true;
  }
  return false;
}
function playMakarovShot() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;

  const len = Math.floor(audioCtx.sampleRate * 0.26);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / audioCtx.sampleRate;
    const env = t < 0.03 ? Math.exp(-t * 48) : 0.34 * Math.exp(-(t - 0.03) * 18);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = buf;

  const band = audioCtx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(1650, now);
  band.frequency.exponentialRampToValueAtTime(520, now + 0.14);
  band.Q.setValueAtTime(0.85, now);

  const nGain = audioCtx.createGain();
  nGain.gain.setValueAtTime(0.95, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

  noise.connect(band);
  band.connect(nGain);
  nGain.connect(audioCtx.destination);
  noise.start(now);

  const punch = audioCtx.createOscillator();
  const pGain = audioCtx.createGain();
  punch.type = 'triangle';
  punch.frequency.setValueAtTime(190, now);
  punch.frequency.exponentialRampToValueAtTime(44, now + 0.085);
  pGain.gain.setValueAtTime(0.65, now);
  pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
  punch.connect(pGain);
  pGain.connect(audioCtx.destination);
  punch.start(now);
  punch.stop(now + 0.1);

  const slide = audioCtx.createOscillator();
  const sGain = audioCtx.createGain();
  slide.type = 'square';
  slide.frequency.setValueAtTime(2400, now + 0.025);
  slide.frequency.exponentialRampToValueAtTime(780, now + 0.055);
  sGain.gain.setValueAtTime(0.0001, now);
  sGain.gain.setValueAtTime(0.11, now + 0.025);
  sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  slide.connect(sGain);
  sGain.connect(audioCtx.destination);
  slide.start(now + 0.025);
  slide.stop(now + 0.065);
}

let sirenOsc = null, sirenGain = null;

let copToneA = null, copToneB = null, copToneGain = null;

function updateSiren(minCopDist, shouldPlay) {
  const active = Boolean(shouldPlay) && stars > 0 && minCopDist < 220;
  if (!active) {
    if (copToneA) {
      try { copToneA.stop(); copToneB.stop(); } catch (e) {}
      copToneA = null;
      copToneB = null;
      copToneGain = null;
    }
    return;
  }
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  if (!copToneA) {
    copToneA = audioCtx.createOscillator();
    copToneB = audioCtx.createOscillator();
    const o2Gain = audioCtx.createGain();
    const hp = audioCtx.createBiquadFilter();
    copToneGain = audioCtx.createGain();

    copToneA.type = 'sine';
    copToneB.type = 'triangle';
    o2Gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(520, audioCtx.currentTime);
    copToneGain.gain.setValueAtTime(0.001, audioCtx.currentTime);

    copToneA.connect(hp);
    copToneB.connect(o2Gain);
    o2Gain.connect(hp);
    hp.connect(copToneGain);
    copToneGain.connect(audioCtx.destination);
    copToneA.start();
    copToneB.start();
  }

  const phase = (performance.now() % 340) / 340;
  const tri = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  const freq = 680 * Math.pow(1280 / 680, tri);
  const att = Math.max(0.15, 1 - minCopDist / 220);

  copToneA.frequency.setTargetAtTime(freq, audioCtx.currentTime, 0.012);
  copToneB.frequency.setTargetAtTime(freq, audioCtx.currentTime, 0.012);
  copToneGain.gain.setTargetAtTime(0.42 * att, audioCtx.currentTime, 0.03);
}


function shoot() {
  const w = wpns.at(wIdx), now = performance.now();
  if (now - lastShot < w.rate) return;
  lastShot = now;
  if (w.id === 'fist') punchAnim = 1;


        if (w.id === 'pistol') {
    recoilAnim = 1;
    playMakarovShot();
  }


  const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw);
  if (w.id !== 'fist') bullets.push({ x: pl.x, y: pl.y + 1.3, z: pl.z, vx: fx * 3.6, vz: fz * 3.6, life: 24, rpg: w.id === 'rpg' });

  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds.at(i), dx = p.x - pl.x, dz = p.z - pl.z, d = Math.hypot(dx, dz);
       if (d <= w.rng && (dx * fx + dz * fz) / (d || 1) > 0.96 && !wallBetween(pl.x, pl.z, p.x, p.z)) {
      p.hp -= w.dmg;
      if (p.hp > 0) { p.angry = true; p.hitCd = 20; }
            else {
        cashDrops.push({ x: p.x, z: p.z, amt: 500 });
        peds.splice(i, 1);
        stars = Math.min(5, stars + 1);
        hud();
        toast('💵 Выпало 500 ₽ (нажмите E)');
      }
      
      break;
    }
  }
  for (let i = copPeds.length - 1; i >= 0; i--) {
    const cp = copPeds.at(i), dx = cp.x - pl.x, dz = cp.z - pl.z, d = Math.hypot(dx, dz);
        if (d <= w.rng && (dx * fx + dz * fz) / (d || 1) > 0.96 && !wallBetween(pl.x, pl.z, cp.x, cp.z)) {

          
      cp.hp -= w.dmg;
      if (cp.hp <= 0) { copPeds.splice(i, 1); stars = Math.min(5, stars + 1); hud(); }
      break;
    }
  }
  barrels.forEach(b => {
    if (!b.ok) return;
    const dx = b.x - pl.x, dz = b.z - pl.z, d = Math.hypot(dx, dz);
    if (d <= w.rng && (dx * fx + dz * fz) / (d || 1) > 0.91) { b.ok = false; booms.push({ x: b.x, z: b.z, r: 1 }); }
  });
}

const cam = { x: 0, y: 3, z: 20, yaw: 0, pitch: 0.14 };
function toCam(wx, wy, wz) {
  const dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  return { x: dx * c - dz * s, y: dy, z: dx * s + dz * c };
}
function projCam(p) {
  const ry = p.y + p.z * cam.pitch, f = H * 0.85 * aimZoom;
  return { x: W * 0.5 + (p.x / p.z) * f, y: H * 0.5 - (ry / p.z) * f, z: p.z };
}
function proj(wx, wy, wz) { const p = toCam(wx, wy, wz); return p.z <= 0.35 ? null : projCam(p); }

const faces = new Array(new Array(0, 1, 5, 4), new Array(1, 2, 6, 5), new Array(2, 3, 7, 6), new Array(3, 0, 4, 7));
function drawPoly3D(pts, fillCol, strokeCol) {
  const clipped = new Array();
  for (let i = 0; i < pts.length; i++) {
    const a = pts.at(i), b = pts.at((i + 1) % pts.length);
    if (a.z >= 0.35) clipped.push(a);
    if ((a.z >= 0.35) !== (b.z >= 0.35)) {
      const t = (0.35 - a.z) / (b.z - a.z);
      clipped.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 0.35 });
    }
  }
  if (clipped.length < 3) return;
  ctx.fillStyle = fillCol; ctx.beginPath();
  clipped.forEach((v, idx) => { const sc = projCam(v); if (idx === 0) ctx.moveTo(sc.x, sc.y); else ctx.lineTo(sc.x, sc.y); });
  ctx.closePath(); ctx.fill();
  if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.stroke(); }
}

function box(cx, cy, cz, w, h, d, cTop, cSide, isBld, yaw, winCol) {
  const hw = w * 0.5, hd = d * 0.5, yw = yaw || 0, c = Math.cos(yw), s = Math.sin(yw);
  const corner = (lx, ly, lz) => toCam(cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c);
  const p = new Array(corner(-hw, 0, -hd), corner(hw, 0, -hd), corner(hw, 0, hd), corner(-hw, 0, hd), corner(-hw, h, -hd), corner(hw, h, -hd), corner(hw, h, hd), corner(-hw, h, hd));
  if (p.every(v => v.z < 0.35)) return;
  const edge = isBld ? 'rgba(0,0,0,0.32)' : null;
  faces.forEach((f, idx) => {
    if (yw === 0) {
      if (idx === 0 && cam.z > cz - hd) return;
      if (idx === 1 && cam.x < cx + hw) return;
      if (idx === 2 && cam.z < cz + hd) return;
      if (idx === 3 && cam.x > cx - hw) return;
    }
    drawPoly3D(new Array(p.at(f.at(0)), p.at(f.at(1)), p.at(f.at(2)), p.at(f.at(3))), cSide, edge);
  });
  if (cam.y > cy + h) drawPoly3D(new Array(p.at(4), p.at(5), p.at(6), p.at(7)), cTop, edge);
  if (isBld && Math.hypot(cx - cam.x, cz - cam.z) < 185) {
    const wc = (timeOfDay < 0.23 || timeOfDay > 0.77) ? '#e6c267' : (winCol || '#93c5fd'), rows = Math.floor((h - 5) / 5);
    const wRect = (x1, y1, z1, x2, y2, z2, col) => drawPoly3D(new Array(toCam(x1, y1, z1), toCam(x2, y1, z2), toCam(x2, y2, z2), toCam(x1, y2, z1)), col, null);
    const wz = cam.z < cz ? (cz - hd - 0.08) : (cz + hd + 0.08);
    if (Math.abs(cam.z - cz) > hd) {
      wRect(cx - hw, 0, wz, cx + hw, 2.2, wz, '#334155');
      wRect(cx - 1.8, 0, wz - 0.05, cx + 1.8, 3.4, wz - 0.05, '#1e293b');
      for (let r = 0; r < rows; r++) {
        const wy = cy + 4.5 + r * 5;
        for (let ci = 1; ci <= 3; ci++) {
          const wx = cx - hw + (w * 0.25) * ci;
          wRect(wx - 1.35, wy - 0.25, wz, wx + 1.35, wy + 2.75, wz, '#27272a');
          wRect(wx - 1.05, wy, wz - 0.04, wx + 1.05, wy + 2.45, wz - 0.04, wc);
        }
      }
    }
    const wxS = cam.x < cx ? (cx - hw - 0.08) : (cx + hw + 0.08);
    if (Math.abs(cam.x - cx) > hw) {
      wRect(wxS, 0, cz - hd, wxS, 2.2, cz + hd, '#334155');
      for (let r = 0; r < rows; r++) {
        const wy = cy + 4.5 + r * 5;
        for (let ci = 1; ci <= 3; ci++) {
          const wzS = cz - hd + (d * 0.25) * ci;
          wRect(wxS, wy - 0.25, wzS - 1.35, wxS, wy + 2.75, wzS + 1.35, '#27272a');
          wRect(wxS - 0.04, wy, wzS - 1.05, wxS - 0.04, wy + 2.45, wzS + 1.05, wc);
        }
      }
    }
  }
}

function quad(x1, z1, x2, z2, y, col) {
  drawPoly3D(new Array(toCam(x1, y, z1), toCam(x2, y, z1), toCam(x2, y, z2), toCam(x1, y, z2)), col, null);
}

function drawPerson(x, y, z, yaw, shirtCol, walkPhase, isCop, isGirl, punchVal) {
  const sw = Math.sin(walkPhase || 0) * 0.28, jab = Math.sin((punchVal || 0) * Math.PI) * 0.55;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const off = (lx, lz) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
  const l1 = off(-0.13, sw), l2 = off(0.13, -sw), a1 = off(-0.35, -sw), a2 = off(0.35, sw + jab);
  const hairT = isCop ? '#1e3a8a' : (isGirl ? '#5c3a21' : '#292524'), hairS = isCop ? '#172554' : (isGirl ? '#432818' : '#1c1917');
  const parts = new Array(
    { px: l1.x, py: y, pz: l1.z, w: 0.19, h: 0.14, d: 0.28, t: '#18181b', s: '#09090b' },
    { px: l2.x, py: y, pz: l2.z, w: 0.19, h: 0.14, d: 0.28, t: '#18181b', s: '#09090b' },
    { px: l1.x, py: y + 0.14, pz: l1.z, w: 0.18, h: isGirl ? 0.44 : 0.6, d: 0.19, t: isGirl ? '#e0ac69' : '#27272a', s: isGirl ? '#c68642' : '#1e293b' },
    { px: l2.x, py: y + 0.14, pz: l2.z, w: 0.18, h: isGirl ? 0.44 : 0.6, d: 0.19, t: isGirl ? '#e0ac69' : '#27272a', s: isGirl ? '#c68642' : '#1e293b' },
    { px: x, py: y + (isGirl ? 0.58 : 0.74), pz: z, w: isGirl ? 0.52 : 0.54, h: isGirl ? 0.88 : 0.72, d: 0.3, t: shirtCol, s: shirtCol },
    { px: a1.x, py: y + 0.92, pz: a1.z, w: 0.14, h: 0.5, d: 0.16, t: shirtCol, s: shirtCol },
    { px: a2.x, py: y + 0.92, pz: a2.z, w: 0.14, h: 0.5, d: 0.16, t: shirtCol, s: shirtCol },
    { px: a1.x, py: y + 0.76, pz: a1.z, w: 0.13, h: 0.16, d: 0.14, t: '#e0ac69', s: '#c68642' },
    { px: a2.x, py: y + 0.76, pz: a2.z, w: 0.13, h: 0.16, d: 0.14, t: '#e0ac69', s: '#c68642' },
    { px: x, py: y + 1.5, pz: z, w: 0.36, h: 0.36, d: 0.36, t: '#e0ac69', s: '#c68642' },
    { px: x, py: y + 1.84, pz: z, w: 0.39, h: 0.11, d: 0.39, t: hairT, s: hairS }
  );
  if (isGirl && !isCop) { const bh = off(0, -0.17); parts.push({ px: bh.x, py: y + 1.24, pz: bh.z, w: 0.37, h: 0.6, d: 0.1, t: hairT, s: hairS }); }

       if (x === pl.x && z === pl.z && wpns.at(wIdx).id === 'pistol') {
    const t = aimArm;
    const kick = recoilAnim * 0.14;
    const armPart = parts.find(pt => pt.px === a2.x && pt.pz === a2.z && pt.h === 0.5);
    const handPart = parts.find(pt => pt.px === a2.x && pt.pz === a2.z && pt.h === 0.16);
    const armPos = off(0.35, -sw * (1 - t) + (0.24 - kick * 0.5) * t);
    const handPos = off(0.35, -sw * (1 - t) + (0.44 - kick * 0.5) * t);
    if (armPart) {
      armPart.px = armPos.x;
      armPart.py = y + 0.92 + 0.2 * t;
      armPart.pz = armPos.z;
      armPart.h = 0.5 - 0.34 * t;
      armPart.d = 0.16 + 0.26 * t;
    }
    if (handPart) {
      handPart.px = handPos.x;
      handPart.py = y + 0.76 + 0.36 * t;
      handPart.pz = handPos.z;
    }

    const gz = (0.1 - sw) * (1 - t) + (0.52 - kick) * t;
    const fz = (0.2 - sw) * (1 - t) + (0.65 - kick) * t;
    const gy = 0.64 + 0.38 * t;
    const grip = off(0.35, gz);
    const badge = off(0.35, gz);
    const frame = off(0.35, fz);
    const slide = off(0.35, fz + 0.01);
    const guard = off(0.35, fz - 0.03);
    parts.push({ px: grip.x, py: y + gy, pz: grip.z, w: 0.085, h: 0.17, d: 0.11, t: '#5c3317', s: '#5c3317' });
    parts.push({ px: badge.x, py: y + gy + 0.05, pz: badge.z, w: 0.095, h: 0.06, d: 0.06, t: '#9ca3af', s: '#9ca3af' });
    parts.push({ px: guard.x, py: y + gy + 0.11, pz: guard.z, w: 0.05, h: 0.06, d: 0.12, t: '#94a3b8', s: '#94a3b8' });
    parts.push({ px: frame.x, py: y + gy + 0.16, pz: frame.z, w: 0.09, h: 0.075, d: 0.36, t: '#94a3b8', s: '#94a3b8' });
    parts.push({ px: slide.x, py: y + gy + 0.235, pz: slide.z, w: 0.092, h: 0.032, d: 0.37, t: '#111827', s: '#111827' });
    if (recoilAnim > 0.6) {
      const flash = off(0.35, fz + 0.24);
      parts.push({ px: flash.x, py: y + gy + 0.19, pz: flash.z, w: 0.12, h: 0.12, d: 0.12, t: '#fde047', s: '#fde047' });
    }
  }



  
  parts.sort((u, v) => Math.hypot(v.px - cam.x, v.pz - cam.z) - Math.hypot(u.px - cam.x, u.pz - cam.z));
  parts.forEach(pt => box(pt.px, pt.py, pt.pz, pt.w, pt.h, pt.d, pt.t, pt.s, false, yaw));
  if ((cam.x - (x + s * 0.18)) * s + (cam.z - (z + c * 0.18)) * c > 0) {
    const ep = (x1, y1, x2, y2, zO, col) => drawPoly3D(new Array(
      toCam(x + x1 * c + zO * s, y + 1.5 + y1, z - x1 * s + zO * c),
      toCam(x + x2 * c + zO * s, y + 1.5 + y1, z - x2 * s + zO * c),
      toCam(x + x2 * c + zO * s, y + 1.5 + y2, z - x2 * s + zO * c),
      toCam(x + x1 * c + zO * s, y + 1.5 + y2, z - x1 * s + zO * c)
    ), col, null);
    ep(-0.12, 0.18, -0.03, 0.25, 0.186, '#ffffff');
    ep(0.03, 0.18, 0.12, 0.25, 0.186, '#ffffff');
    ep(-0.09, 0.19, -0.04, 0.24, 0.189, '#18181b');
    ep(0.04, 0.19, 0.09, 0.24, 0.189, '#18181b');
  }
}

function drawCar(v) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  const off = (lx, lz) => ({ x: v.x + lx * c + lz * s, z: v.z - lx * s + lz * c });
  box(v.x, v.y + 0.25, v.z, 2.2, 0.85, 4.4, v.col, v.col, false, v.yaw);
  const cab = off(0, -0.1);
  box(cab.x, v.y + 1.1, cab.z, 1.85, 0.65, 2.2, '#1e293b', '#475569', false, v.yaw);
  new Array(off(-0.95, 1.3), off(0.95, 1.3), off(-0.95, -1.3), off(0.95, -1.3)).forEach(w => {
    box(w.x, v.y, w.z, 0.35, 0.55, 0.55, '#18181b', '#09090b', false, v.yaw);
  });
  new Array(off(-0.7, 2.22), off(0.7, 2.22)).forEach(f => {
    box(f.x, v.y + 0.65, f.z, 0.35, 0.2, 0.08, '#fef08a', '#fef08a', false, v.yaw);
  });
  if (v.heli) box(v.x, v.y + 1.95, v.z, 6.6, 0.1, 0.4, '#18181b', '#18181b', false, performance.now() * 0.02);
    if (v.cop) {
    box(v.x, v.y + 0.56, v.z, 2.24, 0.2, 4.38, v.col, '#1d4ed8', false, v.yaw);
    const plate = off(0, 2.23);
    box(plate.x, v.y + 0.36, plate.z, 0.72, 0.16, 0.06, '#1d4ed8', '#1d4ed8', false, v.yaw);

    const flash = Math.floor(performance.now() / 160) % 2 === 0;
    const l1 = off(-0.56, -0.1), mid = off(0, -0.1), l2 = off(0.56, -0.1);
    box(l1.x, v.y + 1.76, l1.z, 0.44, 0.15, 0.34, flash ? '#2563eb' : '#1e3a8a', flash ? '#2563eb' : '#1e3a8a', false, v.yaw);
    box(mid.x, v.y + 1.76, mid.z, 0.42, 0.15, 0.34, '#f8fafc', '#cbd5e1', false, v.yaw);
    box(l2.x, v.y + 1.76, l2.z, 0.44, 0.15, 0.34, flash ? '#dc2626' : '#7f1d1d', flash ? '#dc2626' : '#7f1d1d', false, v.yaw);

    const hood = off(0, 1.45);
    const hp = proj(hood.x, v.y + 1.18, hood.z);
    if (hp && hp.z < 55) {
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold ' + Math.max(8, Math.round(130 / hp.z)) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ДПС', hp.x, hp.y);
    }
  }

}

let inShopZone = false, walkAnim = 0, nearCarHint = false;


let recoilAnim = 0, aimArm = 0;


function drawMakarovHUD() {
  if (!fp || car || wpns.at(wIdx).id !== 'pistol') return;
  const t = aimArm;
  const kick = recoilAnim * 16;
  const bob = Math.sin(walkAnim) * 4 * (1 - t * 0.6);
  ctx.save();
  ctx.translate(W * (0.76 - 0.13 * t), H * (0.74 - 0.06 * t) + bob + kick * 0.5);
  ctx.rotate(-0.08 * (1 - t) - recoilAnim * 0.12);
  ctx.scale(1 + 0.1 * t, 1 + 0.1 * t);

  // Синий рукав в перспективе (снизу справа к кисти)
  ctx.fillStyle = '#3b5998';
  ctx.beginPath();
  ctx.moveTo(46, 28);
  ctx.lineTo(132, 250);
  ctx.lineTo(54, 250);
  ctx.lineTo(8, 34);
  ctx.closePath();
  ctx.fill();

  // Кисть руки
  ctx.fillStyle = '#c68642';
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.lineTo(48, 8);
  ctx.lineTo(50, 44);
  ctx.lineTo(4, 42);
  ctx.closePath();
  ctx.fill();

  // Коричневая рукоять ПМ
  ctx.fillStyle = '#5c3317';
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.lineTo(14, -2);
  ctx.lineTo(16, 46);
  ctx.lineTo(-20, 42);
  ctx.closePath();
  ctx.fill();

  // Спусковая скоба
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-24, -18, 12, 16, -0.35, 0, Math.PI * 2);
  ctx.stroke();

  // Объёмная серо-стальная рамка и затвор, уходящие вперёд к прицелу
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(-18, -118);
  ctx.lineTo(-42, -112);
  ctx.lineTo(-22, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(14, -14);
  ctx.lineTo(-18, -124);
  ctx.lineTo(-48, -116);
  ctx.lineTo(-22, -6);
  ctx.closePath();
  ctx.fill();

  // Чёрная верхняя грань затвора и мушка
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(6, -14);
  ctx.lineTo(-22, -124);
  ctx.lineTo(-34, -121);
  ctx.lineTo(-10, -12);
  ctx.closePath();
  ctx.fill();

  // Вспышка выстрела
  if (recoilAnim > 0.65) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-32, -132, 16 * recoilAnim, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}




function loop() {
  requestAnimationFrame(loop);
  timeOfDay = (timeOfDay + 0.00018) % 1;
  const isDark = timeOfDay < 0.23 || timeOfDay > 0.77;
  const isDusk = !isDark && (timeOfDay < 0.3 || timeOfDay > 0.7);
  if (firing && wpns.at(wIdx).auto) shoot();
  if (keys.has('KeyQ')) pl.yaw -= 0.04;
   if (keys.has('KeyE') && !cashDrops.some(c => Math.hypot(pl.x - c.x, pl.z - c.z) < 4.5)) pl.yaw += 0.04;

  const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joy.y;
  const str = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joy.x;

  if (car) {
    if (car.heli) {
      if (keys.has('Space')) car.y += 0.25;
      if (keys.has('ShiftLeft')) car.y = Math.max(0, car.y - 0.22);
      car.yaw += str * 0.045;
      const nx = Math.max(-245, Math.min(245, car.x + Math.sin(car.yaw) * fwd * 0.75));
      const nz = Math.max(-245, Math.min(245, car.z + Math.cos(car.yaw) * fwd * 0.75));
      if (!blds.some(b => car.y < b.h + 1 && Math.abs(nx - b.x) < b.w * 0.5 + 2.2 && Math.abs(nz - b.z) < b.d * 0.5 + 2.2)) {
        car.x = nx; car.z = nz;
      }
    } else {
           const gas = car.engineOn ? fwd : 0;
      car.spd += (gas * 0.75 * car.mult - car.spd) * 0.08;
      if (idleOsc && audioCtx) idleOsc.frequency.setTargetAtTime(42 + Math.abs(car.spd) * 75, audioCtx.currentTime, 0.08);

      if (Math.abs(car.spd) > 0.02) car.yaw += str * 0.045 * Math.sign(car.spd);
      const nx = Math.max(-245, Math.min(245, car.x + Math.sin(car.yaw) * car.spd));
      const nz = Math.max(-245, Math.min(245, car.z + Math.cos(car.yaw) * car.spd));
      if (!blds.some(b => Math.abs(nx - b.x) < b.w * 0.5 + 1.8 && Math.abs(nz - b.z) < b.d * 0.5 + 1.8)) {
        car.x = nx; car.z = nz;
      } else car.spd = 0;
      poles.forEach(p => { if (!p.fall && Math.hypot(car.x - p.x, car.z - p.z) < 2.6) p.fall = true; });
    }
    pl.x = car.x; pl.y = car.y; pl.z = car.z; pl.yaw = car.yaw;
  } else {
    const spd = keys.has('ShiftLeft') ? 0.21 : 0.11;
    if (Math.abs(fwd) > 0.05 || Math.abs(str) > 0.05) {
      walkAnim += 0.22;
      const nx = Math.max(-245, Math.min(245, pl.x + (Math.sin(pl.yaw) * fwd + Math.cos(pl.yaw) * str) * spd));
      const nz = Math.max(-245, Math.min(245, pl.z + (Math.cos(pl.yaw) * fwd - Math.sin(pl.yaw) * str) * spd));
      if (!blds.some(b => Math.abs(nx - b.x) < b.w * 0.5 + 0.9 && Math.abs(nz - b.z) < b.d * 0.5 + 0.9)) {
        pl.x = nx; pl.z = nz;
      }
    }
    if (keys.has('Space') && pl.y <= 0.05) pl.vy = 0.28;
    pl.y += pl.vy;
    if (pl.y > 0) pl.vy -= 0.016; else { pl.y = 0; pl.vy = 0; }
    const closeVeh = vehs.some(v => Math.hypot(pl.x - v.x, pl.z - v.z) < 6.5);
    if (closeVeh && !nearCarHint) { nearCarHint = true; toast('Нажмите F или 🚗 чтобы сесть'); }
    if (!closeVeh) nearCarHint = false;
  }

  if ((Math.hypot(pl.x - 35, pl.z + 55) < 5.5 || Math.hypot(pl.x - 35, pl.z - 55) < 5.5) && !car) {
    if (!inShopZone) { inShopZone = true; document.getElementById('p-shop').style.display = 'block'; }
  } else inShopZone = false;

    const inGarage = Math.abs(pl.x - 105) < 17 && Math.abs(pl.z + 105) < 17;
  const activeCopCars = vehs.filter(v => v.cop).length;
  if (stars > 0 && !inGarage && activeCopCars < Math.min(3, stars)) {
    vehs.push({
      x: -105 + activeCopCars * 9, y: 0, z: 140,
      yaw: 0, spd: 0.42, mult: 1.2, heli: false, npc: true, cop: true,
      col: '#f8fafc', dir: 1, stopped: false, exitTimer: 0, exited: false, hornCd: 0
    });
  } else if (stars === 0 && (activeCopCars > 0 || copPeds.length > 0)) {
    for (let i = vehs.length - 1; i >= 0; i--) {
      if (vehs.at(i).cop) vehs.splice(i, 1);
    }
    copPeds.length = 0;
    copBullets.length = 0;
    escapeTimer = 0;
  }

  vehs.forEach(v => {
    if (!v.npc) return;
       if (v.cop) {
      if (inGarage) return;
      const dx = pl.x - v.x, dz = pl.z - v.z, distToPl = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(dx, dz);

           if (v.hornCd > 0) v.hornCd--;
      const blocked = vehs.some(o => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 10);
      if ((v.hornCd || 0) <= 0 && distToPl < 220 && (blocked || !v.stopped)) {
        v.hornCd = blocked ? 48 : 65;
        playCopHorn(distToPl);
      }


      if (!v.stopped) {
        if (distToPl > 15) {
          const chaseSpd = 0.36 + stars * 0.025;
          const nearRoadX = roads.reduce((a, b) => Math.abs(b - v.x) < Math.abs(a - v.x) ? b : a);
          const nearRoadZ = roads.reduce((a, b) => Math.abs(b - v.z) < Math.abs(a - v.z) ? b : a);
          const onVertRoad = Math.abs(v.x - nearRoadX) < 3.6;
          const onHorizRoad = Math.abs(v.z - nearRoadZ) < 3.6;

          let moveX = 0, moveZ = 0;
          if (Math.abs(dx) > Math.abs(dz)) {
            if (onHorizRoad) {
              const step = Math.sign(dx);
              moveX = step * chaseSpd;
              v.z += (nearRoadZ + (step > 0 ? -3.2 : 3.2) - v.z) * 0.15;
            } else {
              const stepZ = Math.sign(nearRoadZ - v.z) || 1;
              moveZ = stepZ * chaseSpd;
              v.x += (nearRoadX + (stepZ > 0 ? 3.2 : -3.2) - v.x) * 0.15;
            }
          } else {
            if (onVertRoad) {
              const step = Math.sign(dz);
              moveZ = step * chaseSpd;
              v.x += (nearRoadX + (step > 0 ? 3.2 : -3.2) - v.x) * 0.15;
            } else {
              const stepX = Math.sign(nearRoadX - v.x) || 1;
              moveX = stepX * chaseSpd;
              v.z += (nearRoadZ + (stepX > 0 ? -3.2 : 3.2) - v.z) * 0.15;
            }
          }

          v.x += moveX;
          v.z += moveZ;
          v.yaw = Math.atan2(moveX, moveZ);
        } else {
          v.stopped = true;
          v.exitTimer = 120;
        }
      } else if (!v.exited) {
        v.exitTimer--;
        if (v.exitTimer <= 0) {
          v.exited = true;
          copPeds.push({ x: v.x + 2.4, z: v.z, yaw: targetYaw, hp: 80, cd: 20 });
          if (stars >= 3) copPeds.push({ x: v.x - 2.4, z: v.z, yaw: targetYaw, hp: 80, cd: 30 });
        }
      } else if (distToPl > 42) {
        v.stopped = false;
        v.exited = false;
      }
      return;
    }

    if (v.horiz) {
      v.x += v.spd * v.dir; v.yaw = v.dir > 0 ? 1.57 : -1.57;
      if (v.x > 265) v.dir = -1;
      if (v.x < -265) v.dir = 1;
    } else {
      v.z += v.spd * v.dir; v.yaw = v.dir > 0 ? 0 : Math.PI;
      if (v.z > 265) v.dir = -1;
      if (v.z < -265) v.dir = 1;
    }
  });

    let nearestCop = 999, copChasing = false;
  vehs.forEach(v => {
    if (!v.cop) return;
    const d = Math.hypot(v.x - pl.x, v.z - pl.z);
    if (d < nearestCop) nearestCop = d;
    const blocked = vehs.some(o => o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 10);
    if (!inGarage && (!v.stopped || blocked)) copChasing = true;
  });
  updateSiren(nearestCop, copChasing);





  for (let i = copPeds.length - 1; i >= 0; i--) {
    const cp = copPeds.at(i), dx = pl.x - cp.x, dz = pl.z - cp.z, dist = Math.hypot(dx, dz);
    if (dist > 75) { copPeds.splice(i, 1); continue; }
    cp.yaw = Math.atan2(dx, dz);
    if (stars <= 2) {
      if (dist > 2.0) { cp.x += Math.sin(cp.yaw) * 0.315; cp.z += Math.cos(cp.yaw) * 0.315; }
      else if (!god && pl.y < 3) {
        const fine = Math.min(mon, 5000);
        mon -= fine; hp = 100; stars = 0; pl.x = -35; pl.z = 35; car = null; copPeds.length = 0; hud();
        toast('🚓 Вы арестованы! Штраф -' + fine.toLocaleString('ru-RU') + ' ₽');
        break;
      }
    } else {
      if (dist > 8) { cp.x += Math.sin(cp.yaw) * 0.315; cp.z += Math.cos(cp.yaw) * 0.315; }
      if (--cp.cd <= 0 && dist <= 48 && pl.y < 8) {
        cp.cd = 32;
        copBullets.push({ x: cp.x, y: 1.3, z: cp.z, vx: Math.sin(cp.yaw) * 2.4, vz: Math.cos(cp.yaw) * 2.4, life: 25 });
      }
    }
  }

  for (let i = copBullets.length - 1; i >= 0; i--) {
    const b = copBullets.at(i); b.x += b.vx; b.z += b.vz; b.life--;
    if (!god && Math.hypot(b.x - pl.x, b.z - pl.z) < 1.6 && pl.y < 3) {
      copBullets.splice(i, 1);
      if (arm > 0) arm = Math.max(0, arm - 12); else hp = Math.max(0, hp - 15);
      hud();
      if (hp <= 0) {
        const bill = Math.min(mon, 10000);
        mon -= bill; hp = 100; arm = 0; stars = 0; pl.x = -35; pl.z = -58; car = null; copPeds.length = 0; copBullets.length = 0; hud();
        toast('🏥 Вы в больнице! Лечение -' + bill.toLocaleString('ru-RU') + ' ₽');
      }
      continue;
    }
    if (b.life <= 0) copBullets.splice(i, 1);
  }

  peds.forEach(p => {
    if (p.angry && !car) {
      const dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz);
      p.dir = Math.atan2(dx, dz);
      if (d > 1.8) { p.x += Math.sin(p.dir) * 0.12; p.z += Math.cos(p.dir) * 0.12; }
      else if (--p.hitCd <= 0 && !god && pl.y < 2.5) {
        p.hitCd = 42; p.punch = 1;
        if (arm > 0) arm = Math.max(0, arm - 6); else hp = Math.max(0, hp - 6);
        hud();
        if (hp <= 0) {
          const bill = Math.min(mon, 10000);
          mon -= bill; hp = 100; arm = 0; stars = 0; pl.x = -35; pl.z = -58;
          peds.forEach(x => { x.angry = false; }); hud();
          toast('🏥 Вы в больнице! Лечение -' + bill.toLocaleString('ru-RU') + ' ₽');
        }
      }
      if (p.punch > 0) p.punch = Math.max(0, p.punch - 0.12);
      return;
    }
    if (p.horiz) {
      p.x += p.spd;
      if (p.x >= p.max) { p.x = p.max; p.spd = -Math.abs(p.spd); }
      if (p.x <= p.min) { p.x = p.min; p.spd = Math.abs(p.spd); }
      p.dir = p.spd > 0 ? 1.57 : -1.57;
    } else {
      p.z += p.spd;
      if (p.z >= p.max) { p.z = p.max; p.spd = -Math.abs(p.spd); }
      if (p.z <= p.min) { p.z = p.min; p.spd = Math.abs(p.spd); }
      p.dir = p.spd > 0 ? 0 : Math.PI;
    }
  });

  const isAiming = rHold && !car;
    aimArm += ((isAiming ? 1 : 0) - aimArm) * 0.16;
  aimZoom += ((isAiming ? 1.5 : 1) - aimZoom) * 0.18;
  const dist = fp ? 0.2 : (car ? 10 : (isAiming ? 3.9 : 5.8));
  const shoulder = (isAiming && !fp) ? 0.65 : 0;
  cam.x = pl.x - Math.sin(pl.yaw) * dist + Math.cos(pl.yaw) * shoulder;
  cam.z = pl.z - Math.cos(pl.yaw) * dist - Math.sin(pl.yaw) * shoulder;
  cam.y = pl.y + (fp ? 1.65 : (isAiming ? 2.15 : 2.6));
  cam.yaw = pl.yaw; cam.pitch = pl.pitch;

   const hy = H * 0.5 - H * 0.85 * aimZoom * cam.pitch;
  ctx.fillStyle = isDark ? '#0b1120' : (isDusk ? '#7c5268' : '#7ba7bc');
  ctx.fillRect(0, 0, W, Math.max(0, hy));
  ctx.fillStyle = isDark ? '#0f172a' : '#3b6e8c';
  ctx.fillRect(0, Math.max(0, hy), W, H);

  const vp = viewPresets.at(viewIdx);
  const gx0 = Math.floor((cam.x - vp.ground) / 20) * 20;
  const gz0 = Math.floor((cam.z - vp.ground) / 20) * 20;
  for (let gx = gx0; gx <= cam.x + vp.ground; gx += 20) {
    for (let gz = gz0; gz <= cam.z + vp.ground; gz += 20) {
      if (Math.abs(gx) <= 360 && Math.abs(gz) <= 360) {
        const isBeach = Math.abs(gx) > 300 || Math.abs(gz) > 300;
        const gCol = isBeach ? (isDark ? '#6b634b' : '#c2b280') : (isDark ? '#1e3528' : '#4a7c59');
        quad(gx, gz, gx + 20, gz + 20, 0, gCol);
      }
    }
  }
  roads.forEach(r => {
    for (let s = -vp.span; s < vp.span; s += 20) {
      if (Math.hypot(s - cam.x, r - cam.z) < vp.road) quad(s, r - 11, s + 20, r + 11, 0.01, '#64748b');
      if (Math.hypot(r - cam.x, s - cam.z) < vp.road) quad(r - 11, s, r + 11, s + 20, 0.01, '#64748b');
    }
  });
  roads.forEach(r => {
    for (let s = -vp.span; s < vp.span; s += 20) {
      if (Math.hypot(s - cam.x, r - cam.z) < vp.road) quad(s, r - 7, s + 20, r + 7, 0.02, '#27272a');
      if (Math.hypot(r - cam.x, s - cam.z) < vp.road) quad(r - 7, s, r + 7, s + 20, 0.02, '#27272a');
    }
  });
  roads.forEach(r => {
    for (let s = -vp.span; s < vp.span; s += 20) {
      if (roads.some(r2 => Math.abs(s + 10 - r2) < 9)) continue;
      if (Math.hypot(s - cam.x, r - cam.z) < vp.road) quad(s + 4, r - 0.3, s + 16, r + 0.3, 0.03, '#cbd5e1');
      if (Math.hypot(r - cam.x, s - cam.z) < vp.road) quad(r - 0.3, s + 4, r + 0.3, s + 16, 0.03, '#cbd5e1');
    }
  });

  quad(-58, 33, -12, 37, 0.015, '#94a3b8');
  quad(-37, 12, -33, 58, 0.015, '#94a3b8');
  quad(-39, 31, -31, 39, 0.025, '#5b8fb9');
  quad(31, -58, 39, -52, 0.04, '#3a7d5c');
  quad(31, 52, 39, 58, 0.04, '#3b6e8c');
  if (isDark) {
    lamps.forEach(l => {
      if (Math.hypot(l.x - cam.x, l.z - cam.z) < 130) quad(l.x - 4.5, l.z - 4.5, l.x + 4.5, l.z + 4.5, 0.022, 'rgba(253,224,71,0.16)');
    });
  }

 

  
    const list = new Array();
   blds.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.bld) list.push({ t: 'b', d, o }); });
  trees.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.obj) list.push({ t: 't', d, o }); });
  poles.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.obj) list.push({ t: 'p', d, o }); });
  lamps.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.obj) list.push({ t: 'l', d, o }); });
  barrels.forEach(o => { if (o.ok) { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.obj) list.push({ t: 'r', d, o }); } });
  peds.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.obj) list.push({ t: 'm', d, o }); });
  copPeds.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.obj) list.push({ t: 'cop', d, o }); });
  cashDrops.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.obj) list.push({ t: 'cash', d, o }); });
  vehs.forEach(o => { const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d < vp.bld) list.push({ t: 'v', d, o }); });

  
 
  if (!fp && !car) list.push({ t: 'pl', d: dist, o: pl });

  list.sort((a, b) => b.d - a.d);
  list.forEach(it => {
    const o = it.o;
    if (it.t === 'b') {
      box(o.x, 0, o.z, o.w, o.h, o.d, o.roof, o.col, true, 0, o.win);
      if (o.lbl) {
        const lp = proj(o.x, 7, o.z);
        if (lp) { ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.lbl, lp.x, lp.y); }
      }
    } else if (it.t === 't') {
      box(o.x, 0, o.z, 0.8, 3.5, 0.8, '#5c4033', '#4a3226', false, 0);
      box(o.x, 3.5, o.z, 4.4, 4.2, 4.4, '#3a6b4c', '#2d543b', false, 0);
    } else if (it.t === 'l') {
      box(o.x, 0, o.z, 0.25, 5.2, 0.25, '#334155', '#1e293b', false, 0);
      box(o.x, 5.2, o.z, 0.75, 0.25, 0.75, isDark ? '#fef08a' : '#94a3b8', isDark ? '#fde047' : '#64748b', false, 0);
    } else if (it.t === 'p') {
      if (o.fall) box(o.x, 0, o.z + 1.5, 0.3, 0.3, 4, '#334155', '#1e293b', false, 0);
      else {
        const ph = Math.floor(performance.now() / 3000) % 3;
        box(o.x, 0, o.z, 0.28, 4.6, 0.28, '#334155', '#1e293b', false, 0);
        box(o.x, 3.1, o.z, 0.55, 1.55, 0.55, '#09090b', '#09090b', false, 0);
        box(o.x, 4.15, o.z, 0.6, 0.38, 0.6, ph === 0 ? '#b91c1c' : '#450a0a', ph === 0 ? '#b91c1c' : '#450a0a', false, 0);
        box(o.x, 3.68, o.z, 0.6, 0.38, 0.6, ph === 1 ? '#ca8a04' : '#422006', ph === 1 ? '#ca8a04' : '#422006', false, 0);
        box(o.x, 3.21, o.z, 0.6, 0.38, 0.6, ph === 2 ? '#15803d' : '#052e16', ph === 2 ? '#15803d' : '#052e16', false, 0);
      }
    } else if (it.t === 'r') box(o.x, 0, o.z, 0.9, 1.3, 0.9, '#991b1b', '#7f1d1d', false, 0);
          else if (it.t === 'cash') {
      box(o.x, 0.05, o.z, 0.75, 0.22, 0.42, '#4ade80', '#15803d', false, performance.now() * 0.002);
      const cp = proj(o.x, 0.9, o.z);
      if (cp && it.d < 10) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[E] ' + o.amt + ' ₽', cp.x, cp.y);
      }
    }

    else if (it.t === 'm') drawPerson(o.x, 0, o.z, o.dir, o.col, walkAnim * 0.6, false, o.isGirl, o.punch || 0);
    else if (it.t === 'cop') drawPerson(o.x, 0, o.z, o.yaw, '#1e3a8a', walkAnim * 0.9, true, false, 0);
    else if (it.t === 'v') drawCar(o);
    else if (it.t === 'pl') {
      drawPerson(o.x, o.y, o.z, o.yaw, '#3b5998', walkAnim, false, false, punchAnim);
      if (punchAnim > 0) punchAnim = Math.max(0, punchAnim - 0.14);
    }
  });

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets.at(i); b.x += b.vx; b.z += b.vz; b.life--;
    const bp = proj(b.x, b.y, b.z);
    if (bp) { ctx.fillStyle = b.rpg ? '#d97706' : '#eab308'; ctx.beginPath(); ctx.arc(bp.x, bp.y, b.rpg ? 5 : 2.5, 0, 6.28); ctx.fill(); }
    if (b.life <= 0) { if (b.rpg) booms.push({ x: b.x, z: b.z, r: 1 }); bullets.splice(i, 1); }
  }
  for (let i = booms.length - 1; i >= 0; i--) {
    const e = booms.at(i); e.r += 0.9;
    const ep = proj(e.x, 1, e.z);
    if (ep) { ctx.fillStyle = 'rgba(217,119,6,0.6)'; ctx.beginPath(); ctx.arc(ep.x, ep.y, (e.r / ep.z) * H * 0.85, 0, 6.28); ctx.fill(); }
    if (e.r >= 15) booms.splice(i, 1);
  }
  copBullets.forEach(b => {
    const bp = proj(b.x, b.y, b.z);
    if (bp) { ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(bp.x, bp.y, 3, 0, 6.28); ctx.fill(); }
  });

    drawMakarovHUD();
 if (recoilAnim > 0) recoilAnim = Math.max(0, recoilAnim - 0.16);

  

   mctx.fillStyle = '#3b6e8c';
  mctx.fillRect(0, 0, 110, 110);
  mctx.fillStyle = '#c2b280';
  mctx.fillRect(10, 10, 90, 90);
  mctx.fillStyle = '#4a7c59';
  mctx.fillRect(18, 18, 74, 74);
  mctx.fillStyle = '#27272a';
  roads.forEach(r => {
    const p = 55 + (r / 360) * 45;
    mctx.fillRect(18, p - 1, 74, 2);
    mctx.fillRect(p - 1, 18, 2, 74);
  });
  mctx.fillStyle = '#16a34a';
  mctx.fillRect(55 + (35 / 360) * 45 - 3, 55 + (-55 / 360) * 45 - 3, 6, 6);
  mctx.fillStyle = '#38bdf8';
  mctx.fillRect(55 + (35 / 360) * 45 - 3, 55 + (55 / 360) * 45 - 3, 6, 6);
  mctx.fillStyle = '#f8fafc';
  mctx.fillRect(55 + (-35 / 360) * 45 - 3, 55 + (-55 / 360) * 45 - 3, 6, 6);
  mctx.fillStyle = '#1d4ed8';
  mctx.fillRect(55 + (-105 / 360) * 45 - 3, 55 + (105 / 360) * 45 - 3, 6, 6);
  vehs.forEach(v => {
    if (!v.cop) return;
    mctx.fillStyle = Math.floor(performance.now() / 160) % 2 === 0 ? '#ef4444' : '#3b82f6';
    mctx.fillRect(55 + (v.x / 360) * 45 - 2, 55 + (v.z / 360) * 45 - 2, 4, 4);
  });
  mctx.fillStyle = '#ef4444';
  mctx.beginPath();
  mctx.arc(55 + (pl.x / 360) * 45, 55 + (pl.z / 360) * 45, 4, 0, 6.28);
  mctx.fill();

}

hud();
loop();
