// Gugu Sky Patrol — game state, missions, flight model, combat, HUD,
// menus (title / mission map / hangar / results), input and test hooks.
// Fly the ice-kingdom patrol: thread golden rings, drop supply cargo on
// green pads, ride thermals through crosswinds, splash Baron Blizzard's
// drones, gather fish, mind the ice spires, then land on the ice runway.
'use strict';

(() => {
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const overlay = document.getElementById('overlay');
  const hud = document.getElementById('hud');
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const MISSION_ICONS = ['🌅', '🌲', '🌨️', '🌌', '🌋', '✨'];
  // Twelve named lantern-festival hamlets on the patrol route: fly over one
  // for the festival bonus, press V while it is framed for a photo pass.
  const HAMLETS = ['Aurora Lantern Cove', 'Penguin Bay', 'Frost Lantern Hamlet',
    'Crownlight Village', 'Icebell Harbour', 'Starfish Fjord', 'Moonmelt Village',
    'Gugu Lantern Port', 'Crystalpine Hamlet', 'Emberlight Cove',
    'Snowbell Village', 'Galaxy Lantern Bay'];

  // ---------------- save / progression ----------------
  const defaultSave = () => ({
    gold: 0, stars: {}, unlocked: 1, owned: ['cub'], plane: 'cub', medals: [],
    upgrades: { engine: 0, armor: 0, magnet: 0 }, muted: false,
  });
  let save = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) save = Object.assign(defaultSave(), JSON.parse(raw));
  } catch { /* private mode: play unsaved */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };
  const planeDef = () => PLANES.find((p) => p.id === save.plane) || PLANES[0];
  const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

  // ---------------- state ----------------
  const S = {
    screen: 'title', prevScreen: 'title', mission: MISSIONS[3], t: 0,
    freeze: false, attract: true, shake: 0, hitFlash: 0,
    plane: { x: 0, alt: 520, speed: 300, hdg: 47, bank: 0, pitch: 0, hull: 100, maxHull: 100, boost: 100 },
    score: 0, combo: 0, comboT: 0,
    counts: { rings: 0, drones: 0, fish: 0, cargo: 0, hamlets: 0, photos: 0, rolls: 0 },
    spawned: { rings: 0, drones: 0, fish: 0 }, timer: 0, dist: 0, runT: 0,
    objects: [], bullets: [], ebullets: [], particles: [], popups: [], crates: [],
    spawnT: { ring: 0, drone: 0, fish: 0, spire: 0, pad: 0, thermal: 0, hamlet: 0 },
    fireT: 0, wingSide: 1, wingT: 1.4, wingShots: 0,
    rollT: 0, rollCd: 0, photoFlash: 0, hamletIdx: 0,
    cargoStock: 0, cargoReload: 0, windGust: 0, inThermal: false,
    landing: false, landingBonus: 0,
    countdown: 0, warnedTime: false, result: null, hintStep: 0, throttle: 0,
    aim: { x: 640, y: 330, mouseAt: -999 }, keys: {}, mouseDown: false,
    weather: [],
  };
  for (let i = 0; i < 150; i++)
    S.weather.push({ x: Math.random() * 1280, y: Math.random() * 720, s: rand(0.4, 1.6), ph: rand(0, 7) });

  const inFlight = () => ['flight', 'pause'].includes(S.screen) ||
    (S.screen === 'help' && S.prevScreen === 'flight');

  // ---------------- layout scaling ----------------
  function fit() {
    const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    $('stage').style.transform = `translate(-50%,-50%) scale(${k})`;
  }
  window.addEventListener('resize', fit); fit();

  // ---------------- menus ----------------
  function setScreen(name) {
    S.screen = name;
    hud.classList.toggle('hidden', !(name === 'flight' || name === 'pause'));
    $('top-buttons').style.display = (name === 'flight' || name === 'pause') ? 'flex' : 'none';
    $('btn-pause').style.visibility = (name === 'flight' || name === 'pause') ? 'visible' : 'hidden';
  }
  function attractScene(missionIdx) {
    S.attract = true; S.freeze = false;
    S.mission = MISSIONS[missionIdx];
    S.plane = { x: 0, alt: 520, speed: 300, hdg: 47, bank: 0, pitch: 0, hull: 100, maxHull: 100, boost: 100 };
    S.objects = [
      { kind: 'ring', x: -6, alt: 600, z: 460, hp: 1 },
      { kind: 'ring', x: 20, alt: 520, z: 800, hp: 1 },
      { kind: 'drone', x: -30, alt: 660, z: 620, hp: 3, maxHp: 3, flash: 0, fireT: 9 },
      { kind: 'drone', x: 30, alt: 580, z: 860, hp: 3, maxHp: 3, flash: 0, fireT: 9 },
      { kind: 'spire', x: -40, alt: 0, z: 540, height: 430 },
      { kind: 'spire', x: 42, alt: 0, z: 760, height: 480 },
      { kind: 'fish', x: 12, alt: 560, z: 380 }, { kind: 'fish', x: 16, alt: 590, z: 470 },
      { kind: 'fish', x: 20, alt: 610, z: 560 },
      { kind: 'pad', x: 26, alt: 0, z: 520, hp: 1 },
      { kind: 'thermal', x: -34, alt: 0, z: 680, hp: 1, used: false },
      { kind: 'hamlet', x: -30, alt: 0, z: 560, hp: 1, name: HAMLETS[3], photo: false },
    ];
    S.crates = []; S.landing = false; S.inThermal = false;
    S.bullets = []; S.ebullets = []; S.popups = []; S.particles = [];
  }
  const starsHtml = (n) => '★'.repeat(n) + `<span style="opacity:.35">${'★'.repeat(3 - n)}</span>`;

  function showTitle() {
    setScreen('title'); attractScene(3);
    overlay.innerHTML = `
    <div class="screen">
      <h1>GUGU <span class="gold">SKY PATROL</span></h1>
      <div class="tagline">🐧 Lantern-festival patrol with two wingmen: barrel rolls, photo passes, cargo drops &amp; drone dogfights — then land on the ice runway!</div>
      <div class="btn-row">
        <button class="btn" id="btn-fly">✈️ FLY MISSIONS</button>
        <button class="btn secondary" id="btn-hangar">🛩️ HANGAR</button>
        <button class="btn secondary" id="btn-how">📖 HOW TO PLAY</button>
      </div>
      <div class="progress-strip">
        <span class="chip">⭐ ${totalStars()} / 18 stars</span>
        <span class="chip">🪙 ${fmt(save.gold)} gold</span>
        <span class="chip">🛩️ ${planeDef().name}</span>
        <span class="chip">🗺️ Mission ${save.unlocked} unlocked</span>
        <span class="chip">🏅 ${(save.medals || []).length} medals</span>
        <span class="chip">🏮 12 lantern hamlets</span>
      </div>
      <div class="controls-line"><kbd>W A S D</kbd> / <kbd>←↑↓→</kbd> steer · mouse steers too ·
        <kbd>Space</kbd> / click fire · <kbd>C</kbd> drop cargo · <kbd>F</kbd> barrel roll · <kbd>V</kbd> photo pass · <kbd>Shift</kbd> boost · <kbd>P</kbd> pause</div>
    </div>`;
    $('btn-fly').onclick = () => { Audio8.unlock(); Audio8.click(); showMissions(); };
    $('btn-hangar').onclick = () => { Audio8.unlock(); Audio8.click(); showHangar(); };
    $('btn-how').onclick = () => { Audio8.unlock(); Audio8.click(); showHelp('title'); };
  }

  function showMissions() {
    setScreen('missions'); attractScene(0);
    const cards = MISSIONS.map((m) => {
      const locked = m.id > save.unlocked;
      const st = save.stars[m.id] || 0;
      return `<button class="mission-card" data-mission="${m.id}" ${locked ? 'disabled' : ''}>
        <div class="mission-thumb" style="background:linear-gradient(180deg,${m.pal.skyTop},${m.pal.skyMid} 58%,${m.pal.skyBot})">
          <span class="m-num">MISSION ${m.id}</span>
          <span class="m-stars" style="color:#ffe66d">${locked ? '' : starsHtml(st)}</span>
          <span style="position:absolute;right:16px;bottom:6px;font-size:44px">${MISSION_ICONS[m.id - 1]}</span>
          ${locked ? '<span class="m-lock">🔒</span>' : ''}
        </div>
        <div class="mission-body">
          <div class="mission-name">${m.name}</div>
          <div class="mission-sub">${m.sub}</div>
          <div class="mission-tags">
            <span class="tag">🏔️ ${m.terrain}</span><span class="tag">🌦️ ${m.weather}</span><span class="tag">🕐 ${m.time}</span>
          </div>
          <div class="mission-obj">⭕ ${m.rings} &nbsp;🛸 ${m.drones} &nbsp;🐟 ${m.fish} &nbsp;📦 ${m.cargo} &nbsp;⏱️ ${Math.floor(m.timeSec / 60)}:${String(m.timeSec % 60).padStart(2, '0')}
            <span class="reward">🪙 ${m.reward}+</span></div>
        </div></button>`;
    }).join('');
    overlay.innerHTML = `
    <div class="screen">
      <div class="top-bar">
        <button class="btn secondary small" id="btn-back">← TITLE</button>
        <span class="gold-chip">⭐ ${totalStars()}/18 &nbsp;·&nbsp; 🪙 ${fmt(save.gold)} &nbsp;·&nbsp; 🏅 ${(save.medals || []).length} medals</span>
        <button class="btn secondary small" id="btn-hangar2">🛩️ HANGAR</button>
      </div>
      <h2>🗺️ CHOOSE YOUR PATROL</h2>
      <div class="mission-grid">${cards}</div>
    </div>`;
    $('btn-back').onclick = () => { Audio8.click(); showTitle(); };
    $('btn-hangar2').onclick = () => { Audio8.click(); showHangar(); };
    overlay.querySelectorAll('.mission-card').forEach((c) => {
      c.onclick = () => { Audio8.unlock(); Audio8.click(); startMission(Number(c.dataset.mission)); };
    });
  }

  function planeSVG(def) {
    return `<svg viewBox="0 0 280 96" width="100%" height="86" aria-label="${def.name}">
      <path d="M18 58 Q60 40 150 38 L236 44 Q266 48 264 58 Q262 68 232 70 L70 72 Q28 70 18 58Z" fill="${def.body}"/>
      <path d="M18 58 Q90 66 264 58 L232 70 L70 72 Q28 70 18 58Z" fill="${def.trim}" opacity=".85"/>
      <path d="M44 44 L22 12 L48 12 L74 40Z" fill="${def.body}"/>
      <path d="M30 22 L22 12 L48 12 L54 22Z" fill="${def.trim}"/>
      <path d="M118 66 L86 92 L128 92 L160 68Z" fill="${def.wing}" stroke="rgba(10,20,50,.4)"/>
      <path d="M150 40 Q168 18 196 22 Q214 26 212 42 Q180 48 150 40Z" fill="${def.canopy}"/>
      <circle cx="184" cy="34" r="10" fill="#14213d"/><ellipse cx="186" cy="36" rx="6.5" ry="7.5" fill="#fff"/>
      <path d="M192 36 L202 39 L192 42Z" fill="#fb8500"/>
      <circle cx="188" cy="33" r="1.8" fill="#14213d"/>
      <path d="M172 28 Q184 18 198 27 L196 31 Q184 24 174 32Z" fill="#8a4b2a"/>
      <circle cx="96" cy="56" r="11" fill="#fff"/><circle cx="96" cy="56" r="7.5" fill="${def.body}"/>
      <ellipse cx="96" cy="58" rx="3.4" ry="4.6" fill="#fff"/>
      <rect x="8" y="52" width="16" height="11" rx="4" fill="#1b2436"/>
      <ellipse cx="10" cy="57" rx="4" ry="3.4" fill="#ff9e57"/>
    </svg>`;
  }

  function showHangar() {
    setScreen('hangar'); attractScene(4);
    const planeCards = PLANES.map((p) => {
      const owned = save.owned.includes(p.id);
      const selected = save.plane === p.id;
      const stat = (label, v) => `<div class="stat-row"><span>${label}</span>
        <div class="stat-bar"><div style="width:${v * 10}%"></div></div><b>${v}</b></div>`;
      const action = selected
        ? `<button class="btn small plane-action" disabled>✔ SELECTED</button>`
        : owned
          ? `<button class="btn secondary small plane-action" data-select="${p.id}">SELECT</button>`
          : `<button class="btn small plane-action" data-buy-plane="${p.id}" ${save.gold < p.price ? 'disabled' : ''}>BUY · 🪙 ${fmt(p.price)}</button>`;
      return `<div class="plane-card ${selected ? 'selected' : ''}">
        ${planeSVG(p)}
        <div class="plane-name">${p.name}</div>
        <div class="plane-role">${p.role.toUpperCase()}</div>
        <div class="plane-desc">${p.desc}</div>
        ${stat('SPEED', p.speed)}${stat('HANDLING', p.handling)}${stat('ARMOR', p.armor)}${stat('FIREPOWER', p.fire)}
        ${action}</div>`;
    }).join('');
    const upgradeRows = UPGRADES.map((u) => {
      const lv = save.upgrades[u.id];
      const pips = '●'.repeat(lv) + `<span class="off">${'●'.repeat(u.max - lv)}</span>`;
      const btn = lv >= u.max
        ? `<button class="btn secondary small buy-btn" disabled>MAX LEVEL</button>`
        : `<button class="btn small buy-btn" data-buy-upgrade="${u.id}" ${save.gold < upgradeCost(lv) ? 'disabled' : ''}>UPGRADE LV ${lv + 1} · 🪙 ${fmt(upgradeCost(lv))}</button>`;
      return `<div class="upgrade-row">
        <div class="upgrade-head"><span>${u.icon} ${u.name}</span><span class="pips">${pips}</span></div>
        <div class="upgrade-desc">${u.desc}</div>${btn}</div>`;
    }).join('');
    overlay.innerHTML = `
    <div class="screen">
      <div class="top-bar">
        <button class="btn secondary small" id="btn-back">← TITLE</button>
        <span class="gold-chip">🪙 ${fmt(save.gold)} gold</span>
        <button class="btn small" id="btn-fly2">✈️ MISSIONS</button>
      </div>
      <h2>🛩️ ROYAL HANGAR</h2>
      <div class="hangar-wrap">
        <div class="plane-grid">${planeCards}</div>
        <div class="upgrade-panel"><h3>⚙️ UPGRADES</h3>${upgradeRows}</div>
      </div>
    </div>`;
    $('btn-back').onclick = () => { Audio8.click(); showTitle(); };
    $('btn-fly2').onclick = () => { Audio8.click(); showMissions(); };
    overlay.querySelectorAll('[data-select]').forEach((b) => b.onclick = () => {
      save.plane = b.dataset.select; persist(); Audio8.click(); showHangar();
    });
    overlay.querySelectorAll('[data-buy-plane]').forEach((b) => b.onclick = () => {
      const p = PLANES.find((x) => x.id === b.dataset.buyPlane);
      if (save.gold < p.price) { Audio8.denied(); return; }
      save.gold -= p.price; save.owned.push(p.id); save.plane = p.id;
      persist(); Audio8.buy(); showHangar();
    });
    overlay.querySelectorAll('[data-buy-upgrade]').forEach((b) => b.onclick = () => {
      const id = b.dataset.buyUpgrade, lv = save.upgrades[id];
      if (lv >= 5 || save.gold < upgradeCost(lv)) { Audio8.denied(); return; }
      save.gold -= upgradeCost(lv); save.upgrades[id]++;
      persist(); Audio8.buy(); showHangar();
    });
  }

  function showHelp(returnTo) {
    S.prevScreen = returnTo || (S.screen === 'flight' ? 'flight' : 'title');
    setScreen('help');
    overlay.innerHTML = `
    <div class="screen">
      <div class="help-panel">
        <h2>📖 HOW TO FLY THE PATROL</h2>
        <div class="help-grid">
          <div><span>Steer / climb / dive</span><span><kbd>W A S D</kbd> <kbd>←↑↓→</kbd></span></div>
          <div><span>Mouse steering</span><span>move mouse</span></div>
          <div><span>Fire cannons</span><span><kbd>Space</kbd> / click</span></div>
          <div><span>Boost</span><span><kbd>Shift</kbd></span></div>
          <div><span>Drop cargo on a green pad</span><span><kbd>C</kbd> / <kbd>X</kbd></span></div>
          <div><span>Barrel roll (briefly invulnerable)</span><span><kbd>F</kbd></span></div>
          <div><span>Photo pass over a lantern hamlet</span><span><kbd>V</kbd></span></div>
          <div><span>Land on the ice runway</span><span>fly low through the LAND gate</span></div>
          <div><span>Throttle up / down</span><span><kbd>E</kbd> / <kbd>Q</kbd></span></div>
          <div><span>Pause · Restart · Mute</span><span><kbd>P</kbd> <kbd>R</kbd> <kbd>M</kbd></span></div>
        </div>
        <div class="help-note">🎯 Complete every objective before the timer ends: thread the
          <b>golden rings</b> ⭕, splash the <b>drones</b> 🛸, gather <b>fish</b> 🐟, and press
          <b>C</b> to drop <b>cargo</b> 📦 when a green supply pad is ahead and lined up.
          Ride glowing <b>thermals</b> 🌪️ for lift + boost, mind the <b>crosswind</b> chip and
          your <b>radar</b> 📡, then finish by flying low through the <b>LAND gate</b> onto the
          ice runway 🛬. Two penguin <b>wingmen</b> fly formation and add their fire to yours;
          press <b>F</b> for a <b>barrel roll</b> that dodges drone fire, and <b>V</b> for a
          <b>photo pass</b> when a named <b>lantern-festival hamlet</b> 🏮 is framed ahead —
          fly over its approach strobes for the festival bonus and earn <b>medals</b> 🏅.
          Chains build your <b>combo</b> and multiply score — a missed ring or a
          hit breaks it. Ice spires and drone fire chew your <b>hull</b>; boost to escape,
          climb to clear spires. Earn ⭐ stars and 🪙 gold to unlock missions, aircraft
          and upgrades in the hangar. Watch ALT, SPD and HDG on your instruments!</div>
        <div class="btn-row"><button class="btn" id="ov-close">✔ GOT IT</button></div>
      </div>
    </div>`;
    $('ov-close').onclick = () => {
      Audio8.click();
      if (S.prevScreen === 'flight') { setScreen('flight'); overlay.innerHTML = ''; }
      else if (S.prevScreen === 'missions') showMissions();
      else if (S.prevScreen === 'hangar') showHangar();
      else showTitle();
    };
  }

  function showPause() {
    setScreen('pause');
    overlay.innerHTML = `
    <div class="screen">
      <div class="result-panel">
        <h2>⏸ PAUSED</h2>
        <div class="tagline">${S.mission.name} · Score ${fmt(S.score)} · Combo ×${Math.max(1, S.combo)}</div>
        <div class="btn-row">
          <button class="btn" id="btn-resume">▶ RESUME</button>
          <button class="btn secondary" id="btn-restart">↻ RESTART</button>
          <button class="btn secondary" id="btn-quit">🗺️ MISSIONS</button>
        </div>
      </div>
    </div>`;
    $('btn-resume').onclick = () => { Audio8.click(); setScreen('flight'); overlay.innerHTML = ''; };
    $('btn-restart').onclick = () => { Audio8.click(); startMission(S.mission.id); };
    $('btn-quit').onclick = () => { Audio8.click(); showMissions(); };
  }

  // ---------------- mission flow ----------------
  function startMission(id) {
    const m = MISSIONS.find((x) => x.id === id) || MISSIONS[0];
    const def = planeDef();
    S.mission = m; S.attract = false; S.freeze = false; S.result = null;
    S.score = 0; S.combo = 0; S.comboT = 0; S.dist = 0; S.runT = 0; S.throttle = 0;
    S.counts = { rings: 0, drones: 0, fish: 0, cargo: 0, hamlets: 0, photos: 0, rolls: 0 };
    S.rollT = 0; S.rollCd = 0; S.photoFlash = 0; S.wingT = 1.4; S.wingShots = 0;
    S.spawned = { rings: 0, drones: 0, fish: 0 };
    S.cargoStock = m.cargo + 4; S.cargoReload = 0;
    S.windGust = 0; S.inThermal = false; S.landing = false; S.landingBonus = 0;
    S.timer = m.timeSec; S.warnedTime = false; S.hintStep = 0; S.shake = 0; S.hitFlash = 0;
    const maxHull = 70 + def.armor * 6 + save.upgrades.armor * 12;
    S.plane = { x: 0, alt: 520, speed: 300, hdg: 47, bank: 0, pitch: 0,
                hull: maxHull, maxHull, boost: 100 };
    S.objects = []; S.bullets = []; S.ebullets = []; S.particles = []; S.popups = []; S.crates = [];
    S.spawnT = { ring: 2.6, drone: 4.5, fish: 3.4, spire: 2.2, pad: 6.5, thermal: 9, hamlet: 15 };
    spawnRing(560, 0, 540); spawnFishTrail(760); spawnDrone(880);
    spawnPad(700, rand(-24, 24)); spawnThermal(1020, rand(-30, 30));
    spawnHamlet(920, rand(-26, 26));
    S.countdown = 0.95;
    S.aim = { x: 640, y: 330, mouseAt: -999 }; S.mouseDown = false;
    setScreen('flight'); overlay.innerHTML = '';
    $('hud-mission-name').textContent = `MISSION ${m.id} · ${m.name.toUpperCase()}`;
    banner('3'); Audio8.countdown(false);
    updateHud(true);
  }

  function banner(text, size = 92) {
    const el = $('banner'); el.textContent = text; el.style.fontSize = `${size}px`;
  }
  function popup(x, y, text, color = '#ffe66d', big = false) {
    S.popups.push({ x, y, text, color, big, life: big ? 1.7 : 1.15, max: big ? 1.7 : 1.15 });
  }
  function burst(x, alt, z, colors, n = 26, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rand(6, 30) * power;
      S.particles.push({ x, alt, z, vx: Math.cos(a) * v, valt: Math.sin(a) * v * 9,
        vz: rand(-60, 60), life: rand(0.4, 1.0), max: 1.0,
        color: colors[i % colors.length], size: rand(2, 5.5) * power });
    }
  }

  function spawnRing(z = 950, x = rand(-40, 40), alt = rand(240, 740)) {
    S.objects.push({ kind: 'ring', x, alt, z, hp: 1 }); S.spawned.rings++;
  }
  function spawnDrone(z = 950) {
    S.objects.push({ kind: 'drone', x: rand(-42, 42), alt: rand(280, 720), z,
      hp: S.mission.droneHp, maxHp: S.mission.droneHp, flash: 0,
      fireT: rand(1.2, S.mission.droneFire), ph: rand(0, 7) });
    S.spawned.drones++;
  }
  function spawnFishTrail(z = 950) {
    const x0 = rand(-34, 26), alt0 = rand(300, 660), n = 4;
    for (let i = 0; i < n; i++)
      S.objects.push({ kind: 'fish', x: x0 + i * 4.5, alt: alt0 + Math.sin(i * 1.1) * 46, z: z + i * 85 });
    S.spawned.fish += n;
  }
  function spawnSpire(z = 950) {
    S.objects.push({ kind: 'spire', x: rand(-48, 48), alt: 0, z, height: rand(240, 440) });
  }
  function spawnPad(z = 950, x = rand(-36, 36)) {
    S.objects.push({ kind: 'pad', x, alt: 0, z, hp: 1 });
  }
  function spawnThermal(z = 950, x = rand(-38, 38)) {
    S.objects.push({ kind: 'thermal', x, alt: 0, z, hp: 1, used: false });
  }
  function spawnGate(z = 820, x = rand(-18, 18)) {
    S.objects.push({ kind: 'gate', x, alt: 190, z, hp: 1 });
  }
  function spawnHamlet(z = 950, x = rand(-30, 30)) {
    const name = HAMLETS[S.hamletIdx % HAMLETS.length]; S.hamletIdx++;
    S.objects.push({ kind: 'hamlet', x, alt: 0, z, hp: 1, name, photo: false });
  }

  // Barrel roll (F): a full aileron roll — style points, and drone fire /
  // spires cannot touch you mid-roll. Short cooldown keeps it a dodge, not a shield.
  function barrelRoll() {
    if (S.screen !== 'flight' || S.freeze || S.countdown > 0 || S.result) return false;
    if (S.rollCd > 0) return false;
    S.rollT = 0.75; S.rollCd = 2.2; S.counts.rolls++;
    bumpCombo(); Audio8.ring(S.combo);
    addScore(150, 640, 300, 'BARREL ROLL!');
    popup(640, 352, '🌀 WINGMEN ROLL WITH YOU!', '#80ffdb', true);
    updateHud();
    return true;
  }

  // Photo pass (V): capture a lantern hamlet while it is framed ahead.
  function photoPass() {
    if (S.screen !== 'flight' || S.freeze || S.countdown > 0 || S.result) return false;
    const ham = S.objects
      .filter((o) => o.kind === 'hamlet' && !o.photo && o.z > 50 && o.z < 680)
      .sort((a, b) => a.z - b.z)[0];
    if (!ham) {
      popup(640, 300, '📸 NO HAMLET IN FRAME — WAIT FOR 🏮!', '#bfe6ff');
      Audio8.miss(); return false;
    }
    ham.photo = true; S.counts.photos++; S.photoFlash = 1;
    bumpCombo(); Audio8.fish();
    burst(ham.x, 170, Math.max(90, ham.z), ['#ffffff', '#ffd9a0', '#ff8fab'], 30, 1.1);
    addScore(350, 640, 300, 'PHOTO PASS!');
    popup(640, 352, `📸 ${ham.name.toUpperCase()} CAPTURED!`, '#ffd9a0', true);
    updateHud();
    return true;
  }

  // Cargo drop (C / X): generous — any green pad ahead within a wide window,
  // hit if lateral alignment is good. Stock is needed+4 and restocks +2 if it
  // ever runs dry before the objective, so the mission can never soft-lock.
  function dropCargo() {
    if (S.screen !== 'flight' || S.freeze || S.countdown > 0 || S.result) return false;
    if (S.landing) { popup(640, 300, '🛬 CARGO DONE — LAND THE PLANE!', '#bfe6ff'); return false; }
    if (S.cargoReload > 0) return false;
    if (S.cargoStock <= 0) { restockCargo(); return false; }
    const pad = S.objects
      .filter((o) => o.kind === 'pad' && o.hp > 0 && o.z > 30 && o.z < 560)
      .sort((a, b) => a.z - b.z)[0];
    if (!pad) {
      popup(640, 300, '📦 NO PAD AHEAD — WAIT FOR GREEN!', '#bfe6ff');
      Audio8.miss(); return false;
    }
    S.cargoStock--; S.cargoReload = 1.2;
    const hit = Math.abs(pad.x - S.plane.x) <= 21;
    S.crates.push({ x: S.plane.x, alt: S.plane.alt - 30, z: 70,
      tx: pad.x, tz: Math.max(120, pad.z), t: 0, hit });
    if (hit) {
      pad.hp = 0; S.counts.cargo++; bumpCombo(); Audio8.ring(S.combo);
      burst(pad.x, 90, Math.max(90, pad.z), ['#38e08a', '#a7f3c9', '#ffe66d'], 34, 1.2);
      addScore(450, 640, 300, 'CARGO DELIVERED!');
      popup(640, 352, `📦 CARGO ${Math.min(S.counts.cargo, S.mission.cargo)}/${S.mission.cargo} ON THE PAD!`, '#a7f3c9', true);
      if (objectivesDone()) { startLanding(); return true; }
    } else {
      Audio8.miss();
      popup(640, 300, '📦 CARGO MISSED THE PAD — LINE UP & RETRY', '#ff8fa3', true);
    }
    if (S.cargoStock <= 0 && S.counts.cargo < S.mission.cargo) restockCargo();
    updateHud();
    return hit;
  }
  function restockCargo() {
    S.cargoStock += 2;
    popup(640, 352, '📦 CARGO RESTOCKED +2', '#ffe66d', true);
    Audio8.buy();
  }

  // Ice-runway landing finale: objectives done does not end the mission —
  // fly low and centred through the LAND gate for a landing bonus.
  function startLanding() {
    if (S.landing || S.result) return;
    S.landing = true;
    S.timer = Math.max(S.timer + 25, 25);
    S.warnedTime = false;
    S.ebullets = [];
    if (!S.objects.some((o) => o.kind === 'gate')) spawnGate(800);
    banner('LAND ON THE ICE RUNWAY!', 52);
    setTimeout(() => { if (S.landing && !S.result) banner(''); }, 2400);
    popup(640, 330, '🛬 FLY LOW THROUGH THE LAND GATE!', '#80ffdb', true);
    Audio8.warning();
    updateHud(true);
  }
  function resolveGate(o) {
    const P = S.plane;
    const dx = Math.abs(o.x - P.x);
    if (dx <= 25 && P.alt <= 390) {
      S.landingBonus = Math.round(600 + (25 - dx) * 24 + Math.max(0, 390 - P.alt) * 1.1);
      burst(o.x, 160, 70, ['#80ffdb', '#ffe66d', '#ffffff'], 48, 1.5);
      popup(640, 260, `🛬 TOUCHDOWN! +${fmt(S.landingBonus)}`, '#80ffdb', true);
      endMission(true);
      return true;
    }
    popup(640, 280, '🛬 GO AROUND — LOWER & CENTRED!', '#ff8fa3', true);
    Audio8.miss();
    S.timer = Math.max(S.timer, 12);
    spawnGate(850);
    return false;
  }
  function maybeComplete() {
    if (objectivesDone() && !S.landing && !S.result) startLanding();
  }

  function addScore(base, x, y, label) {
    const mult = 1 + Math.min(S.combo, 20) * 0.05;
    const pts = Math.round(base * mult / 10) * 10;
    S.score += pts;
    popup(x, y, `+${fmt(pts)} ${label}`, '#ffe66d', base >= 400);
    return pts;
  }
  function bumpCombo() { S.combo++; S.comboT = 6; }
  function breakCombo(x, y, why) {
    if (S.combo >= 3) popup(x, y, `COMBO LOST — ${why}`, '#ff8fa3');
    S.combo = 0; S.comboT = 0;
  }
  function damage(amount, why) {
    if (S.screen !== 'flight' || S.freeze) return;
    if (S.rollT > 0) { popup(640, 230, '🌀 ROLLED CLEAR!', '#80ffdb'); return; }
    S.plane.hull -= amount; S.shake = Math.min(16, 6 + amount * 0.5); S.hitFlash = 1;
    Audio8.hit();
    popup(640, 210, `⚠ ${why} −${amount} HULL`, '#ff8fa3', true);
    breakCombo(640, 262, why);
    if (S.plane.hull <= 0) {
      if (S.landing) { S.plane.hull = 5; popup(640, 262, '🛬 HOLD HER TOGETHER — LAND!', '#ffe66d', true); }
      else { S.plane.hull = 0; endMission(false, 'Hull destroyed — the patrol plane went down.'); }
    }
  }

  function objectivesDone() {
    const m = S.mission;
    return S.counts.rings >= m.rings && S.counts.drones >= m.drones &&
      S.counts.fish >= m.fish && S.counts.cargo >= m.cargo;
  }

  function endMission(win, reason = '') {
    if (S.result) return;
    const m = S.mission;
    const timeBonus = win ? Math.round(S.timer) * 25 : 0;
    const hullBonus = win ? Math.round(S.plane.hull) * 15 : 0;
    const landingBonus = win ? (S.landingBonus || 0) : 0;
    const total = S.score + timeBonus + hullBonus + landingBonus;
    let stars = 0;
    if (win) stars = total >= m.stars[2] ? 3 : total >= m.stars[1] ? 2 : 1;
    const gold = win ? m.reward + stars * 120 + Math.round(S.plane.hull)
                     : Math.floor(m.reward * 0.15);
    let unlockedName = null;
    if (win) {
      save.stars[m.id] = Math.max(save.stars[m.id] || 0, stars);
      if (m.id === save.unlocked && m.id < MISSIONS.length) {
        save.unlocked = m.id + 1;
        unlockedName = MISSIONS[m.id].name;
      }
    }
    const c0 = S.counts;
    const medals = [];
    if (win && c0.hamlets >= 1) medals.push('🏮 Lantern Festival');
    if (win && c0.photos >= 1) medals.push('📸 Photo Ace');
    if (win && c0.rolls >= 1) medals.push('🌀 Barrel Roll');
    if (win && c0.cargo >= m.cargo) medals.push('📦 Cargo Master');
    if (win && c0.rings >= m.rings) medals.push('⭕ Ring Ace');
    if (win && c0.drones >= m.drones) medals.push('🛸 Drone Ace');
    if (win && landingBonus >= 900) medals.push('🛬 Perfect Landing');
    if (win) {
      save.medals = save.medals || [];
      for (const md of medals) if (!save.medals.includes(md)) save.medals.push(md);
    }
    save.gold += gold; persist();
    S.result = { win, reason, stars, gold, total, timeBonus, hullBonus, landingBonus,
                 unlockedName, baseScore: S.score, medals };
    S.score = total;
    setScreen(win ? 'victory' : 'defeat');
    Audio8.engine(0, false, false);
    if (win) Audio8.victory(); else { Audio8.defeat(); Audio8.explosion(true); }
    const c = S.counts;
    const rows = win ? `
      <div class="row"><span>⭕ Rings ${c.rings}/${m.rings} · 🛸 Drones ${c.drones}/${m.drones}</span><b>${fmt(S.result.baseScore)}</b></div>
      <div class="row"><span>🐟 Fish ${c.fish}/${m.fish} · 📦 Cargo ${c.cargo}/${m.cargo} delivered</span><b>✔</b></div>
      <div class="row"><span>🛬 Ice-runway landing bonus</span><b>+${fmt(landingBonus)}</b></div>
      <div class="row"><span>⏱️ Time bonus</span><b>+${fmt(timeBonus)}</b></div>
      <div class="row"><span>🛡️ Hull bonus</span><b>+${fmt(hullBonus)}</b></div>
      <div class="row total"><span>TOTAL SCORE</span><b>${fmt(total)}</b></div>
      <div class="row"><span>🏮 Festival ${c.hamlets} · 📸 Photos ${c.photos} · 🌀 Rolls ${c.rolls}</span><b>${S.result.medals.length} 🏅</b></div>
      ${S.result.medals.length ? `<div class="row" style="font-size:16.5px;line-height:1.3;text-align:left"><span>${S.result.medals.join(' · ')}</span><b>🏅</b></div>` : ''}
      <div class="row"><span>🪙 Gold earned</span><b>+${fmt(gold)}</b></div>`
    : `
      <div class="row"><span>⭕ Rings</span><b>${c.rings} / ${m.rings}</b></div>
      <div class="row"><span>🛸 Drones splashed</span><b>${c.drones} / ${m.drones}</b></div>
      <div class="row"><span>🐟 Fish gathered</span><b>${c.fish} / ${m.fish}</b></div>
      <div class="row"><span>📦 Cargo delivered</span><b>${c.cargo} / ${m.cargo}</b></div>
      <div class="row total"><span>SCORE</span><b>${fmt(total)}</b></div>
      <div class="row"><span>🪙 Consolation gold</span><b>+${fmt(gold)}</b></div>`;
    overlay.innerHTML = `
    <div class="screen">
      <div class="result-panel">
        <h2>${win ? '🏆 MISSION COMPLETE!' : '💥 PATROL DOWN'}</h2>
        <div class="tagline">${win ? `${m.name} — the ice kingdom sleeps safe tonight.` : reason}</div>
        ${win ? `<div class="result-stars" style="color:#ffe66d">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span></div>` : ''}
        <div class="breakdown">${rows}</div>
        ${unlockedName ? `<div class="unlock-banner">✨ NEW MISSION UNLOCKED — ${unlockedName.toUpperCase()}</div>` : ''}
        <div class="btn-row">
          ${win && m.id < MISSIONS.length ? `<button class="btn" id="btn-next">▶ NEXT MISSION</button>` : ''}
          <button class="btn ${win && m.id < MISSIONS.length ? 'secondary' : ''}" id="btn-retry">↻ ${win ? 'REPLAY' : 'TRY AGAIN'}</button>
          <button class="btn secondary" id="btn-missions">🗺️ MISSIONS</button>
          <button class="btn secondary" id="btn-hangar3">🛩️ HANGAR</button>
        </div>
      </div>
    </div>`;
    const next = $('btn-next');
    if (next) next.onclick = () => { Audio8.click(); startMission(m.id + 1); };
    $('btn-retry').onclick = () => { Audio8.click(); startMission(m.id); };
    $('btn-missions').onclick = () => { Audio8.click(); showMissions(); };
    $('btn-hangar3').onclick = () => { Audio8.click(); showHangar(); };
  }

  // ---------------- simulation ----------------
  function project(o, horizonY) {
    const scale = 1500 / (o.z + 230);
    return {
      x: 640 + (o.x - S.plane.x) * scale * 4.6,
      y: horizonY - (o.alt - S.plane.alt) * scale * 0.62,
      scale,
    };
  }
  const horizonY = () => clamp(332 - S.plane.pitch * 46 - (S.plane.alt - 520) * 0.045, 250, 410);

  function update(dt) {
    S.t += dt;
    if (S.attract) {
      S.dist += 150 * dt;
      S.plane.bank = Math.sin(S.t * 0.55) * 0.22;
      S.plane.pitch = Math.sin(S.t * 0.8) * 0.08;
      S.objects.forEach((o) => { o.z -= 46 * dt; if (o.z < 240) o.z += 720; });
      return;
    }
    if (S.screen !== 'flight' || S.freeze) return;
    const m = S.mission, def = planeDef(), P = S.plane;
    S.runT += dt;

    // Countdown, then the mission timer runs.
    if (S.countdown > 0) {
      const before = Math.ceil(S.countdown / 0.32);
      S.countdown -= dt;
      const after = Math.ceil(S.countdown / 0.32);
      if (S.countdown <= 0) { banner('GO!'); Audio8.countdown(true); setTimeout(() => banner(''), 650); }
      else if (after !== before) { banner(String(after)); Audio8.countdown(false); }
    } else {
      S.timer -= dt;
      if (S.timer <= 10 && !S.warnedTime) { S.warnedTime = true; Audio8.warning(); popup(640, 200, '⏱️ 10 SECONDS!', '#ff8fa3', true); }
      if (S.timer <= 0) {
        S.timer = 0;
        if (S.landing) { // objectives done: never a defeat on the runway approach
          if (!S.landingBonus) S.landingBonus = 150;
          endMission(true);
        } else endMission(false, 'Time expired — Baron Blizzard slipped away.');
        return;
      }
    }

    // --- crosswind gusts + thermal lift ---
    S.windGust = m.wind === 0 ? Math.sin(S.t * 0.5) * 1.2
      : (m.wind + 1.6) * Math.sin(S.t * 0.42 + m.id * 1.3);
    S.cargoReload = Math.max(0, S.cargoReload - dt);
    S.rollT = Math.max(0, S.rollT - dt);
    S.rollCd = Math.max(0, S.rollCd - dt);
    S.photoFlash = Math.max(0, S.photoFlash - dt * 2.6);
    S.inThermal = false;
    for (const o of S.objects) {
      if (o.kind !== 'thermal' || o.hp <= 0) continue;
      if (Math.abs(o.x - P.x) < 16 && o.z < 210 && o.z > -30) {
        S.inThermal = true;
        P.alt = clamp(P.alt + 118 * dt, 95, 880);
        P.boost = clamp(P.boost + 24 * dt, 0, 100);
        if (!o.used && o.z < 150) {
          o.used = true; bumpCombo(); Audio8.fish();
          burst(o.x, P.alt, 90, ['#80ffdb', '#bdf3ff', '#ffffff'], 26, 1.0);
          addScore(200, 640, 300, 'THERMAL LIFT +BOOST');
        }
      }
    }

    // --- controls: keyboard + mouse steering ---
    const k = S.keys;
    let bankIn = (k.ArrowRight || k.d ? 1 : 0) - (k.ArrowLeft || k.a ? 1 : 0);
    let climbIn = (k.ArrowUp || k.w ? 1 : 0) - (k.ArrowDown || k.s ? 1 : 0);
    const mouseFresh = S.t - S.aim.mouseAt < 4;
    if (mouseFresh && bankIn === 0) bankIn = clamp((S.aim.x - 640) / 300, -1, 1);
    if (mouseFresh && climbIn === 0) climbIn = clamp((360 - S.aim.y) / 240, -1, 1);
    if (k.e) S.throttle = clamp(S.throttle + 46 * dt, -60, 60);
    if (k.q) S.throttle = clamp(S.throttle - 46 * dt, -60, 60);
    const handling = 0.75 + def.handling * 0.07;
    P.x = clamp(P.x + bankIn * 40 * handling * dt + S.windGust * 0.85 * dt, -54, 54);
    P.alt = clamp(P.alt + climbIn * 285 * handling * dt, 95, 880);
    P.hdg = (P.hdg + bankIn * 24 * dt + 360) % 360;
    P.bank = lerp(P.bank, bankIn * 0.62, 1 - Math.pow(0.0018, dt));
    P.pitch = lerp(P.pitch, climbIn * 0.5, 1 - Math.pow(0.002, dt));

    const boosting = (k.Shift || k.shift) && P.boost > 1;
    const cruise = 218 + def.speed * 15 + save.upgrades.engine * 11 + S.throttle;
    const targetSpeed = cruise + (boosting ? 135 : 0);
    P.speed = lerp(P.speed, targetSpeed, 1 - Math.pow(0.01, dt));
    P.boost = clamp(P.boost + (boosting ? -30 : 11 + save.upgrades.engine * 1.6) * dt, 0, 100);
    S.boosting = boosting;
    const worldSpeed = P.speed * 0.56;
    S.dist += worldSpeed * dt * 2.2;
    Audio8.engine(clamp((P.speed - 200) / 280, 0, 1), boosting, true);

    if (P.alt <= 100) { P.alt = 100; if (!S.groundWarnT || S.t - S.groundWarnT > 1.6) { S.groundWarnT = S.t; damage(5, 'TERRAIN SCRAPE'); } }

    // Combo decay.
    if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) S.combo = 0; }

    // --- spawning (always enough objectives reachable) ---
    const alive = (kind) => S.objects.filter((o) => o.kind === kind && o.hp !== 0).length;
    S.spawnT.ring -= dt; S.spawnT.drone -= dt; S.spawnT.fish -= dt; S.spawnT.spire -= dt;
    S.spawnT.pad -= dt; S.spawnT.thermal -= dt; S.spawnT.hamlet -= dt;
    if (!S.landing) { // no new objective objects on the landing approach
      if (S.spawnT.ring <= 0 && S.counts.rings + alive('ring') < m.rings + 1) { spawnRing(); S.spawnT.ring = 4.4; }
      if (S.spawnT.drone <= 0 && S.counts.drones + alive('drone') < m.drones + 1) { spawnDrone(); S.spawnT.drone = 5.2; }
      if (S.spawnT.fish <= 0 && S.counts.fish + alive('fish') < m.fish + 3) { spawnFishTrail(); S.spawnT.fish = 6.4; }
      if (S.spawnT.spire <= 0) { if (Math.random() < m.spires) spawnSpire(); S.spawnT.spire = 3.1; }
      if (S.spawnT.pad <= 0 && S.counts.cargo < m.cargo && alive('pad') < 2) { spawnPad(); S.spawnT.pad = 6.0; }
      else if (S.spawnT.pad <= 0) S.spawnT.pad = 2.5;
    }
    if (S.spawnT.hamlet <= 0 && alive('hamlet') < 2) { spawnHamlet(); S.spawnT.hamlet = 16; }
    else if (S.spawnT.hamlet <= 0) S.spawnT.hamlet = 5;
    if (S.spawnT.thermal <= 0 && alive('thermal') < 2) { spawnThermal(); S.spawnT.thermal = 11; }
    else if (S.spawnT.thermal <= 0) S.spawnT.thermal = 4;
    if (S.landing && alive('gate') === 0) spawnGate(850);

    // --- firing ---
    S.fireT -= dt;
    const firing = k[' '] || S.mouseDown;
    if (firing && S.fireT <= 0 && S.countdown <= 0) {
      S.fireT = 1 / (6 + def.fire * 0.85);
      S.wingSide *= -1;
      const tx = P.x + (S.aim.x - 640) / 26;
      const talt = P.alt + (360 - S.aim.y) * 1.15;
      S.bullets.push({ x: P.x + S.wingSide * 7, alt: P.alt + 6, z: 36,
        vx: (tx - P.x) * 1.15, valt: (talt - P.alt) * 1.15, vz: 660 });
      Audio8.shoot();
    }

    // --- wingmen: two penguin wingmen in formation add aimed fire ---
    S.wingT -= dt;
    if (S.wingT <= 0 && S.countdown <= 0 && !S.landing) {
      const target = S.objects
        .filter((o) => o.kind === 'drone' && o.hp > 0 && o.z > 90 && o.z < 760)
        .sort((a, b) => a.z - b.z)[0];
      if (target) {
        S.wingT = 2.3; S.wingShots++;
        const side = S.wingShots % 2 ? -1 : 1;
        S.bullets.push({ x: P.x + side * 19, alt: P.alt - 12, z: 30,
          vx: (target.x - (P.x + side * 19)) * 1.05,
          valt: (target.alt - (P.alt - 12)) * 1.05, vz: 640 });
        Audio8.shoot();
      } else S.wingT = 0.5;
    }

    // --- objects ---
    const hy = horizonY();
    for (const o of S.objects) {
      o.z -= worldSpeed * dt;
      if (o.kind === 'drone') {
        o.flash = Math.max(0, (o.flash || 0) - dt);
        o.x += clamp(P.x - o.x, -1, 1) * 2.6 * dt + Math.sin(S.t * 2.1 + o.ph) * 3.2 * dt;
        o.alt += clamp(P.alt - o.alt, -1, 1) * 26 * dt + Math.cos(S.t * 1.7 + o.ph) * 22 * dt;
        o.fireT -= dt;
        if (o.fireT <= 0 && o.z < 560 && o.z > 90 && S.countdown <= 0 && !S.landing) {
          o.fireT = m.droneFire * rand(0.8, 1.25);
          S.ebullets.push({ x: o.x, alt: o.alt, z: o.z });
          Audio8.enemyShoot();
        }
      }
      if (o.z < 14 && !o.passed) {
        o.passed = true;
        const pr = project(o, hy);
        if (o.kind === 'ring') {
          if (Math.abs(o.x - P.x) < 16 && Math.abs(o.alt - P.alt) < 118) {
            S.counts.rings++; bumpCombo(); Audio8.ring(S.combo);
            burst(o.x, o.alt, 60, ['#ffe66d', '#ffb703', '#ffffff'], 30, 1.1);
            addScore(500, 640, 250, 'RING!');
            if (S.combo >= 3) popup(640, 306, `COMBO ×${S.combo}`, '#80ffdb', true);
          } else {
            Audio8.miss(); popup(pr.x, clamp(pr.y, 140, 560), 'RING MISSED', '#ff8fa3');
            breakCombo(640, 300, 'MISSED RING');
          }
        } else if (o.kind === 'fish') {
          const magnet = 13 + save.upgrades.magnet * 3.4;
          if (Math.abs(o.x - P.x) < magnet && Math.abs(o.alt - P.alt) < 92 + save.upgrades.magnet * 14) {
            S.counts.fish++; bumpCombo(); Audio8.fish();
            burst(o.x, o.alt, 50, ['#ffe66d', '#80ffdb'], 14, 0.7);
            addScore(150 + save.upgrades.magnet * 25, pr.x, clamp(pr.y, 150, 560), 'FISH');
            P.boost = clamp(P.boost + 7, 0, 100);
          }
        } else if (o.kind === 'spire') {
          if (Math.abs(o.x - P.x) < 10 && P.alt < o.height) {
            burst(P.x, P.alt, 40, ['#bfe6ff', '#ffffff', '#ff8fa3'], 34, 1.2);
            damage(16, 'ICE SPIRE HIT');
          } else if (Math.abs(o.x - P.x) < 19 && P.alt >= o.height && P.alt < o.height + 170) {
            bumpCombo(); addScore(100, pr.x, clamp(pr.y, 160, 540), 'CLOSE!');
          }
        } else if (o.kind === 'gate') {
          if (S.landing) { resolveGate(o); if (S.result) return; }
        } else if (o.kind === 'hamlet') {
          if (Math.abs(o.x - P.x) < 40) {
            S.counts.hamlets++; bumpCombo(); Audio8.ring(S.combo);
            burst(o.x, 150, 70, ['#ffb703', '#ff8fab', '#38e08a', '#4cc9f0'], 42, 1.3);
            addScore(300, 640, 250, 'LANTERN FESTIVAL!');
            popup(640, 306, `🏮 ${o.name.toUpperCase()} SALUTES THE PATROL!`, '#ffd9a0', true);
          } else popup(pr.x, 560, `🏮 ${o.name} — festival missed`, '#bfe6ff');
        } else if (o.kind === 'pad') {
          if (S.counts.cargo < m.cargo && !S.landing)
            popup(pr.x, 560, '📦 PAD PASSED — NEXT ONE COMING', '#bfe6ff');
        } else if (o.kind === 'drone') {
          if (Math.abs(o.x - P.x) < 11 && Math.abs(o.alt - P.alt) < 100) {
            burst(o.x, o.alt, 40, ['#ff8fa3', '#ffb703', '#ffffff'], 40, 1.3);
            o.hp = 0; S.counts.drones++;
            damage(14, 'DRONE COLLISION');
          } else popup(pr.x, clamp(pr.y, 140, 520), 'DRONE ESCAPED', '#bfe6ff');
        }
        if (objectivesDone()) { maybeComplete(); }
      }
    }
    S.objects = S.objects.filter((o) => o.z > -40 && o.hp !== 0);

    // --- bullets vs drones ---
    for (const b of S.bullets) {
      b.z += b.vz * dt; b.x += b.vx * dt; b.alt += b.valt * dt;
      for (const o of S.objects) {
        if (o.kind !== 'drone' || o.hp <= 0) continue;
        if (Math.abs(b.z - o.z) < 58 && Math.abs(b.x - o.x) < 17 && Math.abs(b.alt - o.alt) < 118) {
          b.z = 9999; o.hp--; o.flash = 0.14;
          burst(o.x, o.alt, o.z, ['#ffe66d', '#ff8fa3'], 12, 0.8);
          if (o.hp <= 0) {
            S.counts.drones++; bumpCombo(); Audio8.explosion();
            burst(o.x, o.alt, o.z, ['#ffb703', '#fb8500', '#ff5964', '#ffffff'], 46, 1.5);
            const pr = project(o, hy);
            addScore(400, clamp(pr.x, 200, 1080), clamp(pr.y, 150, 520), 'DRONE SPLASHED!');
            if (objectivesDone()) { maybeComplete(); }
          }
          break;
        }
      }
    }
    S.bullets = S.bullets.filter((b) => b.z < 1050);
    S.objects = S.objects.filter((o) => o.hp !== 0);

    // --- enemy fire ---
    for (const e of S.ebullets) {
      e.z -= (worldSpeed + 300) * dt;
      e.x += clamp(P.x - e.x, -1, 1) * 5.5 * dt;
      e.alt += clamp(P.alt - e.alt, -1, 1) * 55 * dt;
      if (e.z < 16 && !e.passed) {
        e.passed = true;
        if (Math.abs(e.x - P.x) < 11 && Math.abs(e.alt - P.alt) < 96) damage(7, 'DRONE FIRE');
      }
    }
    S.ebullets = S.ebullets.filter((e) => e.z > -30);

    // Falling cargo crates (parachute animation toward the pad).
    for (const c of S.crates) {
      c.t += dt / 0.95;
      const k = Math.min(1, c.t);
      c.x = lerp(c.x, c.tx, dt * 2.2);
      c.z = lerp(c.z, c.tz, dt * 2.2);
      c.alt = Math.max(24, c.alt - 430 * dt);
      if (k >= 1 && !c.landed) {
        c.landed = true;
        burst(c.tx, 60, Math.max(70, c.tz), c.hit ? ['#38e08a', '#ffffff'] : ['#ffb703', '#ffffff'], 18, 0.9);
      }
    }
    S.crates = S.crates.filter((c) => c.t < 1.25);

    stepFx(dt);
    updateHint();
    updateHud();
  }

  function stepFx(dt) {
    for (const p of S.particles) {
      p.life -= dt; p.x += p.vx * dt; p.alt += p.valt * dt; p.z += p.vz * dt; p.valt -= 130 * dt;
    }
    S.particles = S.particles.filter((p) => p.life > 0);
    for (const p of S.popups) { p.life -= dt; p.y -= 42 * dt; }
    S.popups = S.popups.filter((p) => p.life > 0);
    S.shake = Math.max(0, S.shake - 42 * dt);
    S.hitFlash = Math.max(0, S.hitFlash - 2.4 * dt);
  }

  function updateHint() {
    const el = $('hint-bar');
    if (S.landing) { el.textContent = '🛬 LANDING: dive low, centre up, fly through the LAND gate!'; return; }
    if (S.mission.id !== 1 || S.runT > 34) { if (el.textContent && !S.freeze) el.textContent = ''; return; }
    const hints = [
      '🕹️ Steer with W A S D or the mouse — line up the golden ring!',
      '📦 Green pad ahead? Press C to drop cargo · 🌪️ ride thermals for lift!',
      '🛸 Drones ahead — hold SPACE or click to fire!',
      '🚀 SHIFT boosts · F barrel roll · V photo pass over 🏮 hamlets · land through the LAND gate!',
    ];
    const step = S.counts.rings === 0 ? 0 : S.counts.cargo === 0 ? 1 : S.counts.drones === 0 ? 2 : 3;
    el.textContent = hints[step];
  }

  // ---------------- HUD ----------------
  let lastHdgShown = -99;
  function updateHud(force = false) {
    const m = S.mission, P = S.plane;
    $('obj-rings').innerHTML = `⭕ RINGS <b>${Math.min(S.counts.rings, m.rings)}/${m.rings}</b>`;
    $('obj-drones').innerHTML = `🛸 DRONES <b>${Math.min(S.counts.drones, m.drones)}/${m.drones}</b>`;
    $('obj-fish').innerHTML = `🐟 FISH <b>${Math.min(S.counts.fish, m.fish)}/${m.fish}</b>`;
    $('obj-cargo').innerHTML = `📦 CARGO <b>${Math.min(S.counts.cargo, m.cargo)}/${m.cargo}</b> ×${S.cargoStock}`;
    $('obj-festival').innerHTML =
      `🏮 FESTIVAL <b>${S.counts.hamlets}</b> 📸 <b>${S.counts.photos}</b> 🌀 <b>${S.counts.rolls}</b>`;
    $('obj-landing').classList.toggle('hidden', !S.landing);
    $('obj-rings').classList.toggle('done', S.counts.rings >= m.rings);
    $('obj-drones').classList.toggle('done', S.counts.drones >= m.drones);
    $('obj-fish').classList.toggle('done', S.counts.fish >= m.fish);
    $('obj-cargo').classList.toggle('done', S.counts.cargo >= m.cargo);
    const windEl = $('wind-value');
    if (S.inThermal) { windEl.textContent = '🌪️ THERMAL LIFT'; windEl.classList.add('thermal'); }
    else {
      windEl.textContent = `WIND ${S.windGust >= 0 ? '→' : '←'} ${Math.abs(Math.round(S.windGust))} KT`;
      windEl.classList.remove('thermal');
    }
    drawRadar();
    $('score-value').textContent = fmt(S.score);
    $('combo-value').textContent = S.combo > 1 ? `COMBO ×${S.combo}` : 'COMBO ×1';
    $('combo-value').style.color = S.combo >= 6 ? '#80ffdb' : '#ffb703';
    $('alt-value').textContent = fmt(P.alt);
    $('spd-value').textContent = fmt(P.speed);
    $('alt-fill').style.height = `${clamp(P.alt / 900 * 100, 0, 100)}%`;
    $('spd-fill').style.height = `${clamp((P.speed - 150) / 380 * 100, 0, 100)}%`;
    $('hull-fill').style.width = `${clamp(P.hull / P.maxHull * 100, 0, 100)}%`;
    $('hull-fill').classList.toggle('low', P.hull / P.maxHull < 0.32);
    $('hull-value').textContent = `${Math.ceil(P.hull)}`;
    $('boost-fill').style.width = `${P.boost}%`;
    $('boost-value').textContent = P.boost > 92 ? 'READY' : `${Math.round(P.boost)}%`;
    const t = Math.max(0, Math.ceil(S.timer));
    $('timer-value').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    $('timer-value').classList.toggle('low', S.timer <= 15);
    $('gold-value').textContent = `🪙 ${fmt(save.gold)}`;
    $('vignette').style.opacity = String(clamp(S.hitFlash * 0.85 +
      (P.hull / P.maxHull < 0.3 ? 0.4 + Math.sin(S.t * 6) * 0.18 : 0), 0, 1));
    const hdg = Math.round(P.hdg);
    if (force || Math.abs(hdg - lastHdgShown) >= 1) {
      lastHdgShown = hdg;
      $('hud-hdg').textContent = `HDG ${String(hdg).padStart(3, '0')}°`;
      const cards = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      let html = '';
      for (let d = -60; d <= 60; d += 5) {
        const val = ((Math.round((hdg + d) / 5) * 5) % 360 + 360) % 360;
        const label = cards[val] || (val % 30 === 0 ? String(val / 10).padStart(2, '0') : '|');
        html += `<span class="tick ${cards[val] ? 'card' : ''}" style="left:${50 + d / 120 * 100}%">${label}</span>`;
      }
      $('compass-strip').innerHTML = html;
    }
  }

  // Radar scope under the compass: gold rings, red drones, green cargo pads,
  // cyan thermals, white LAND gate; plane marker centre-bottom.
  function drawRadar() {
    const rc = $('radar-cv'); if (!rc) return;
    const r = rc.getContext('2d'), W = rc.width, H = rc.height, m = S.mission;
    r.clearRect(0, 0, W, H);
    r.fillStyle = 'rgba(4,32,40,0.95)'; r.fillRect(0, 0, W, H);
    r.strokeStyle = 'rgba(128,255,219,0.35)'; r.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      r.beginPath(); r.ellipse(W / 2, H - 4, (W / 2 - 6) * i / 3, (H - 8) * i / 3, 0, Math.PI, 7); r.stroke();
    }
    r.beginPath(); r.moveTo(W / 2, H - 4); r.lineTo(W / 2, 2); r.stroke();
    // Sweep.
    const sa = -Math.PI / 2 + Math.sin(S.t * 1.6) * 1.15;
    r.strokeStyle = 'rgba(128,255,219,0.75)'; r.lineWidth = 2;
    r.beginPath(); r.moveTo(W / 2, H - 4);
    r.lineTo(W / 2 + Math.cos(sa) * (W / 2 - 8), H - 4 + Math.sin(sa) * (H - 10)); r.stroke();
    const blip = (o, color, size, shape) => {
      const x = clamp(W / 2 + (o.x - S.plane.x) / 58 * (W / 2 - 10), 6, W - 6);
      const y = clamp(H - 6 - clamp(o.z, 0, 1050) / 1050 * (H - 14), 5, H - 6);
      r.fillStyle = color;
      if (shape === 'sq') r.fillRect(x - size, y - size, size * 2, size * 2);
      else if (shape === 'dia') {
        r.beginPath(); r.moveTo(x, y - size - 2); r.lineTo(x + size + 2, y);
        r.lineTo(x, y + size + 2); r.lineTo(x - size - 2, y); r.closePath(); r.fill();
      } else { r.beginPath(); r.arc(x, y, size, 0, 7); r.fill(); }
    };
    for (const o of S.objects) {
      if (o.hp === 0 || o.z < -20) continue;
      if (o.kind === 'ring') blip(o, '#ffb703', 4.2, 'o');
      else if (o.kind === 'drone') blip(o, '#ff5964', 3.8, 'o');
      else if (o.kind === 'pad') blip(o, '#38e08a', 4.4, 'sq');
      else if (o.kind === 'thermal') blip(o, '#4cc9f0', 3.4, 'o');
      else if (o.kind === 'gate') blip(o, '#ffffff', 5, 'dia');
      else if (o.kind === 'fish') blip(o, 'rgba(255,230,109,0.75)', 2.2, 'o');
      else if (o.kind === 'hamlet') blip(o, '#ffb703', 5, 'dia');
    }
    // Plane marker, centre-bottom.
    r.fillStyle = '#ffffff';
    r.beginPath(); r.moveTo(W / 2, H - 13); r.lineTo(W / 2 - 6, H - 2); r.lineTo(W / 2 + 6, H - 2);
    r.closePath(); r.fill();
    // Next-objective readout.
    const nearest = (kind) => S.objects.filter((o) => o.kind === kind && o.hp !== 0 && o.z > 0)
      .sort((a, b) => a.z - b.z)[0];
    let label = 'PATROL CLEAR';
    if (S.landing) { const g = nearest('gate'); label = g ? `LANDING ${Math.round(g.z)}m` : 'LANDING'; }
    else {
      const cands = [];
      if (S.counts.rings < m.rings && nearest('ring')) cands.push([nearest('ring').z, `NEXT RING ${Math.round(nearest('ring').z)}m`]);
      if (S.counts.cargo < m.cargo && nearest('pad')) cands.push([nearest('pad').z, `CARGO PAD ${Math.round(nearest('pad').z)}m`]);
      if (S.counts.drones < m.drones && nearest('drone')) cands.push([nearest('drone').z * 1.6, `NEXT DRONE ${Math.round(nearest('drone').z)}m`]);
      const ham = nearest('hamlet');
      if (ham && ham.z < 680 && !ham.photo) cands.push([ham.z * 0.85, `🏮 ${ham.name.toUpperCase()} ${Math.round(ham.z)}m · V PHOTO`]);
      if (cands.length) label = cands.sort((a, b) => a[0] - b[0])[0][1];
    }
    $('radar-next').textContent = label;
  }

  // ---------------- rendering ----------------
  function render(dt) {
    const m = S.mission, pal = m.pal, P = S.plane;
    const hy = horizonY();
    ctx.save();
    if (S.shake > 0.2) ctx.translate(rand(-S.shake, S.shake), rand(-S.shake, S.shake) * 0.7);
    Art.sky(ctx, pal, m, S.t, hy);
    Art.ridge(ctx, hy, pal.far, 150, 0.55, P.hdg, 7, m.id !== 5);
    Art.ridge(ctx, hy, pal.near, 92, 1.15, P.hdg, 23, m.id !== 5);
    Art.ground(ctx, pal, m, hy, S.dist, P.x, S.t);

    // World objects, far to near.
    const sorted = [...S.objects].sort((a, b) => b.z - a.z);
    let nextRing = sorted.filter((o) => o.kind === 'ring').sort((a, b) => a.z - b.z)[0];
    for (const o of sorted) {
      const pr = project(o, hy);
      if (pr.x < -260 || pr.x > 1540) continue;
      if (o.kind === 'ring') Art.ring(ctx, pr.x, pr.y, 30 * pr.scale, S.t, o === nextRing);
      else if (o.kind === 'drone') Art.drone(ctx, pr.x, pr.y, 13 * pr.scale, o.hp, o.maxHp, S.t, o.flash || 0);
      else if (o.kind === 'fish') Art.fish(ctx, pr.x, pr.y, 9.5 * pr.scale, S.t);
      else if (o.kind === 'spire') {
        const base = project({ x: o.x, alt: 0, z: o.z }, hy);
        const top = project({ x: o.x, alt: o.height, z: o.z }, hy);
        Art.spire(ctx, pr.x, base.y, top.y, 30 * pr.scale, m);
      } else if (o.kind === 'pad') {
        const groundY = Math.min(652, project({ x: o.x, alt: 0, z: o.z }, hy).y);
        Art.pad(ctx, pr.x, groundY, pr.scale, S.t);
      } else if (o.kind === 'thermal') {
        const groundY = Math.min(700, project({ x: o.x, alt: 0, z: o.z }, hy).y);
        const topY = project({ x: o.x, alt: 920, z: o.z }, hy).y;
        Art.thermal(ctx, pr.x, groundY, Math.max(-30, topY), pr.scale, S.t, o.z < 680);
      } else if (o.kind === 'hamlet') {
        const groundY = Math.min(624, project({ x: o.x, alt: 0, z: o.z }, hy).y);
        Art.hamlet(ctx, pr.x, groundY, pr.scale, S.t, o.name, o.photo);
      } else if (o.kind === 'gate') {
        const groundY = Math.min(696, project({ x: o.x, alt: 0, z: o.z }, hy).y);
        const topY = project({ x: o.x, alt: 400, z: o.z }, hy).y;
        Art.gate(ctx, pr.x, groundY, topY, 25 * pr.scale * 4.6, pr.scale, S.t);
      }
    }

    // Falling cargo crates.
    for (const c of S.crates) {
      const pr = project(c, hy);
      Art.crate(ctx, pr.x, pr.y, Math.max(9, 11 * pr.scale), S.t);
    }

    // Tracer fire both ways.
    ctx.lineCap = 'round';
    for (const b of S.bullets) {
      const pr = project(b, hy);
      ctx.strokeStyle = 'rgba(255,230,109,0.95)'; ctx.lineWidth = Math.max(2, pr.scale * 1.05);
      ctx.beginPath(); ctx.moveTo(pr.x, pr.y + 9 * pr.scale); ctx.lineTo(pr.x, pr.y); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, Math.max(1.6, pr.scale * 1.2), 0, 7); ctx.fill();
    }
    for (const e of S.ebullets) {
      const pr = project(e, hy);
      const r = Math.max(3, pr.scale * 3.4);
      const g = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, r * 2.4);
      g.addColorStop(0, 'rgba(255,120,140,0.95)'); g.addColorStop(1, 'rgba(255,40,80,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 2.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff0f3';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, r * 0.55, 0, 7); ctx.fill();
    }

    // Particles (explosions, ring sparkles).
    for (const p of S.particles) {
      const pr = project(p, hy);
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, p.size * pr.scale * 0.8, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Aircraft shadow, then the aircraft itself (chase view).
    const planeY = S.attract ? 566 : 502 - P.pitch * 44 + Math.sin(S.t * 2.2) * 4;
    const planeX = 640 + P.bank * 26;
    const shadowScale = clamp(1.25 - P.alt / 1100, 0.35, 1.1);
    ctx.fillStyle = 'rgba(6,12,34,0.35)';
    ctx.beginPath();
    ctx.ellipse(planeX - P.bank * 60, Math.min(706, hy + 300 + P.alt * 0.16),
      190 * shadowScale, 30 * shadowScale, 0, 0, 7); ctx.fill();
    const rollAngle = S.rollT > 0 ? (1 - S.rollT / 0.75) * Math.PI * 2 : 0;
    // Wingmen first (behind the lead): red Cub left, Galaxy jet right,
    // bobbing in formation and rolling a beat after the lead.
    if (!S.attract || S.screen === 'title') {
      const wob = Math.sin(S.t * 2.6) * 7;
      Art.plane(ctx, planeX - 338, planeY - 96 + wob, 40, P.bank * 0.85 + rollAngle * 0.92,
        P.pitch, PLANES[0], S.t + 1.3, 0.3, 0.5);
      Art.plane(ctx, planeX + 338, planeY - 96 - wob, 40, P.bank * 0.85 + rollAngle * 0.92,
        P.pitch, PLANES[2], S.t + 2.6, 0.3, 0.5);
      // Formation labels so the wingmen read at screenshot size.
      ctx.font = '900 17px "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,12,34,0.8)';
      ctx.strokeText('🐧 WINGMAN', planeX - 338, planeY - 162 + wob);
      ctx.fillStyle = '#ffd9a0'; ctx.fillText('🐧 WINGMAN', planeX - 338, planeY - 162 + wob);
      ctx.strokeText('🐧 WINGMAN', planeX + 338, planeY - 162 - wob);
      ctx.fillText('🐧 WINGMAN', planeX + 338, planeY - 162 - wob);
    }
    Art.plane(ctx, planeX, planeY, S.attract ? 66 : 88, P.bank + rollAngle, P.pitch, planeDef(),
      S.t, S.boosting ? 1 : 0.25, clamp((P.speed - 200) / 280, 0, 1));
    // Photo-pass flash + frame corners.
    if (S.photoFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${S.photoFlash * 0.55})`;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.strokeStyle = `rgba(255,255,255,${S.photoFlash})`; ctx.lineWidth = 6;
      [[36, 36, 1, 1], [1244, 36, -1, 1], [36, 684, 1, -1], [1244, 684, -1, -1]]
        .forEach(([x, y, sx, sy]) => {
          ctx.beginPath(); ctx.moveTo(x + sx * 54, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * 54); ctx.stroke();
        });
    }

    // Weather particles + boost speed lines.
    drawWeather(dt);
    if (S.boosting && !S.attract) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 + Math.sin(S.t * 7 + i) * 0.08;
        const r0 = 330 + (i % 5) * 46, r1 = r0 + 90;
        ctx.beginPath();
        ctx.moveTo(640 + Math.cos(a) * r0, 360 + Math.sin(a) * r0 * 0.62);
        ctx.lineTo(640 + Math.cos(a) * r1, 360 + Math.sin(a) * r1 * 0.62);
        ctx.stroke();
      }
    }

    // Score popups.
    ctx.textAlign = 'center';
    for (const p of S.popups) {
      ctx.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1);
      ctx.font = `900 ${p.big ? 44 : 27}px "Segoe UI", system-ui, sans-serif`;
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(6,12,34,0.75)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // Crosshair at the aim point.
    if (S.screen === 'flight') {
      const { x, y } = S.aim;
      ctx.strokeStyle = 'rgba(128,255,219,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 21, 0, 7); ctx.stroke();
      ctx.beginPath();
      [[0, -34, 0, -14], [0, 14, 0, 34], [-34, 0, -14, 0], [14, 0, 34, 0]].forEach(([a, b, c, d]) => {
        ctx.moveTo(x + a, y + b); ctx.lineTo(x + c, y + d);
      });
      ctx.stroke();
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function drawWeather(dt) {
    const w = S.mission.weather;
    const kind = w === 'Blizzard' ? 'blizzard' : w === 'Light snow' ? 'snow'
      : w === 'Ashfall' ? 'ash' : w === 'Aurora' ? 'sparkle' : 'mote';
    const n = kind === 'blizzard' ? 150 : kind === 'snow' ? 95 : kind === 'ash' ? 110 : 42;
    for (let i = 0; i < n; i++) {
      const p = S.weather[i];
      if (!S.freeze) {
        const fall = kind === 'blizzard' ? 330 : kind === 'ash' ? 95 : 130;
        p.y += fall * p.s * dt;
        p.x += (kind === 'blizzard' ? -260 : Math.sin(S.t * 1.4 + p.ph) * 26 - 34) * p.s * dt;
        if (p.y > 730) { p.y = -8; p.x = Math.random() * 1400; }
        if (p.x < -12) p.x = 1292;
      }
      if (kind === 'ash') ctx.fillStyle = i % 5 === 0 ? 'rgba(255,158,87,0.9)' : 'rgba(200,190,185,0.75)';
      else if (kind === 'sparkle') ctx.fillStyle = 'rgba(160,255,220,0.8)';
      else ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (kind === 'blizzard' ? 2.6 : 2.1), 0, 7); ctx.fill();
    }
  }

  // ---------------- input ----------------
  const stage = $('stage');
  function stagePos(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * 1280, y: (e.clientY - r.top) / r.height * 720 };
  }
  stage.addEventListener('mousemove', (e) => {
    const p = stagePos(e); S.aim.x = clamp(p.x, 0, 1280); S.aim.y = clamp(p.y, 0, 720);
    S.aim.mouseAt = S.t;
  });
  stage.addEventListener('mousedown', (e) => {
    Audio8.unlock();
    if (e.target.closest('button')) return;
    if (S.screen === 'flight') S.mouseDown = true;
  });
  window.addEventListener('mouseup', () => { S.mouseDown = false; });
  stage.addEventListener('click', (e) => { if (e.target.closest('button')) e.target.blur(); });

  function setMuted(m) {
    save.muted = m; persist(); Audio8.setMuted(m);
    $('btn-mute').textContent = m ? '🔇' : '🔊';
  }
  $('btn-mute').onclick = () => { Audio8.unlock(); setMuted(!save.muted); };
  $('btn-help').onclick = () => { Audio8.unlock(); Audio8.click(); showHelp(S.screen === 'flight' ? 'flight' : S.screen); };
  $('btn-pause').onclick = () => {
    Audio8.unlock();
    if (S.screen === 'flight') showPause();
    else if (S.screen === 'pause') { setScreen('flight'); overlay.innerHTML = ''; }
  };
  setMuted(!!save.muted);

  window.addEventListener('keydown', (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    S.keys[key] = true;
    if (e.key === 'Shift') S.keys.shift = true;
    Audio8.unlock();
    if (e.repeat) return;
    if (key === 'm') setMuted(!save.muted);
    else if (key === 'p' || e.key === 'Escape') {
      if (S.screen === 'flight') showPause();
      else if (S.screen === 'pause') { setScreen('flight'); overlay.innerHTML = ''; }
    } else if (key === 'h') showHelp(S.screen === 'flight' ? 'flight' : S.screen);
    else if ((key === 'c' || key === 'x') && S.screen === 'flight') dropCargo();
    else if (key === 'f' && S.screen === 'flight') barrelRoll();
    else if (key === 'v' && S.screen === 'flight') photoPass();
    else if (key === 'r' && ['flight', 'pause', 'victory', 'defeat'].includes(S.screen))
      startMission(S.mission.id);
    else if (e.key === 'Enter' && S.screen === 'title') showMissions();
  });
  window.addEventListener('keyup', (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    S.keys[key] = false;
    if (e.key === 'Shift') S.keys.shift = false;
  });

  // ---------------- screenshot setups + test hooks ----------------
  function demoSave() {
    save = Object.assign(defaultSave(), {
      gold: 2450, stars: { 1: 3, 2: 2, 3: 1 }, unlocked: 4,
      owned: ['cub', 'icewing'], plane: 'icewing',
      upgrades: { engine: 3, armor: 2, magnet: 4 }, muted: save.muted,
      medals: ['🏮 Lantern Festival', '📸 Photo Ace', '🌀 Barrel Roll', '📦 Cargo Master'],
    });
  }
  function setupShot(name) {
    if (name === 'title') { demoSave(); showTitle(); }
    else if (name === 'missions') { demoSave(); showMissions(); }
    else if (name === 'hangar') { demoSave(); showHangar(); }
    else if (name === 'help') { demoSave(); showTitle(); showHelp('title'); }
    else if (name === 'cover' || name === 'battle') {
      demoSave(); startMission(4);
      S.countdown = 0; banner(''); S.freeze = true; S.boosting = true;
      Object.assign(S.plane, { x: -6, alt: 642, speed: 318, hdg: 47, bank: -0.3, pitch: 0.16, hull: 82, boost: 64 });
      S.score = 12480; S.combo = 8; S.comboT = 6; S.timer = 96; S.dist = 4200;
      S.counts = { rings: 4, drones: 5, fish: 7, cargo: 2, hamlets: 1, photos: 1, rolls: 2 };
      S.rollT = 0; S.rollCd = 0; S.photoFlash = 0; S.wingShots = 6;
      S.cargoStock = 5; S.cargoReload = 0; S.windGust = 4; S.inThermal = false;
      S.landing = false; S.landingBonus = 0;
      S.objects = [
        { kind: 'ring', x: -4, alt: 660, z: 430, hp: 1 },
        { kind: 'ring', x: 27, alt: 724, z: 885, hp: 1 },
        { kind: 'drone', x: -34, alt: 724, z: 285, hp: 2, maxHp: 3, flash: 0, fireT: 9, ph: 1 },
        { kind: 'drone', x: 34, alt: 716, z: 470, hp: 3, maxHp: 3, flash: 0, fireT: 9, ph: 3 },
        { kind: 'drone', x: -16, alt: 520, z: 720, hp: 3, maxHp: 3, flash: 0, fireT: 9, ph: 5 },
        { kind: 'fish', x: 13, alt: 596, z: 250 }, { kind: 'fish', x: 17, alt: 626, z: 345 },
        { kind: 'fish', x: 21, alt: 642, z: 445 },
        { kind: 'spire', x: -42, alt: 0, z: 390, height: 505 },
        { kind: 'spire', x: 40, alt: 0, z: 640, height: 545 },
        { kind: 'spire', x: -24, alt: 0, z: 870, height: 460 },
        { kind: 'pad', x: 24, alt: 0, z: 430, hp: 1 },
        { kind: 'thermal', x: -47, alt: 0, z: 830, hp: 1, used: false },
        { kind: 'hamlet', x: -33, alt: 0, z: 600, hp: 1, name: 'Crownlight Village', photo: false },
      ];
      S.crates = [{ x: 17, alt: 500, z: 390, tx: 24, tz: 430, t: 0.35, hit: true }];
      S.bullets = [
        { x: -14, alt: 668, z: 150, vx: 0, valt: 0, vz: 0 },
        { x: -20, alt: 686, z: 215, vx: 0, valt: 0, vz: 0 },
        { x: 2, alt: 650, z: 110, vx: 0, valt: 0, vz: 0 },
      ];
      S.ebullets = [{ x: 24, alt: 612, z: 430 }];
      S.particles = []; burst(-34, 724, 285, ['#ffb703', '#fb8500', '#ffffff'], 44, 1.6);
      S.popups = [
        { x: 640, y: 244, text: '+1,200 RING!', color: '#ffe66d', big: true, life: 1.6, max: 1.7 },
        { x: 640, y: 294, text: '🏮 LANTERN FESTIVAL!', color: '#ffd9a0', big: true, life: 1.6, max: 1.7 },
      ];
      S.aim = { x: 700, y: 330, mouseAt: -999 };
      $('hint-bar').textContent = '🏮 V photo pass · 🌀 F barrel roll · 🐧 wingmen cover you · 📦 C cargo drop';
      updateHud(true);
    } else if (name === 'victory') {
      demoSave(); startMission(4);
      S.countdown = 0; banner('');
      S.counts = { rings: 7, drones: 8, fish: 10, cargo: 3, hamlets: 2, photos: 2, rolls: 3 };
      S.cargoStock = 4; S.landing = true; S.landingBonus = 1250;
      S.score = 13850; S.combo = 11; S.timer = 41;
      S.plane.hull = 76; S.plane.alt = 640; S.plane.speed = 318; S.plane.bank = -0.18;
      endMission(true);
      S.freeze = true; updateHud(true);
    } else if (name === 'defeat') {
      demoSave(); startMission(3);
      S.countdown = 0; banner('');
      S.counts = { rings: 4, drones: 3, fish: 5, cargo: 1, hamlets: 1, photos: 0, rolls: 1 };
      S.score = 4320; S.timer = 58; S.plane.hull = 0;
      endMission(false, 'Hull destroyed — the patrol plane went down.');
      S.freeze = true;
    }
    render(0.016);
    return snapshot();
  }

  function snapshot() {
    return {
      mode: S.screen, screen: S.screen, mission: S.mission.id, missionName: S.mission.name,
      score: Math.round(S.score), combo: S.combo,
      alt: Math.round(S.plane.alt), spd: Math.round(S.plane.speed), hdg: Math.round(S.plane.hdg),
      hull: Math.round(S.plane.hull), maxHull: S.plane.maxHull, boost: Math.round(S.plane.boost),
      counts: { ...S.counts },
      objectives: { rings: S.mission.rings, drones: S.mission.drones,
                    fish: S.mission.fish, cargo: S.mission.cargo },
      cargoStock: S.cargoStock, crates: S.crates.length,
      wind: Math.round(S.windGust), thermal: S.inThermal, inThermal: S.inThermal,
      landing: S.landing, landingBonus: S.landingBonus,
      wingmen: 2, wingShots: S.wingShots, rolling: S.rollT > 0, rollCd: Math.round(S.rollCd * 10) / 10,
      hamletsNamed: HAMLETS.length, medals: [...(save.medals || [])],
      kinds: Object.fromEntries(['ring', 'drone', 'fish', 'spire', 'pad', 'thermal', 'gate', 'hamlet']
        .map((k) => [k, S.objects.filter((o) => o.kind === k && o.hp !== 0).length])),
      timer: Math.round(S.timer), gold: save.gold, stars: totalStars(),
      unlocked: save.unlocked, plane: save.plane, owned: [...save.owned],
      upgrades: { ...save.upgrades }, muted: save.muted,
      objects: S.objects.length, bullets: S.bullets.length,
      result: S.result ? { win: S.result.win, stars: S.result.stars, gold: S.result.gold,
                           total: S.result.total, landingBonus: S.result.landingBonus,
                           medals: S.result.medals || [] } : null,
    };
  }

  window.__gugu = {
    snapshot, setupShot, startMission, showTitle, showMissions, showHangar,
    forceVictory() {
      S.counts = { rings: S.mission.rings, drones: S.mission.drones,
                   fish: S.mission.fish, cargo: S.mission.cargo };
      if (!S.landingBonus) S.landingBonus = 900;
      S.score += 6000; endMission(true); return snapshot();
    },
    dropCargo: () => { dropCargo(); return snapshot(); },
    startLanding: () => { startLanding(); return snapshot(); },
    completeObjectives() {
      S.counts = { rings: S.mission.rings, drones: S.mission.drones,
                   fish: S.mission.fish, cargo: S.mission.cargo };
      maybeComplete(); return snapshot();
    },
    passLandingGate() {
      let g = S.objects.find((o) => o.kind === 'gate');
      if (!g) { spawnGate(300, S.plane.x); g = S.objects[S.objects.length - 1]; }
      g.x = S.plane.x; S.plane.alt = Math.min(S.plane.alt, 260);
      resolveGate(g); return snapshot();
    },
    spawnPad: (x = S.plane.x, z = 320) => { spawnPad(z, x); return snapshot(); },
    spawnHamlet: (x = S.plane.x, z = 320) => { spawnHamlet(z, x); return snapshot(); },
    barrelRoll: () => { barrelRoll(); return snapshot(); },
    photoPass: () => { photoPass(); return snapshot(); },
    spawnThermal: (x = S.plane.x, z = 140) => { spawnThermal(z, x); return snapshot(); },
    forceDefeat() { S.plane.hull = 0; endMission(false, 'Hull destroyed — the patrol plane went down.'); return snapshot(); },
    damage: (n) => { damage(n, 'TEST HIT'); return snapshot(); },
    setTimer: (s) => { S.timer = s; return snapshot(); },
  };

  // ---------------- main loop ----------------
  showTitle();
  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (S.freeze) { S.t += dt * 0.25; }
    else update(dt);
    if (!S.attract && S.screen === 'flight' && !S.freeze) { /* HUD updated in update */ }
    render(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
