// Gugu Sky Patrol — all artwork is drawn in code on canvas: aurora skies,
// parallax ridges, perspective terrain with a runway, golden rings, enemy
// drones, ice spires, fish, cargo supply pads, rising thermal columns, the
// ice-runway landing gate, and the penguin-piloted patrol aircraft.
// No images, fonts or libraries are loaded.
'use strict';

const Art = (() => {
  const W = 1280, H = 720;
  // Deterministic pseudo-random from an integer seed (stable scenery).
  const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const lerp = (a, b, t) => a + (b - a) * t;

  function sky(ctx, pal, mission, t, horizonY) {
    const g = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
    g.addColorStop(0, pal.skyTop); g.addColorStop(0.55, pal.skyMid); g.addColorStop(1, pal.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizonY + 42);

    const night = mission.id >= 4;
    if (night || mission.id === 1) { // stars fade in at dusk / night
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 130; i++) {
        const x = rnd(i * 3 + mission.id) * W, y = rnd(i * 7 + 1) * horizonY * 0.75;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i));
        ctx.globalAlpha = (mission.id === 1 ? 0.25 : 0.85) * tw;
        const s = rnd(i * 11) > 0.92 ? 2.4 : 1.3;
        ctx.fillRect(x, y, s, s);
      }
      ctx.globalAlpha = 1;
    }
    if (mission.weather === 'Aurora' || mission.id === 6) aurora(ctx, t, horizonY);

    // Sun / moon with halo.
    const sx = W * 0.78, sy = horizonY * pal.sunY, sr = mission.id >= 6 ? 34 : 46;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr * 4.2);
    halo.addColorStop(0, 'rgba(255,244,200,0.85)');
    halo.addColorStop(0.35, 'rgba(255,220,160,0.28)');
    halo.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, sr * 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.fill();
    if (mission.id === 6) { // moon craters
      ctx.fillStyle = 'rgba(160,170,210,0.5)';
      [[-12, -6, 8], [10, 8, 6], [4, -16, 5]].forEach(([dx, dy, r]) => {
        ctx.beginPath(); ctx.arc(sx + dx, sy + dy, r, 0, 7); ctx.fill();
      });
    }
    // Drifting cloud banks (two parallax layers).
    cloudLayer(ctx, t, horizonY, 0.35, 0.5, mission);
    cloudLayer(ctx, t, horizonY, 0.8, 0.85, mission);
  }

  function aurora(ctx, t, horizonY) {
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      const baseY = 92 + band * 42;
      for (let x = -40; x <= W + 40; x += 32) {
        const y = baseY + Math.sin(x * 0.004 + t * 0.35 + band * 1.7) * 34
                        + Math.sin(x * 0.011 - t * 0.22 + band) * 14;
        x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      for (let x = W + 40; x >= -40; x -= 32) {
        const y = baseY + 92 + band * 26 + Math.sin(x * 0.004 + t * 0.35 + band * 1.7) * 34;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 150);
      const cols = [['rgba(64,255,170,0.52)', 'rgba(64,255,170,0)'],
                    ['rgba(80,200,255,0.40)', 'rgba(80,200,255,0)'],
                    ['rgba(199,125,255,0.34)', 'rgba(199,125,255,0)']][band];
      g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
      ctx.fillStyle = g; ctx.fill();
    }
    void horizonY;
  }

  function cloudLayer(ctx, t, horizonY, par, alpha, mission) {
    ctx.fillStyle = mission.id >= 4 ? 'rgba(40,36,90,0.55)' : 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 9; i++) {
      const speed = 6 + par * 14;
      const x = ((rnd(i * 13 + par * 100) * (W + 420) - t * speed) % (W + 420) + W + 420) % (W + 420) - 210;
      const y = 36 + rnd(i * 17 + par * 50) * horizonY * 0.52;
      const s = (46 + rnd(i * 19) * 66) * (0.6 + par * 0.7);
      ctx.globalAlpha = alpha * (0.55 + rnd(i * 23) * 0.45);
      ctx.beginPath();
      ctx.ellipse(x, y, s, s * 0.32, 0, 0, 7);
      ctx.ellipse(x - s * 0.55, y + s * 0.1, s * 0.62, s * 0.26, 0, 0, 7);
      ctx.ellipse(x + s * 0.58, y + s * 0.08, s * 0.7, s * 0.28, 0, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function ridge(ctx, horizonY, color, amp, par, heading, seed, snow) {
    ctx.beginPath(); ctx.moveTo(-60, horizonY + 4);
    const off = (heading * par) % 160;
    for (let x = -60; x <= W + 60; x += 40) {
      const i = Math.floor((x + off) / 40);
      const peak = 0.35 + rnd(i * 3 + seed) * 0.65;
      const y = horizonY - peak * amp - Math.sin((x + off) * 0.01 + seed) * amp * 0.16;
      ctx.lineTo(x - (off % 40), y);
    }
    ctx.lineTo(W + 60, horizonY + 4); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    if (snow) { // snow caps on the tallest peaks
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let x = -40; x <= W + 40; x += 40) {
        const i = Math.floor((x + off) / 40);
        const peak = 0.35 + rnd(i * 3 + seed) * 0.65;
        if (peak < 0.78) continue;
        const y = horizonY - peak * amp - Math.sin((x + off) * 0.01 + seed) * amp * 0.16;
        const px = x - (off % 40);
        ctx.beginPath();
        ctx.moveTo(px - 17, y + 21); ctx.lineTo(px, y - 1); ctx.lineTo(px + 17, y + 21);
        ctx.lineTo(px + 6, y + 14); ctx.lineTo(px, y + 20); ctx.lineTo(px - 7, y + 13);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  function ground(ctx, pal, mission, horizonY, dist, planeX, t) {
    const g = ctx.createLinearGradient(0, horizonY, 0, H);
    g.addColorStop(0, pal.ground2); g.addColorStop(0.25, pal.ground); g.addColorStop(1, pal.ground);
    ctx.fillStyle = g; ctx.fillRect(0, horizonY, W, H - horizonY);
    const vx = W / 2 - planeX * 3.2; // vanishing point shifts as you bank across

    // Side water / lava sheen band (coast, fjord, canyon river).
    ctx.beginPath();
    ctx.moveTo(0, horizonY); ctx.lineTo(vx - 190, horizonY);
    ctx.lineTo(vx - 640, H); ctx.lineTo(0, H); ctx.closePath();
    ctx.fillStyle = pal.ground2; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) { // sparkle strokes scrolling toward viewer
      const p = ((dist * 0.002 + i / 7) % 1);
      const y = lerp(horizonY + 6, H - 30, p * p);
      const x = lerp(vx - 230, vx - 700, p * p) + rnd(i * 31 + Math.floor(dist * 0.002)) * 130;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + p * 60, y); ctx.stroke();
    }

    // Perspective field lines converging on the vanishing point.
    ctx.strokeStyle = pal.line; ctx.globalAlpha = 0.28; ctx.lineWidth = 2;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(vx + i * 34, horizonY);
      ctx.lineTo(vx + i * 210, H); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Scrolling cross bands (speed sensation).
    for (let i = 0; i < 12; i++) {
      const p = ((dist * 0.0016 + i / 12) % 1);
      const y = lerp(horizonY + 4, H + 30, p * p * p);
      ctx.strokeStyle = pal.line; ctx.globalAlpha = 0.10 + p * 0.30;
      ctx.lineWidth = 1 + p * 5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    runway(ctx, pal, horizonY, vx, dist, t);
    pines(ctx, pal, mission, horizonY, vx, dist);
  }

  function runway(ctx, pal, horizonY, vx, dist, t) {
    // The home runway ahead: dark strip, threshold bars, scrolling centreline,
    // edge lights — the "runway ahead" the patrol launches from and returns to.
    const topW = 26, botW = 228;
    ctx.beginPath();
    ctx.moveTo(vx - topW, horizonY + 2); ctx.lineTo(vx + topW, horizonY + 2);
    ctx.lineTo(vx + botW, H); ctx.lineTo(vx - botW, H); ctx.closePath();
    ctx.fillStyle = '#2b3245'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.stroke();
    // Threshold piano keys near the far end.
    ctx.fillStyle = '#ffffff';
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      ctx.fillRect(vx + i * 8 - 2.5, horizonY + 10, 5, 16);
    }
    // Centreline dashes rushing past.
    for (let i = 0; i < 9; i++) {
      const p = ((dist * 0.0022 + i / 9) % 1);
      const y = lerp(horizonY + 8, H + 40, p * p * p);
      const w = lerp(3, 20, p), len = lerp(4, 64, p);
      ctx.globalAlpha = 0.35 + p * 0.65;
      ctx.fillRect(vx - w / 2, y, w, len);
    }
    ctx.globalAlpha = 1;
    // Edge lights, alternating blink.
    for (let i = 0; i < 8; i++) {
      const p = i / 7, y = lerp(horizonY + 6, H - 6, p * p);
      const half = lerp(topW, botW, p * p);
      const on = Math.sin(t * 4 + i * 1.4) > -0.2;
      ctx.fillStyle = on ? '#ffe66d' : '#8a7a3a';
      ctx.beginPath(); ctx.arc(vx - half - 8, y, 2 + p * 5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(vx + half + 8, y, 2 + p * 5, 0, 7); ctx.fill();
    }
    void pal;
  }

  function pines(ctx, pal, mission, horizonY, vx, dist) {
    // Rows of pine / ice-shard silhouettes scrolling past on both sides.
    const dark = mission.id >= 4 ? '#0d1b33' : '#1e4634';
    for (let row = 0; row < 10; row++) {
      const p = ((dist * 0.0016 + row / 10) % 1);
      const y = lerp(horizonY + 10, H + 60, p * p * p);
      const s = lerp(4, 74, p * p);
      for (let side = -1; side <= 1; side += 2) {
        for (let k = 0; k < 3; k++) {
          const seed = row * 17 + k * 7 + (side > 0 ? 500 : 0) + Math.floor(dist * 0.0016) * 131;
          if (rnd(seed) < 0.25) continue;
          const spread = lerp(120, 760, p * p) + k * lerp(30, 190, p * p) + rnd(seed + 1) * 60;
          const x = vx + side * spread;
          if (x < -80 || x > W + 80) continue;
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.moveTo(x, y - s); ctx.lineTo(x - s * 0.34, y); ctx.lineTo(x + s * 0.34, y);
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x, y - s * 1.28); ctx.lineTo(x - s * 0.24, y - s * 0.42);
          ctx.lineTo(x + s * 0.24, y - s * 0.42); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath();
          ctx.moveTo(x, y - s * 1.28); ctx.lineTo(x - s * 0.1, y - s * 1.02);
          ctx.lineTo(x + s * 0.1, y - s * 1.02); ctx.closePath(); ctx.fill();
        }
      }
    }
    void pal;
  }

  function ring(ctx, x, y, r, t, next) {
    // Golden target ring: halo, torus, rotating tick marks, chevron guide.
    const pulse = 1 + Math.sin(t * 4) * 0.03;
    r *= pulse;
    const halo = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.7);
    halo.addColorStop(0, 'rgba(255,183,3,0.30)'); halo.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, 7); ctx.fill();
    ctx.lineWidth = Math.max(4, r * 0.16);
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, '#ffe66d'); g.addColorStop(0.5, '#ffb703'); g.addColorStop(1, '#fb8500');
    ctx.strokeStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    ctx.lineWidth = Math.max(2, r * 0.05); ctx.strokeStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, 7); ctx.stroke();
    // Rotating ticks + sparkles.
    ctx.fillStyle = '#fff3c4';
    for (let i = 0; i < 8; i++) {
      const a = t * 1.6 + (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(2, r * 0.07), 0, 7);
      ctx.fill();
    }
    if (next) { // chevrons point the way through the next ring
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(3, r * 0.09);
      const bob = Math.sin(t * 5) * r * 0.06;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.34, y - r * 0.12 + bob); ctx.lineTo(x, y + r * 0.18 + bob);
      ctx.lineTo(x + r * 0.34, y - r * 0.12 + bob); ctx.stroke();
    }
  }

  function drone(ctx, x, y, s, hp, maxHp, t, flash) {
    // Baron Blizzard's quadcopter drone: dark hull, red eye, blurred rotors.
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = '#232946'; ctx.lineWidth = Math.max(2, s * 0.16); ctx.lineCap = 'round';
    [[-1, -0.55], [1, -0.55], [-1, 0.5], [1, 0.5]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx * s * 1.15, dy * s); ctx.stroke();
      ctx.fillStyle = 'rgba(200,220,255,0.35)';
      ctx.beginPath(); ctx.ellipse(dx * s * 1.15, dy * s - s * 0.12, s * 0.62, s * 0.16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#39406e';
      ctx.beginPath(); ctx.arc(dx * s * 1.15, dy * s, s * 0.2, 0, 7); ctx.fill();
    });
    const bodyG = ctx.createLinearGradient(0, -s, 0, s);
    bodyG.addColorStop(0, flash > 0 ? '#ffffff' : '#4a4e7a');
    bodyG.addColorStop(1, flash > 0 ? '#ffd6d6' : '#232946');
    ctx.fillStyle = bodyG;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.95, s * 0.72, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#12172e'; ctx.lineWidth = Math.max(1.5, s * 0.08); ctx.stroke();
    // Red sensor eye tracking you.
    const blink = Math.sin(t * 6 + x * 0.01) > 0.6;
    ctx.fillStyle = blink ? '#ff5964' : '#d90429';
    ctx.beginPath(); ctx.arc(0, -s * 0.08, s * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.18, s * 0.1, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb703'; // hazard stripes
    ctx.fillRect(-s * 0.7, s * 0.42, s * 1.4, s * 0.16);
    ctx.fillStyle = '#232946';
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * s * 0.3 - s * 0.07, s * 0.42, s * 0.14, s * 0.16);
    ctx.restore();
    if (maxHp > 1 && s > 16) { // hull pips
      for (let i = 0; i < maxHp; i++) {
        ctx.fillStyle = i < hp ? '#ff5964' : 'rgba(255,255,255,0.35)';
        ctx.fillRect(x - maxHp * 7 + i * 14, y - s * 1.55, 11, 5);
      }
    }
  }

  function spire(ctx, x, yBase, yTop, w, mission) {
    // Ice / rock spire hazard rising from the terrain.
    const h = yBase - yTop;
    const cols = mission.id === 5 ? ['#6e4a3a', '#4a2e24', '#8a5f47'] : ['#bfe6ff', '#7fc4ea', '#e8f7ff'];
    const shards = [[0, 1, 1], [-0.55, 0.62, 0.55], [0.58, 0.74, 0.6]];
    shards.forEach(([dx, hf, wf], i) => {
      const bx = x + dx * w, top = yBase - h * hf, half = w * wf * 0.5;
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.moveTo(bx - half, yBase); ctx.lineTo(bx - half * 0.18, top + h * 0.16);
      ctx.lineTo(bx, top); ctx.lineTo(bx + half * 0.3, top + h * 0.3);
      ctx.lineTo(bx + half, yBase); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = mission.id === 5 ? 'rgba(40,18,10,0.55)' : 'rgba(24,80,130,0.6)';
      ctx.lineWidth = Math.max(1.5, w * 0.035); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(bx, top); ctx.lineTo(bx + half * 0.3, top + h * 0.3);
      ctx.lineTo(bx + half * 0.12, yBase); ctx.lineTo(bx - half * 0.05, yBase);
      ctx.closePath(); ctx.fill();
    });
  }

  function fish(ctx, x, y, s, t) {
    // Golden fish pickup, tail wagging, sparkle halo.
    ctx.save(); ctx.translate(x, y + Math.sin(t * 3 + x * 0.02) * s * 0.14);
    const wag = Math.sin(t * 9 + x * 0.05) * 0.35;
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 2.1);
    halo.addColorStop(0, 'rgba(255,214,64,0.5)'); halo.addColorStop(1, 'rgba(255,214,64,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, s * 2.1, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); // tail
    ctx.moveTo(-s * 0.8, 0);
    ctx.lineTo(-s * 1.55, -s * (0.62 + wag * 0.3));
    ctx.lineTo(-s * 1.35, 0);
    ctx.lineTo(-s * 1.55, s * (0.62 - wag * 0.3));
    ctx.closePath(); ctx.fill();
    const g = ctx.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, '#ffe66d'); g.addColorStop(1, '#fb8500');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.05, s * 0.62, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fb8500'; // fin + gill
    ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.5); ctx.lineTo(s * 0.25, -s * 0.95);
    ctx.lineTo(s * 0.45, -s * 0.42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,80,0,0.6)'; ctx.lineWidth = Math.max(1.5, s * 0.09);
    ctx.beginPath(); ctx.arc(s * 0.42, 0, s * 0.4, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#1d3557';
    ctx.beginPath(); ctx.arc(s * 0.68, -s * 0.14, s * 0.13, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(s * 0.72, -s * 0.19, s * 0.05, 0, 7); ctx.fill();
    ctx.restore();
  }


  function pad(ctx, x, y, scale, t) {
    // Green cargo supply pad on the ice: glowing ellipse, white ring + cross,
    // stacked supply crates, blinking beacon and a readable label.
    const rx = Math.max(26, 44 * scale), ry = rx * 0.30;
    const halo = ctx.createRadialGradient(x, y, 4, x, y, rx * 1.5);
    halo.addColorStop(0, 'rgba(56,224,138,0.55)'); halo.addColorStop(1, 'rgba(56,224,138,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 1.5, ry * 1.9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#14532d';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.ellipse(x, y - ry * 0.14, rx * 0.92, ry * 0.86, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2.5, scale * 1.7);
    ctx.beginPath(); ctx.ellipse(x, y - ry * 0.14, rx * 0.66, ry * 0.58, 0, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.4, y - ry * 0.14); ctx.lineTo(x + rx * 0.4, y - ry * 0.14);
    ctx.moveTo(x, y - ry * 0.62); ctx.lineTo(x, y + ry * 0.34); ctx.stroke();
    // Supply crates waiting at the pad edge.
    const cs = Math.max(7, scale * 6.5);
    [[-0.78, 0], [-0.62, -0.55], [0.72, -0.1]].forEach(([dx, dy]) => {
      const cx = x + dx * rx, cy = y + dy * ry - cs;
      ctx.fillStyle = '#b07a3f'; ctx.fillRect(cx - cs / 2, cy, cs, cs);
      ctx.strokeStyle = '#6e4517'; ctx.lineWidth = Math.max(1.4, scale * 0.8);
      ctx.strokeRect(cx - cs / 2, cy, cs, cs);
      ctx.beginPath();
      ctx.moveTo(cx - cs / 2, cy); ctx.lineTo(cx + cs / 2, cy + cs);
      ctx.moveTo(cx + cs / 2, cy); ctx.lineTo(cx - cs / 2, cy + cs); ctx.stroke();
    });
    // Beacon mast with blinking light.
    ctx.strokeStyle = '#e8f7ff'; ctx.lineWidth = Math.max(2, scale * 1.2);
    ctx.beginPath(); ctx.moveTo(x + rx * 0.88, y); ctx.lineTo(x + rx * 0.88, y - ry * 2.5); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ffe66d' : '#38e08a';
    ctx.beginPath(); ctx.arc(x + rx * 0.88, y - ry * 2.6, Math.max(3.5, scale * 2.4), 0, 7); ctx.fill();
    // Label.
    const fs = clampFs(10.5 * scale, 13, 26);
    ctx.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = Math.max(3, fs * 0.22); ctx.strokeStyle = 'rgba(6,30,18,0.85)';
    const ly = y - ry * 2.15;
    ctx.strokeText('📦 CARGO PAD', x, ly);
    ctx.fillStyle = '#a7f3c9'; ctx.fillText('📦 CARGO PAD', x, ly);
  }

  function thermal(ctx, x, yBase, yTop, scale, t, near) {
    // Rising thermal column: translucent cyan shaft, spiral rings climbing,
    // upward chevrons and a THERMAL label when close.
    const w = Math.max(20, 21 * scale);
    const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(76,201,240,0)');
    g.addColorStop(0.5, 'rgba(128,255,219,0.46)');
    g.addColorStop(1, 'rgba(76,201,240,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w, yTop, w * 2, yBase - yTop);
    // Spiral rings rising through the column.
    for (let i = 0; i < 7; i++) {
      const p = ((t * 0.34 + i / 7) % 1);
      const y = lerp(yBase, yTop + 14, p);
      const rw = w * (0.55 + 0.45 * Math.sin(p * Math.PI));
      ctx.strokeStyle = `rgba(190,255,240,${0.25 + p * 0.6})`;
      ctx.lineWidth = Math.max(2, scale * 1.5);
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(t * 2.4 + i * 1.9) * w * 0.22, y, rw, rw * 0.30, 0, Math.PI * 0.08, Math.PI * 1.55);
      ctx.stroke();
    }
    // Up chevrons.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = Math.max(2.5, scale * 1.8); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const p = ((t * 0.5 + i / 3) % 1);
      const y = lerp(yBase - 26, yTop + 60, p);
      const cw = w * 0.52;
      ctx.globalAlpha = 0.35 + p * 0.65;
      ctx.beginPath();
      ctx.moveTo(x - cw, y + cw * 0.55); ctx.lineTo(x, y - cw * 0.4); ctx.lineTo(x + cw, y + cw * 0.55);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (near) {
      const fs = clampFs(11 * scale, 14, 27);
      ctx.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      const ly = Math.max(150, Math.min(yBase - 40, yTop + (yBase - yTop) * 0.38));
      ctx.lineWidth = Math.max(3, fs * 0.22); ctx.strokeStyle = 'rgba(4,40,52,0.88)';
      ctx.strokeText('🌪️ THERMAL', x, ly);
      ctx.fillStyle = '#80ffdb'; ctx.fillText('🌪️ THERMAL', x, ly);
    }
  }

  function crate(ctx, x, y, s, t) {
    // Parachute supply crate falling toward a pad.
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(0, -s * 0.95, s * 1.05, Math.PI, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -s * 0.95, s * 0.55, Math.PI, 7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.5, s * 0.09);
    [[-0.95, -0.9], [0, -1.0], [0.95, -0.9]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.moveTo(dx * s, dy * s); ctx.lineTo(0, -s * 0.18); ctx.stroke();
    });
    ctx.fillStyle = '#b07a3f'; ctx.fillRect(-s * 0.62, -s * 0.2, s * 1.24, s * 1.1);
    ctx.strokeStyle = '#6e4517'; ctx.lineWidth = Math.max(1.6, s * 0.11);
    ctx.strokeRect(-s * 0.62, -s * 0.2, s * 1.24, s * 1.1);
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.2); ctx.lineTo(s * 0.62, s * 0.9);
    ctx.moveTo(s * 0.62, -s * 0.2); ctx.lineTo(-s * 0.62, s * 0.9); ctx.stroke();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath(); ctx.arc(0, s * 0.35, s * 0.24, 0, 7); ctx.fill();
    void t;
    ctx.restore();
  }

  function gate(ctx, x, yBase, yTop, halfW, scale, t) {
    // Ice-runway landing gate: twin lit pylons, LAND banner, runway strip
    // with threshold bars and centreline lights between them.
    // Runway strip (perspective trapezoid under the gate).
    ctx.beginPath();
    ctx.moveTo(x - halfW * 0.62, yTop + (yBase - yTop) * 0.42);
    ctx.lineTo(x + halfW * 0.62, yTop + (yBase - yTop) * 0.42);
    ctx.lineTo(x + halfW * 1.25, yBase + 26);
    ctx.lineTo(x - halfW * 1.25, yBase + 26);
    ctx.closePath();
    ctx.fillStyle = 'rgba(24,44,74,0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,255,0.95)'; ctx.lineWidth = Math.max(2.5, scale * 1.6); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) { // centreline dashes
      const p = i / 4, y = lerp(yTop + (yBase - yTop) * 0.5, yBase + 8, p * p);
      const w = lerp(3, 15, p) * Math.max(0.7, scale * 0.55);
      ctx.fillRect(x - w / 2, y, w, lerp(5, 26, p));
    }
    // Pylons.
    [-1, 1].forEach((side) => {
      const px = x + side * halfW;
      const pw = Math.max(9, scale * 7);
      const pg = ctx.createLinearGradient(px - pw, 0, px + pw, 0);
      pg.addColorStop(0, '#7fc4ea'); pg.addColorStop(0.5, '#e8f7ff'); pg.addColorStop(1, '#4a90c4');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(px - pw, yBase); ctx.lineTo(px - pw * 0.45, yTop);
      ctx.lineTo(px + pw * 0.45, yTop); ctx.lineTo(px + pw, yBase);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(10,40,80,0.65)'; ctx.lineWidth = Math.max(1.6, scale); ctx.stroke();
      // Pylon lights, chasing upward.
      for (let i = 0; i < 6; i++) {
        const p = i / 5, y = lerp(yBase - 12, yTop + 14, p);
        ctx.fillStyle = Math.sin(t * 7 - i * 1.3) > 0 ? '#ffe66d' : '#38e08a';
        ctx.beginPath(); ctx.arc(px, y, Math.max(3, scale * 2.3), 0, 7); ctx.fill();
      }
      // Flag on top.
      ctx.fillStyle = side < 0 ? '#e63946' : '#2ec4b6';
      ctx.beginPath();
      ctx.moveTo(px, yTop - Math.max(14, scale * 11));
      ctx.lineTo(px + side * Math.max(22, scale * 17), yTop - Math.max(8, scale * 6.5));
      ctx.lineTo(px, yTop - 2); ctx.closePath(); ctx.fill();
    });
    // LAND banner across the top.
    const bh = Math.max(30, scale * 24);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.roundRect(x - halfW, yTop - bh * 0.62, halfW * 2, bh, Math.max(6, scale * 5));
    ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = Math.max(2, scale * 1.4); ctx.stroke();
    const fs = clampFs(bh * 0.72, 17, 44);
    ctx.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#14213d';
    ctx.fillText('🛬 LAND', x, yTop - bh * 0.62 + bh / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  const clampFs = (v, a, b) => Math.max(a, Math.min(b, v));

  function plane(ctx, x, y, s, bank, pitch, def, t, boost, speedNorm) {
    // Chase view of the patrol aircraft, penguin pilot in the canopy.
    ctx.save(); ctx.translate(x, y); ctx.rotate(bank);
    const u = s; // unit: wingspan ≈ 4.1u
    // Contrails streaming from the wingtips.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
      ctx.lineWidth = u * 0.07;
      ctx.beginPath();
      ctx.moveTo(side * u * 2.0, u * 0.34);
      ctx.quadraticCurveTo(side * u * 2.25, u * 1.15, side * u * (2.3 + speedNorm * 0.5), u * (1.9 + speedNorm));
      ctx.stroke();
    });
    // Main wings (swept), trim stripe + roundel.
    [-1, 1].forEach((side) => {
      const wg = ctx.createLinearGradient(0, -u * 0.2, 0, u * 0.75);
      wg.addColorStop(0, def.wing); wg.addColorStop(1, shade(def.wing, -38));
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(side * u * 0.28, -u * 0.34);
      ctx.lineTo(side * u * 2.05, u * 0.22);
      ctx.lineTo(side * u * 2.12, u * 0.48);
      ctx.lineTo(side * u * 0.34, u * 0.62);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(10,20,50,0.45)'; ctx.lineWidth = u * 0.035; ctx.stroke();
      ctx.fillStyle = def.trim; // trim stripe
      ctx.beginPath();
      ctx.moveTo(side * u * 1.45, u * 0.06); ctx.lineTo(side * u * 2.05, u * 0.22);
      ctx.lineTo(side * u * 2.1, u * 0.4); ctx.lineTo(side * u * 1.5, u * 0.3);
      ctx.closePath(); ctx.fill();
      // Roundel: white disc, penguin dot.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(side * u * 1.05, u * 0.24, u * 0.21, 0, 7); ctx.fill();
      ctx.fillStyle = def.body;
      ctx.beginPath(); ctx.arc(side * u * 1.05, u * 0.24, u * 0.15, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(side * u * 1.05, u * 0.27, u * 0.07, u * 0.1, 0, 0, 7); ctx.fill();
      // Cannon barrel under the wing.
      ctx.fillStyle = '#2b3245';
      ctx.fillRect(side * u * 0.86 - u * 0.045, -u * 0.52, u * 0.09, u * 0.55);
      // Nav light: red left, green right, strobing.
      const on = Math.sin(t * 5) > 0;
      ctx.fillStyle = side < 0 ? (on ? '#ff5964' : '#7a1f2b') : (on ? '#38e08a' : '#14532d');
      ctx.beginPath(); ctx.arc(side * u * 2.08, u * 0.36, u * 0.075, 0, 7); ctx.fill();
    });
    // Horizontal stabilisers.
    [-1, 1].forEach((side) => {
      ctx.fillStyle = shade(def.wing, -18);
      ctx.beginPath();
      ctx.moveTo(side * u * 0.16, u * 0.52); ctx.lineTo(side * u * 0.92, u * 0.86);
      ctx.lineTo(side * u * 0.94, u * 1.02); ctx.lineTo(side * u * 0.18, u * 0.86);
      ctx.closePath(); ctx.fill();
    });
    // Fuselage.
    const fg = ctx.createLinearGradient(-u * 0.42, 0, u * 0.42, 0);
    fg.addColorStop(0, shade(def.body, -34)); fg.addColorStop(0.5, def.body);
    fg.addColorStop(1, shade(def.body, -34));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(0, -u * 1.18);
    ctx.quadraticCurveTo(u * 0.4, -u * 0.72, u * 0.42, u * 0.1);
    ctx.quadraticCurveTo(u * 0.4, u * 0.78, u * 0.2, u * 1.0);
    ctx.lineTo(-u * 0.2, u * 1.0);
    ctx.quadraticCurveTo(-u * 0.4, u * 0.78, -u * 0.42, u * 0.1);
    ctx.quadraticCurveTo(-u * 0.4, -u * 0.72, 0, -u * 1.18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,50,0.4)'; ctx.lineWidth = u * 0.03; ctx.stroke();
    // Spine stripe.
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.moveTo(0, -u * 1.14); ctx.quadraticCurveTo(u * 0.13, -u * 0.4, u * 0.12, u * 0.55);
    ctx.lineTo(-u * 0.12, u * 0.55); ctx.quadraticCurveTo(-u * 0.13, -u * 0.4, 0, -u * 1.14);
    ctx.closePath(); ctx.fill();
    // Vertical tail fin with emblem.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-u * 0.07, u * 0.34); ctx.lineTo(0, -u * 0.28); ctx.lineTo(u * 0.07, u * 0.34);
    ctx.lineTo(u * 0.16, u * 0.92); ctx.lineTo(-u * 0.16, u * 0.92);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,50,0.4)'; ctx.stroke();
    ctx.fillStyle = def.trim;
    star(ctx, 0, u * 0.42, u * 0.17);
    // Canopy bubble + penguin pilot (cap, goggles, scarf in the slipstream).
    const cg = ctx.createRadialGradient(-u * 0.1, -u * 0.72, u * 0.05, 0, -u * 0.55, u * 0.42);
    cg.addColorStop(0, 'rgba(255,255,255,0.95)');
    cg.addColorStop(0.45, def.canopy); cg.addColorStop(1, shade(def.canopy, -55));
    ctx.fillStyle = '#14213d'; // pilot silhouette first
    ctx.beginPath(); ctx.ellipse(0, -u * 0.52, u * 0.21, u * 0.27, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; // face
    ctx.beginPath(); ctx.ellipse(0, -u * 0.5, u * 0.145, u * 0.19, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#14213d'; // eyes
    ctx.beginPath(); ctx.arc(-u * 0.06, -u * 0.56, u * 0.026, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(u * 0.06, -u * 0.56, u * 0.026, 0, 7); ctx.fill();
    ctx.fillStyle = '#fb8500'; // beak
    ctx.beginPath();
    ctx.moveTo(-u * 0.055, -u * 0.47); ctx.lineTo(u * 0.055, -u * 0.47); ctx.lineTo(0, -u * 0.38);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a4b2a'; // aviator cap
    ctx.beginPath(); ctx.ellipse(0, -u * 0.66, u * 0.22, u * 0.13, 0, Math.PI, 7); ctx.fill();
    ctx.strokeStyle = '#5c3317'; ctx.lineWidth = u * 0.045; // goggle strap + lenses
    ctx.beginPath(); ctx.moveTo(-u * 0.2, -u * 0.64); ctx.lineTo(u * 0.2, -u * 0.64); ctx.stroke();
    ctx.fillStyle = 'rgba(140,220,255,0.9)';
    ctx.beginPath(); ctx.arc(-u * 0.085, -u * 0.63, u * 0.062, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(u * 0.085, -u * 0.63, u * 0.062, 0, 7); ctx.fill();
    // Scarf streaming behind (animated wave).
    ctx.strokeStyle = '#e63946'; ctx.lineWidth = u * 0.13; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(u * 0.14, -u * 0.34);
    ctx.quadraticCurveTo(u * 0.55, -u * 0.1 + Math.sin(t * 9) * u * 0.09,
                         u * 0.72, u * 0.34 + Math.sin(t * 9 + 1.4) * u * 0.13);
    ctx.stroke();
    // Canopy glass sheen over the pilot.
    ctx.globalAlpha = 0.38; ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.3, u * 0.42, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = u * 0.03;
    ctx.beginPath(); ctx.ellipse(0, -u * 0.55, u * 0.3, u * 0.42, 0, 0, 7); ctx.stroke();
    // Twin exhausts + boost flames.
    [-1, 1].forEach((side) => {
      const ex = side * u * 0.3, ey = u * 0.92;
      if (boost > 0.03) {
        const fl = u * (0.55 + boost * 1.15) * (0.88 + Math.random() * 0.24);
        const fgr = ctx.createLinearGradient(0, ey, 0, ey + fl);
        fgr.addColorStop(0, 'rgba(255,255,255,0.95)');
        fgr.addColorStop(0.3, 'rgba(120,220,255,0.9)');
        fgr.addColorStop(0.65, 'rgba(255,160,60,0.75)');
        fgr.addColorStop(1, 'rgba(255,80,40,0)');
        ctx.fillStyle = fgr;
        ctx.beginPath();
        ctx.moveTo(ex - u * 0.13, ey); ctx.lineTo(ex + u * 0.13, ey);
        ctx.lineTo(ex, ey + fl); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#1b2436';
      ctx.beginPath(); ctx.ellipse(ex, ey, u * 0.14, u * 0.1, 0, 0, 7); ctx.fill();
      ctx.fillStyle = boost > 0.03 ? '#bdf3ff' : '#ff9e57';
      ctx.beginPath(); ctx.ellipse(ex, ey, u * 0.08, u * 0.055, 0, 0, 7); ctx.fill();
    });
    void pitch;
    ctx.restore();
  }

  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 ? r * 0.45 : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const cl = (v) => Math.max(0, Math.min(255, v));
    const r = cl((n >> 16) + amt), g = cl(((n >> 8) & 255) + amt), b = cl((n & 255) + amt);
    return `rgb(${r},${g},${b})`;
  }

  function hamlet(ctx, x, y, scale, t, name, photographed) {
    // Lantern-festival fjord hamlet: snow-roofed houses with lit windows,
    // strings of coloured lanterns, a harbour of approach strobes chasing
    // toward the patrol route, and the hamlet's name on a festival banner.
    const w = Math.min(360, 128 * scale), u = w / 128;
    const glow = ctx.createRadialGradient(x, y - 18 * u, 4, x, y - 18 * u, w * 0.72);
    glow.addColorStop(0, 'rgba(255,183,71,0.42)'); glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(x, y - 14 * u, w * 0.72, w * 0.30, 0, 0, 7); ctx.fill();
    // Approach strobes: a lit lane guiding the patrol over the festival.
    for (let i = 0; i < 7; i++) {
      const p = i / 6, sy = y + 8 * u + p * p * 46 * u, half = (14 + p * 58) * u;
      const on = Math.sin(t * 7 - i * 1.25) > 0.15;
      ctx.fillStyle = on ? '#ffffff' : 'rgba(255,230,150,0.45)';
      [-1, 1].forEach((side) => {
        ctx.beginPath(); ctx.arc(x + side * half, sy, Math.max(2.2, (2 + p * 3.4) * u), 0, 7); ctx.fill();
      });
    }
    // Houses.
    const houses = [[-52, 30, 26, '#7a3b4f'], [-30, 38, 34, '#274b73'], [-6, 44, 40, '#8a4b2a'],
                    [20, 36, 32, '#315c4d'], [44, 30, 26, '#5b3a7a']];
    houses.forEach(([dx, hw, hh, col], hi) => {
      const hx = x + dx * u, hy = y;
      ctx.fillStyle = col; ctx.fillRect(hx - hw * u / 2, hy - hh * u, hw * u, hh * u);
      ctx.fillStyle = '#eef7ff'; // snow roof
      ctx.beginPath();
      ctx.moveTo(hx - hw * u * 0.62, hy - hh * u); ctx.lineTo(hx, hy - (hh + 15) * u);
      ctx.lineTo(hx + hw * u * 0.62, hy - hh * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe9a3'; // lit windows
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
        if (rnd(hi * 9 + r * 3 + c) < 0.22) continue;
        ctx.fillRect(hx - hw * u * 0.30 + c * hw * u * 0.36, hy - hh * u + (7 + r * 13) * u,
                     Math.max(2.4, 6 * u), Math.max(3, 8 * u));
      }
      ctx.fillStyle = '#3a2415';
      ctx.fillRect(hx - 4 * u, hy - 14 * u, 8 * u, 14 * u);
    });
    // Lantern strings sagging between rooftops, colours cycling.
    const cols = ['#ff5964', '#ffb703', '#38e08a', '#4cc9f0', '#ff8fab', '#ffe66d'];
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const y0 = y - (52 + sIdx * 13) * u, x0 = x - 58 * u, x1 = x + 58 * u;
      ctx.strokeStyle = 'rgba(20,16,40,0.75)'; ctx.lineWidth = Math.max(1.2, 1.1 * u);
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x, y0 + 17 * u, x1, y0); ctx.stroke();
      for (let i = 0; i < 11; i++) {
        const p = i / 10, lx = lerp(x0, x1, p);
        const ly = y0 + Math.sin(p * Math.PI) * 13.5 * u + 4 * u;
        const col = cols[(i + sIdx * 2) % cols.length];
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 9 * u);
        lg.addColorStop(0, col); lg.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly, 9 * u, 0, 7); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(lx, ly, 3.6 * u, 4.6 * u, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(lx - 0.7 * u, ly + 4.4 * u, 1.4 * u, 4.5 * u);
      }
    }
    // Festival banner with the hamlet name (+ photo frame until photographed).
    const label = `🏮 ${name.toUpperCase()}${photographed ? ' 📸' : ''}`;
    const fs = clampFs(11 * scale, 14, 27);
    ctx.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const ly = y - 92 * u;
    ctx.lineWidth = Math.max(3, fs * 0.24); ctx.strokeStyle = 'rgba(40,14,8,0.88)';
    ctx.strokeText(label, x, ly);
    ctx.fillStyle = '#ffd9a0'; ctx.fillText(label, x, ly);
    if (!photographed && scale > 1.15) {
      const fw = ctx.measureText(label).width / 2 + 14, fh = fs * 0.95;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(x + sx * fw, ly - fh / 2 + sy * fh * 0.5 - sy * 13);
        ctx.lineTo(x + sx * fw, ly - fh / 2 + sy * fh * 0.5);
        ctx.lineTo(x + sx * fw - sx * 13, ly - fh / 2 + sy * fh * 0.5);
        ctx.stroke();
      });
    }
  }

  return { W, H, rnd, lerp, sky, ridge, ground, ring, drone, spire, fish, pad, thermal, crate, gate, hamlet, plane, star, shade };
})();
