// All drawing for Tidepool Turbo: the island, the circuit, eight karts and
// the HUD. Everything is painted with canvas paths — no images, no fonts
// beyond the system stack, nothing fetched.

import { TRACK, ROAD_HALF, WORLD, sampleAt, startIndex, scenerySpots } from './track.js';
import { ITEMS, LAPS, formatTime } from './race.js';

const SCENERY = scenerySpots(11);
const UMBRELLA_COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f4845f'];
const FLOWER_COLORS = ['#ff8fab', '#ffd60a', '#ffffff', '#c77dff'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function shadowText(ctx, str, x, y, size, color, align = 'center') {
  ctx.font = `900 ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(4,38,56,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Stroke the whole centerline as one closed path at a given width/colour.
function strokeLoop(ctx, width, style, dash = null) {
  ctx.beginPath();
  const s = TRACK.samples;
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 2; i < s.length; i += 2) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawIsland(ctx, t) {
  // Ocean with slow-moving swell bands.
  const sea = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  sea.addColorStop(0, '#0b6e99');
  sea.addColorStop(0.55, '#0a5a82');
  sea.addColorStop(1, '#07405f');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#bfefff';
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    const y = 26 + i * 92 + Math.sin(t * 0.7 + i * 1.7) * 7;
    for (let x = -20; x <= WORLD.w + 20; x += 46) {
      const yy = y + Math.sin(x / 130 + t * 1.1 + i) * 6;
      if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Island: sand rim, then grass, both following the circuit's outer reach.
  const islandPath = (inset) => {
    ctx.beginPath();
    const cx = WORLD.w / 2, cy = WORLD.h / 2;
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const wob = 1 + 0.035 * Math.sin(a * 5 + 1.3) + 0.02 * Math.sin(a * 9);
      const x = cx + Math.cos(a) * (618 - inset) * wob;
      const y = cy + Math.sin(a) * (374 - inset * 0.72) * wob;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  islandPath(0);
  ctx.fillStyle = '#ecd29a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.stroke();
  islandPath(30);
  const grass = ctx.createRadialGradient(640, 390, 90, 640, 400, 640);
  grass.addColorStop(0, '#57b25e');
  grass.addColorStop(0.65, '#3f9e4d');
  grass.addColorStop(1, '#2f843f');
  ctx.fillStyle = grass;
  ctx.fill();

  // Mow stripes on the infield.
  ctx.save();
  islandPath(30);
  ctx.clip();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  for (let x = -200; x < WORLD.w + 200; x += 92) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(0.32);
    ctx.fillRect(0, -260, 46, WORLD.h + 520);
    ctx.restore();
  }
  ctx.restore();

  // Infield lagoon with a tiny jetty.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(640, 392, 196, 106, -0.06, 0, Math.PI * 2);
  const lag = ctx.createRadialGradient(600, 360, 30, 640, 392, 210);
  lag.addColorStop(0, '#7fe3f0');
  lag.addColorStop(0.7, '#2fb3c9');
  lag.addColorStop(1, '#17849e');
  ctx.fillStyle = lag;
  ctx.fill();
  ctx.strokeStyle = '#e8d29a';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(640, 392, 60 + i * 36 + Math.sin(t * 1.4 + i) * 4, 32 + i * 19, -0.06, 0.4, 2.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Jetty + little boat.
  ctx.fillStyle = '#9a6b45';
  ctx.fillRect(770, 446, 74, 13);
  ctx.fillStyle = '#7c5334';
  for (let i = 0; i < 5; i++) ctx.fillRect(776 + i * 16, 442, 5, 21);
  ctx.save();
  ctx.translate(712, 356 + Math.sin(t * 1.6) * 3);
  ctx.rotate(Math.sin(t * 1.2) * 0.05);
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.lineTo(18, 13); ctx.lineTo(-18, 13); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(2, -4); ctx.lineTo(2, -38); ctx.lineTo(24, -4); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5b3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -40); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawRoad(ctx) {
  // Sandy run-off, red/white curbs, asphalt, edge lines, dashed centre.
  strokeLoop(ctx, ROAD_HALF * 2 + 34, '#e3c98f');
  strokeLoop(ctx, ROAD_HALF * 2 + 15, '#d64550');
  strokeLoop(ctx, ROAD_HALF * 2 + 15, '#f7f7f2', [26, 26]);
  const asphalt = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  asphalt.addColorStop(0, '#4a4e57');
  asphalt.addColorStop(0.5, '#3d4048');
  asphalt.addColorStop(1, '#464a53');
  strokeLoop(ctx, ROAD_HALF * 2, asphalt);
  // Rubbered-in racing line.
  ctx.save();
  ctx.globalAlpha = 0.18;
  strokeLoop(ctx, ROAD_HALF * 1.15, '#22242a');
  ctx.restore();
  strokeLoop(ctx, 4, 'rgba(255,255,255,0.9)', [30, 34]);
  // Edge lines just inside the curbs.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const s = TRACK.samples;
    for (let i = 0; i <= s.length; i += 3) {
      const p = s[i % s.length];
      const x = p.x + p.nx * side * (ROAD_HALF - 4);
      const y = p.y + p.ny * side * (ROAD_HALF - 4);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke();
  }
}

function drawStartFinish(ctx, t) {
  const s = sampleAt(startIndex);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  // Checkered line across the road.
  const cols = 8, rows = 3, cw = (ROAD_HALF * 2) / cols, ch = 9;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14161a' : '#ffffff';
      ctx.fillRect(-ch * rows / 2 + r * ch, -ROAD_HALF + c * cw, ch, cw);
    }
  }
  ctx.restore();
  // Gantry: two posts, banner, waving flags.
  const a = sampleAt(startIndex);
  const p1 = { x: a.x + a.nx * (ROAD_HALF + 20), y: a.y + a.ny * (ROAD_HALF + 20) };
  const p2 = { x: a.x - a.nx * (ROAD_HALF + 20), y: a.y - a.ny * (ROAD_HALF + 20) };
  ctx.strokeStyle = '#173f5f';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  for (const p of [p1, p2]) {
    ctx.fillStyle = '#173f5f';
    ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
  ctx.save();
  ctx.translate(mx, my);
  // Banner stays horizontal so its lettering reads from the grandstand.
  rr(ctx, -92, -17, 184, 34, 8);
  ctx.fillStyle = '#073b4c';
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '🏁 COCONUT COAST GP', 0, 1, 17, '#ffffff', 'center', 900);
  ctx.restore();
  // Bunting flags along the gantry.
  for (let i = 1; i < 9; i++) {
    const f = i / 9;
    const x = p1.x + (p2.x - p1.x) * f, y = p1.y + (p2.y - p1.y) * f + 12 + Math.sin(t * 3 + i) * 2;
    ctx.fillStyle = UMBRELLA_COLORS[i % UMBRELLA_COLORS.length];
    ctx.beginPath();
    ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 13); ctx.closePath();
    ctx.fill();
  }
}

function drawGrandstand(ctx, t) {
  // South-shore grandstand facing the grid.
  const x = 452, y = 726;
  ctx.save();
  rr(ctx, x, y, 376, 52, 8);
  ctx.fillStyle = '#8d6e63';
  ctx.fill();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 34; i++) {
      const bob = Math.sin(t * 4 + i * 1.3 + row) * 1.6;
      ctx.fillStyle = UMBRELLA_COLORS[(i + row * 2) % UMBRELLA_COLORS.length];
      ctx.beginPath();
      ctx.arc(x + 14 + i * 10.6, y + 13 + row * 14 + bob, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  rr(ctx, x - 6, y - 16, 388, 15, 6);
  ctx.fillStyle = '#ef476f';
  ctx.fill();
  text(ctx, 'TIDEPOOL TURBO', x + 188, y - 8, 12, '#ffffff', 'center', 900);
  ctx.restore();
}

function drawScenery(ctx, t) {
  for (const f of SCENERY.flowers) {
    ctx.fillStyle = FLOWER_COLORS[f.c];
    ctx.beginPath(); ctx.arc(f.x, f.y, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  for (const r of SCENERY.rocks) {
    ctx.save();
    ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(3, 4, r.r, r.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa5a1';
    ctx.beginPath();
    ctx.moveTo(-r.r, 2); ctx.lineTo(-r.r * 0.3, -r.r * 0.8); ctx.lineTo(r.r * 0.7, -r.r * 0.5);
    ctx.lineTo(r.r, 3); ctx.lineTo(0, r.r * 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bcc6c1';
    ctx.beginPath();
    ctx.moveTo(-r.r * 0.3, -r.r * 0.8); ctx.lineTo(r.r * 0.7, -r.r * 0.5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const u of SCENERY.umbrellas) {
    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(4, 6, u.r, u.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : UMBRELLA_COLORS[u.hue];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, u.r, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#5b3a1e';
    ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const p of SCENERY.palms) {
    const sway = Math.sin(t * 1.3 + p.phase) * 0.05;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath(); ctx.ellipse(7, 9, p.r * 0.95, p.r * 0.5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(Math.cos(p.lean) * 7, -4, Math.cos(p.lean) * 12, -13);
    ctx.stroke();
    ctx.translate(Math.cos(p.lean) * 12, -13);
    ctx.rotate(sway);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + p.phase;
      ctx.strokeStyle = i % 2 ? '#1e8a49' : '#27ae60';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * p.r * 0.7, Math.sin(a) * p.r * 0.7 - 5,
        Math.cos(a) * p.r, Math.sin(a) * p.r + 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#6d4c2f';
    ctx.beginPath(); ctx.arc(-3, 2, 3.6, 0, Math.PI * 2); ctx.arc(4, 3, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Tire stacks on corner outsides.
  for (let i = 0; i < TRACK.count; i += 46) {
    const s = TRACK.samples[i];
    if (Math.abs(s.curve) < 0.24) continue;
    const side = s.curve > 0 ? -1 : 1;
    const x = s.x + s.nx * side * (ROAD_HALF + 24);
    const y = s.y + s.ny * side * (ROAD_HALF + 24);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k % 2 ? '#f1fa8c' : '#e63946';
      ctx.beginPath(); ctx.arc(x + (k - 1) * 13, y + (k % 2) * 5, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22242a';
      ctx.beginPath(); ctx.arc(x + (k - 1) * 13, y + (k % 2) * 5, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawBoxes(ctx, race, t) {
  for (const box of race.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(t * 3.4 + box.x * 0.05) * 3;
    const pulse = 1 + Math.sin(t * 4.2 + box.y * 0.04) * 0.07;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(t * 1.8 + box.x) * 0.14);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(2, 14 - bob, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(-14, -14, 14, 14);
    g.addColorStop(0, '#7bf1ff');
    g.addColorStop(0.5, '#3ec6e0');
    g.addColorStop(1, '#1d7fb8');
    rr(ctx, -15, -15, 30, 30, 7);
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#eafcff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    shadowText(ctx, '?', 0, 1, 24, '#ffffff');
    ctx.restore();
  }
}

function drawSlicks(ctx, race, t) {
  for (const s of race.slicks) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(2, 4, s.r, s.r * 0.62, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.ellipse(0, 0, s.r, s.r * 0.72, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb8500';
    ctx.beginPath(); ctx.ellipse(-4, -2, s.r * 0.55, s.r * 0.4, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-7, -5, 6, 3, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawKart(ctx, kart, t, isLeader) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Skid marks first (under everything kart-shaped).
  ctx.restore();
  for (const s of kart.skid) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.globalAlpha = Math.min(0.4, s.life * 0.22);
    ctx.fillStyle = '#14161a';
    ctx.fillRect(-14, -11, 12, 4.5);
    ctx.fillRect(-14, 7, 12, 4.5);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 6, 23, 14, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);

  // Wheels.
  ctx.fillStyle = '#17191d';
  for (const [wx, wy] of [[13, -13], [13, 13], [-13, -14], [-13, 14]]) {
    rr(ctx, wx - 6.5, wy - 4.5, 13, 9, 3.5);
    ctx.fill();
    ctx.fillStyle = '#d9dee3';
    ctx.beginPath(); ctx.arc(wx, wy, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17191d';
  }
  // Body shell with nose cone and side pods.
  const body = ctx.createLinearGradient(-20, -14, 22, 14);
  body.addColorStop(0, kart.body);
  body.addColorStop(1, kart.trim);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(20, -10, 8, -12);
  ctx.lineTo(-14, -13);
  ctx.quadraticCurveTo(-21, -12, -21, -5);
  ctx.lineTo(-21, 5);
  ctx.quadraticCurveTo(-21, 12, -14, 13);
  ctx.lineTo(8, 12);
  ctx.quadraticCurveTo(20, 10, 24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Racing stripe + nose number roundel.
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(4, -3.4, 17, 6.8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(13, 0, 6.4, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(kart.id + 1), 13, 0.5, 10, '#173f5f', 'center', 900);
  // Rear wing.
  ctx.fillStyle = kart.trim;
  rr(ctx, -25, -15, 6, 30, 2.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-24.4, -15, 2.2, 30);
  // Seat, driver torso, arms to the wheel, helmet.
  ctx.fillStyle = '#22242a';
  rr(ctx, -13, -9, 15, 18, 5);
  ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-4, 0, 8.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kart.skin;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(7, -4.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(7, 4.6); ctx.stroke();
  ctx.strokeStyle = '#22242a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(8.5, 0, 3.4, 6.4, 0, 0, Math.PI * 2); ctx.stroke();
  // Helmet with visor and stripe.
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-4.5, 0, 7.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-12, -2.2, 15, 4.4);
  ctx.fillStyle = '#102a43';
  ctx.beginPath(); ctx.ellipse(0.6, 0, 3.4, 5.2, 0, -1.25, 1.25); ctx.fill();
  // Exhaust flame while boosting.
  if (kart.boost > 0) {
    const fl = 16 + Math.sin(t * 42 + kart.id) * 6;
    const fg = ctx.createLinearGradient(-22, 0, -22 - fl, 0);
    fg.addColorStop(0, 'rgba(255,214,10,0.95)');
    fg.addColorStop(0.55, 'rgba(255,133,0,0.85)');
    fg.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-21, -5); ctx.lineTo(-22 - fl, 0); ctx.lineTo(-21, 5); ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Bubble shield.
  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, 34);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.65, 'rgba(120,220,255,0.16)');
    g.addColorStop(1, 'rgba(80,190,255,0.42)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 33 + Math.sin(t * 5 + kart.id) * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,245,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  // Spin stars.
  if (kart.spin > 0) {
    for (let i = 0; i < 3; i++) {
      const a = t * 7 + (i / 3) * Math.PI * 2;
      text(ctx, '★', kart.x + Math.cos(a) * 20, kart.y - 20 + Math.sin(a) * 6, 15, '#ffd60a', 'center', 900);
    }
  }
  // Name plate (player gets a bouncing arrow instead of clutter).
  if (kart.isPlayer) {
    const bob = Math.sin(t * 5) * 3;
    ctx.fillStyle = '#ffd60a';
    ctx.strokeStyle = '#073b4c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x - 10, kart.y - 44 + bob);
    ctx.lineTo(kart.x + 10, kart.y - 44 + bob);
    ctx.lineTo(kart.x, kart.y - 30 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    shadowText(ctx, 'YOU', kart.x, kart.y - 56 + bob, 15, '#ffd60a');
  } else {
    ctx.save();
    ctx.globalAlpha = 0.92;
    const w = ctx.measureText(kart.name).width;
    rr(ctx, kart.x - 24, kart.y - 40, 48, 16, 8);
    ctx.fillStyle = 'rgba(4,38,56,0.72)';
    ctx.fill();
    text(ctx, kart.name, kart.x, kart.y - 31.5, 10.5, '#ffffff', 'center', 800);
    ctx.restore();
  }
  if (isLeader && racePhase(raceRef) === 'racing') {
    text(ctx, '👑', kart.x + 22, kart.y - 30, 16, '#ffd60a', 'center');
  }
}

let raceRef = null;
function racePhase(r) { return r ? r.phase : ''; }

function panel(ctx, x, y, w, h, alpha = 0.78) {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = `rgba(4,38,56,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHUD(ctx, race, t) {
  const player = race.karts[0];
  // Top-left: title + lap counter (the brief's lap counter, unmissable).
  panel(ctx, 16, 14, 308, 92);
  text(ctx, '🌴 TIDEPOOL TURBO', 32, 38, 21, '#ffd166', 'left', 900);
  text(ctx, 'Coconut Coast Grand Prix', 32, 60, 13.5, '#cfeef7', 'left', 700);
  const lapShown = Math.min(player.lap, LAPS);
  rr(ctx, 32, 72, 150, 26, 8);
  ctx.fillStyle = player.lap >= LAPS && race.phase === 'racing' ? '#ef476f' : '#118ab2';
  ctx.fill();
  text(ctx, `LAP ${lapShown} / ${LAPS}`, 107, 85.5, 17, '#ffffff', 'center', 900);
  text(ctx, `⏱ ${formatTime(race.time)}`, 196, 85.5, 16, '#ffffff', 'left', 800);

  // Top-right: position tower.
  const tx = WORLD.w - 196, ty = 14;
  panel(ctx, tx, ty, 180, 34 + race.karts.length * 25);
  text(ctx, '🏁 POSITIONS', tx + 16, ty + 19, 14.5, '#ffd166', 'left', 900);
  const order = race.order || [...race.karts].sort((a, b) => a.position - b.position);
  order.forEach((k, i) => {
    const y = ty + 46 + i * 25;
    if (k.isPlayer) {
      rr(ctx, tx + 8, y - 11, 164, 22, 7);
      ctx.fillStyle = 'rgba(255,209,102,0.30)';
      ctx.fill();
    }
    text(ctx, `${i + 1}`, tx + 22, y, 14, k.isPlayer ? '#ffd60a' : '#9fd8e8', 'center', 900);
    ctx.fillStyle = k.body;
    rr(ctx, tx + 36, y - 7, 20, 14, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, k.name, tx + 64, y, 13.5, k.isPlayer ? '#ffffff' : '#dceef5', 'left', 800);
    if (k.finished) text(ctx, '🏁', tx + 158, y, 13, '#ffffff', 'center');
    else if (k.item) text(ctx, ITEMS[k.item].icon, tx + 158, y, 13, '#ffffff', 'center');
  });

  // Bottom-left: big position + speed.
  panel(ctx, 16, WORLD.h - 118, 196, 104);
  const suffix = ['st', 'nd', 'rd'][player.position - 1] || 'th';
  shadowText(ctx, `${player.position}${suffix}`, 74, WORLD.h - 78, 52, player.position === 1 ? '#ffd60a' : '#ffffff');
  text(ctx, 'POSITION', 74, WORLD.h - 42, 12, '#9fd8e8', 'center', 800);
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  text(ctx, `${kmh}`, 162, WORLD.h - 82, 30, '#ffffff', 'center', 900);
  text(ctx, 'km/h', 162, WORLD.h - 54, 12, '#9fd8e8', 'center', 700);
  if (player.boost > 0) text(ctx, '🔥 BOOST', 162, WORLD.h - 34, 12.5, '#ffb703', 'center', 900);
  else if (player.offroad) text(ctx, '🏖️ OFF-ROAD', 162, WORLD.h - 34, 12, '#ffd6a5', 'center', 800);

  // Bottom-right: held item slot.
  const ix = WORLD.w - 212, iy = WORLD.h - 118;
  panel(ctx, ix, iy, 196, 104, race.playerItemFlash > 0 ? 0.95 : 0.78);
  text(ctx, 'ITEM  ·  SPACE / CLICK', ix + 98, iy + 20, 12, '#9fd8e8', 'center', 800);
  rr(ctx, ix + 58, iy + 32, 80, 58, 12);
  ctx.fillStyle = player.item ? 'rgba(62,198,224,0.35)' : 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = player.item ? '#7bf1ff' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  if (player.item) {
    const bob = Math.sin(t * 4.5) * 2.5;
    text(ctx, ITEMS[player.item].icon, ix + 98, iy + 58 + bob, 36, '#ffffff', 'center');
    text(ctx, ITEMS[player.item].name, ix + 98, iy + 97, 12.5, '#ffffff', 'center', 800);
  } else {
    text(ctx, '?', ix + 98, iy + 62, 34, 'rgba(255,255,255,0.45)', 'center', 900);
    text(ctx, 'grab a ? box', ix + 98, iy + 97, 12, '#9fd8e8', 'center', 700);
  }
  if (player.shield > 0) text(ctx, '🫧 shield active', ix + 98, iy - 12, 13, '#aef1ff', 'center', 800);

  // Bottom-centre controls strip.
  panel(ctx, 356, WORLD.h - 46, 568, 34, 0.62);
  text(ctx, 'W/↑ drive · S/↓ brake · A D steer · SHIFT drift · SPACE item · hold mouse to steer · M mute · R restart',
    WORLD.w / 2, WORLD.h - 28.5, 13.5, '#eaf7fb', 'center', 700);

  // Centre message + wrong way.
  if (race.messageT > 0 && race.message) {
    const a = Math.min(1, race.messageT * 2.2);
    ctx.save();
    ctx.globalAlpha = a;
    shadowText(ctx, race.message, WORLD.w / 2, 128, 34, '#ffffff');
    ctx.restore();
  }
  if (player.wrongWay) {
    shadowText(ctx, '⚠ WRONG WAY!', WORLD.w / 2, 176, 30, '#ff5964');
  }
  if (player.bestLap) {
    panel(ctx, 16, 118, 196, 34, 0.62);
    text(ctx, `Best lap  ${formatTime(player.bestLap)}`, 114, 135.5, 14, '#cfeef7', 'center', 700);
  }
}

function drawCountdown(ctx, race, t) {
  const n = Math.ceil(race.countdown);
  ctx.save();
  ctx.fillStyle = 'rgba(4,38,56,0.34)';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  shadowText(ctx, '🌴 TIDEPOOL TURBO 🌴', WORLD.w / 2, 168, 54, '#ffd166');
  shadowText(ctx, 'Coconut Coast Grand Prix — 3 laps, 8 karts, one coconut cup', WORLD.w / 2, 214, 22, '#ffffff');
  // Start lights.
  const lit = 4 - n;
  rr(ctx, WORLD.w / 2 - 92, 248, 184, 58, 16);
  ctx.fillStyle = 'rgba(10,14,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lit ? '#ef476f' : '#3a3f47';
    ctx.beginPath(); ctx.arc(WORLD.w / 2 - 52 + i * 52, 277, 19, 0, Math.PI * 2); ctx.fill();
    if (i < lit) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(WORLD.w / 2 - 58 + i * 52, 270, 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (n >= 1 && n <= 3) {
    const frac = race.countdown - Math.floor(race.countdown);
    const scale = 1 + frac * 0.35;
    ctx.save();
    ctx.translate(WORLD.w / 2, 392);
    ctx.scale(scale, scale);
    shadowText(ctx, String(n), 0, 0, 96, '#ffffff');
    ctx.restore();
  }
  shadowText(ctx, 'You start P5 in the yellow kart — drift the hairpin, grab the ? boxes, cross first!',
    WORLD.w / 2, 486, 19, '#ffffff');
  ctx.restore();
}

function drawFinish(ctx, race, t) {
  const player = race.karts[0];
  const order = race.order || [...race.karts].sort((a, b) => a.position - b.position);
  ctx.save();
  ctx.fillStyle = 'rgba(4,38,56,0.45)';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  const px = WORLD.w / 2 - 300, py = 96;
  panel(ctx, px, py, 600, 560, 0.93);
  const won = player.position === 1;
  shadowText(ctx, won ? '🏆 COCONUT CUP CHAMPION!' : `🏁 FINISHED P${player.position}`,
    WORLD.w / 2, py + 52, 38, won ? '#ffd60a' : '#ffffff');
  text(ctx, won ? 'You crossed the line first — the island goes wild!' :
    `${order[0].name} takes the cup. Rematch?`,
    WORLD.w / 2, py + 92, 17, '#cfeef7', 'center', 700);

  // Podium blocks for the top three.
  const podium = [order[1], order[0], order[2]];
  const heights = [86, 128, 64];
  const labels = ['2', '1', '3'];
  podium.forEach((k, i) => {
    if (!k) return;
    const bx = WORLD.w / 2 - 168 + i * 118, by = py + 330 - heights[i];
    // Mini kart on top.
    ctx.save();
    ctx.translate(bx + 52, by - 26 + Math.sin(t * 3.4 + i * 2) * 3);
    ctx.scale(1.25, 1.25);
    drawKartShapeOnly(ctx, k);
    ctx.restore();
    rr(ctx, bx, by, 104, heights[i], 8);
    ctx.fillStyle = ['#c0c8d0', '#ffd60a', '#e09f5a'][i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    shadowText(ctx, labels[i], bx + 52, by + heights[i] / 2, 40, '#173f5f');
    text(ctx, k.name, bx + 52, by - 58, 16, k.isPlayer ? '#ffd60a' : '#ffffff', 'center', 900);
  });

  // Full results table.
  const ry = py + 356;
  order.forEach((k, i) => {
    const y = ry + i * 23;
    if (k.isPlayer) {
      rr(ctx, px + 70, y - 10.5, 460, 21, 6);
      ctx.fillStyle = 'rgba(255,209,102,0.28)';
      ctx.fill();
    }
    text(ctx, `${i + 1}.`, px + 96, y, 15, '#9fd8e8', 'center', 900);
    ctx.fillStyle = k.body;
    rr(ctx, px + 116, y - 7, 22, 14, 4);
    ctx.fill();
    text(ctx, k.isPlayer ? 'YOU (Pip)' : `${k.name} (${k.driver})`, px + 148, y, 15,
      k.isPlayer ? '#ffffff' : '#dceef5', 'left', 800);
    text(ctx, k.finishTime != null ? formatTime(k.finishTime) : `lap ${Math.min(k.lap, LAPS)}`,
      px + 512, y, 15, '#cfeef7', 'right', 700);
  });
  text(ctx, `Your best lap ${formatTime(player.bestLap)}   ·   Press R or click RACE AGAIN`,
    WORLD.w / 2, py + 552 - 14, 15.5, '#ffd166', 'center', 800);
  ctx.restore();
}

// Kart body without plates/shadows, for the podium.
function drawKartShapeOnly(ctx, kart) {
  ctx.save();
  ctx.fillStyle = '#17191d';
  for (const [wx, wy] of [[13, -13], [13, 13], [-13, -14], [-13, 14]]) {
    rr(ctx, wx - 6.5, wy - 4.5, 13, 9, 3.5);
    ctx.fill();
  }
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(20, -10, 8, -12);
  ctx.lineTo(-14, -13);
  ctx.quadraticCurveTo(-21, -12, -21, -5);
  ctx.lineTo(-21, 5);
  ctx.quadraticCurveTo(-21, 12, -14, 13);
  ctx.lineTo(8, 12);
  ctx.quadraticCurveTo(20, 10, 24, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.trim;
  rr(ctx, -25, -15, 6, 30, 2.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(4, -3.4, 17, 6.8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(13, 0, 6.4, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(kart.id + 1), 13, 0.5, 10, '#173f5f', 'center', 900);
  ctx.fillStyle = '#22242a';
  rr(ctx, -13, -9, 15, 18, 5); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-4.5, 0, 7.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-12, -2.2, 15, 4.4);
  ctx.restore();
}

export function draw(ctx, race, t) {
  raceRef = race;
  ctx.save();
  if (race.cameraShake > 0) {
    ctx.translate((Math.random() - 0.5) * 9 * race.cameraShake,
      (Math.random() - 0.5) * 9 * race.cameraShake);
  }
  drawIsland(ctx, t);
  drawRoad(ctx);
  drawScenery(ctx, t);
  drawStartFinish(ctx, t);
  drawGrandstand(ctx, t);
  drawSlicks(ctx, race, t);
  drawBoxes(ctx, race, t);
  const leader = race.order ? race.order[0] : null;
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, t, kart === leader);
  for (const p of race.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  drawHUD(ctx, race, t);
  if (race.phase === 'countdown') drawCountdown(ctx, race, t);
  if (race.phase === 'finished') drawFinish(ctx, race, t);
}
