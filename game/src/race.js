// Race simulation for Tidepool Turbo: eight karts (you plus seven rivals),
// three laps of Coconut Coast, drift boosts, item boxes and a live tower.
// Pure state + step functions; rendering and input live elsewhere.

import { TRACK, ROAD_HALF, nearestSample, indexDelta, sampleAt, pointAt, itemBoxPositions, startIndex } from './track.js';

export const LAPS = 3;
export const ITEMS = {
  turbo:  { name: 'Turbo Coconut', icon: '🥥', blurb: 'instant boost' },
  shield: { name: 'Bubble Shield', icon: '🫧', blurb: 'blocks one hit' },
  slick:  { name: 'Mango Slick',   icon: '🥭', blurb: 'drop behind you' },
  gust:   { name: 'Trade-Wind Gust', icon: '🌬️', blurb: 'slows the kart ahead' },
};
const ITEM_KEYS = Object.keys(ITEMS);

export const RACERS = [
  { name: 'YOU',   driver: 'Pip',    body: '#ffcf3f', trim: '#173f5f', skin: '#f2b183', hair: '#5b3a1e' },
  { name: 'MARA',  driver: 'Mara',   body: '#ef476f', trim: '#ffffff', skin: '#8d5524', hair: '#141414' },
  { name: 'KAI',   driver: 'Kai',    body: '#118ab2', trim: '#ffd166', skin: '#ffdbac', hair: '#264653' },
  { name: 'ZOLA',  driver: 'Zola',   body: '#06d6a0', trim: '#073b4c', skin: '#6b4423', hair: '#f4f1de' },
  { name: 'BRUNO', driver: 'Bruno',  body: '#9b5de5', trim: '#f15bb5', skin: '#f1c27d', hair: '#3d2b1f' },
  { name: 'SUKI',  driver: 'Suki',   body: '#f4845f', trim: '#ffffff', skin: '#ffe0bd', hair: '#22223b' },
  { name: 'OMAR',  driver: 'Omar',   body: '#43aa8b', trim: '#f9c74f', skin: '#a0663a', hair: '#101010' },
  { name: 'LENA',  driver: 'Lena',   body: '#577590', trim: '#90e0ef', skin: '#f2b183', hair: '#b08968' },
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function makeRace(seed = 1) {
  let s = (seed * 2654435761) >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  const karts = RACERS.map((r, i) => {
    // Two-wide grid behind the start line, player in P5 with room to climb.
    const slot = i === 0 ? 4 : (i < 5 ? i - 1 : i);
    const row = Math.floor(slot / 2), col = slot % 2;
    const back = 46 + row * 52;
    const frac = (startIndex - back / (TRACK.length / TRACK.count)) / TRACK.count;
    const p = pointAt(frac, col === 0 ? -26 : 26);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, speed: 0,
      sample: p.index, lateral: col === 0 ? -26 : 26,
      progress: -back,            // px of race distance from the line
      lap: 1, lapStart: 0, bestLap: null, lastLap: null,
      position: slot + 1, finished: false, finishTime: null,
      item: null, shield: 0, boost: 0, spin: 0, slow: 0,
      drift: 0, driftDir: 0, offroad: false, wrongWay: false,
      skill: i === 0 ? 1 : 0.865 + rnd() * 0.085,
      laneBias: (rnd() - 0.5) * 44, laneTimer: rnd() * 4,
      itemTimer: 0, wobble: rnd() * 6.28, skid: [],
    };
  });

  return {
    phase: 'countdown',           // countdown | racing | finished
    countdown: 3.6, time: 0, message: '', messageT: 0,
    karts, boxes: itemBoxPositions(), slicks: [], particles: [],
    results: [], winner: null, rnd, seed,
    playerItemFlash: 0, cameraShake: 0,
  };
}

function say(race, text, secs = 1.6) { race.message = text; race.messageT = secs; }

export function giveItem(race, kart) {
  // Comeback weighting: leaders mostly draw defence, trailers draw speed.
  const roll = race.rnd();
  const back = kart.position >= 6;
  kart.item = back
    ? (roll < 0.52 ? 'turbo' : roll < 0.74 ? 'gust' : roll < 0.9 ? 'shield' : 'slick')
    : (roll < 0.34 ? 'slick' : roll < 0.58 ? 'shield' : roll < 0.84 ? 'turbo' : 'gust');
  if (kart.isPlayer) { race.playerItemFlash = 1.2; say(race, `${ITEMS[kart.item].icon} ${ITEMS[kart.item].name} — SPACE to use`, 1.8); }
}

export function useItem(race, kart, events) {
  if (!kart.item || kart.finished) return;
  const item = kart.item; kart.item = null;
  if (item === 'turbo') {
    kart.boost = Math.max(kart.boost, 1.5);
    events.push({ type: 'boost', kart });
    if (kart.isPlayer) say(race, '🥥 TURBO!', 0.9);
  } else if (item === 'shield') {
    kart.shield = 9;
    events.push({ type: 'shield', kart });
    if (kart.isPlayer) say(race, '🫧 Bubble Shield up', 1.1);
  } else if (item === 'slick') {
    race.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30,
      owner: kart.id, age: 0, r: 17,
    });
    events.push({ type: 'drop', kart });
    if (kart.isPlayer) say(race, '🥭 Mango Slick dropped', 1.1);
  } else if (item === 'gust') {
    const ahead = race.karts.filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    if (ahead) {
      if (ahead.shield > 0) { ahead.shield = 0; events.push({ type: 'blocked', kart: ahead }); }
      else { ahead.slow = Math.max(ahead.slow, 1.7); events.push({ type: 'gust', kart: ahead }); }
      if (kart.isPlayer) say(race, `🌬️ Gust hits ${ahead.name}!`, 1.2);
      if (ahead.isPlayer) say(race, '🌬️ A gust slows you down!', 1.2);
    } else if (kart.isPlayer) say(race, '🌬️ Nobody ahead to gust', 1.0);
  }
}

function burst(race, x, y, color, n, speed = 90, life = 0.55, size = 4) {
  for (let i = 0; i < n; i++) {
    const a = race.rnd() * Math.PI * 2, v = speed * (0.35 + race.rnd() * 0.85);
    race.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + race.rnd() * 0.7), maxLife: life, color, size: size * (0.6 + race.rnd()),
    });
  }
}

// AI steering: aim at a point up the road, offset to a personal lane, brake
// for curvature ahead, and shy away from mango slicks.
function aiControl(race, kart, dt) {
  kart.laneTimer -= dt;
  if (kart.laneTimer <= 0) {
    kart.laneTimer = 2.5 + race.rnd() * 3;
    kart.laneBias = clamp(kart.laneBias + (race.rnd() - 0.5) * 46, -34, 34);
  }
  let lane = kart.laneBias;
  for (const s of race.slicks) {
    const dx = s.x - kart.x, dy = s.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (ahead > 0 && ahead < 120 && Math.hypot(dx, dy) < 130) {
      const side = dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle);
      lane = clamp(lane + (side > 0 ? -42 : 42), -40, 40);
    }
  }
  const look = 9 + Math.floor(Math.abs(kart.speed) / 26);
  const target = sampleAt(kart.sample + look);
  const tx = target.x + target.nx * lane, ty = target.y + target.ny * lane;
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = wrapAngle(want - kart.angle);
  let curveAhead = 0;
  for (let k = 4; k < 30; k += 5) curveAhead = Math.max(curveAhead, Math.abs(sampleAt(kart.sample + k).curve));
  const cornerSpeed = clamp(360 - curveAhead * 430, 150, 360);
  // Gentle rubber-banding keeps the pack honest without feeling scripted.
  const player = race.karts[0];
  const gap = clamp((player.progress - kart.progress) / 1250, -0.09, 0.08);
  const topSpeed = 322 * kart.skill * (1 + gap);
  const throttle = kart.speed < Math.min(topSpeed, cornerSpeed + 60) ? 1 : 0.25;
  return { steer: clamp(diff * 2.4, -1, 1), throttle, brake: kart.speed > cornerSpeed + 95 ? 1 : 0, drift: Math.abs(diff) > 0.62 && kart.speed > 210 };
}

function stepKart(race, kart, control, dt, events) {
  const spinning = kart.spin > 0;
  if (kart.spin > 0) kart.spin -= dt;
  if (kart.slow > 0) kart.slow -= dt;
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.boost > 0) kart.boost -= dt;

  const near = nearestSample(kart.x, kart.y, kart.sample);
  kart.offroad = near.dist > ROAD_HALF + 4;
  const gripBase = kart.offroad ? 2.6 : 5.2;

  // Drift: hold the button while steering hard to charge a release boost.
  const wantDrift = control.drift && Math.abs(control.steer) > 0.35 && kart.speed > 150 && !spinning;
  if (wantDrift) {
    if (kart.drift === 0) kart.driftDir = Math.sign(control.steer);
    kart.drift = Math.min(1.4, kart.drift + dt);
  } else if (kart.drift > 0) {
    if (kart.drift > 0.55) {
      kart.boost = Math.max(kart.boost, 0.55 + kart.drift * 0.55);
      events.push({ type: 'driftboost', kart });
      if (kart.isPlayer) say(race, '💨 Drift boost!', 0.8);
    }
    kart.drift = 0; kart.driftDir = 0;
  }

  const steerRate = (kart.drift > 0 ? 3.7 : 2.95) * clamp(Math.abs(kart.speed) / 130, 0, 1.15);
  if (!spinning) kart.angle += control.steer * steerRate * dt * (kart.speed < 0 ? -1 : 1);
  else kart.angle += 7.5 * dt;

  const boostTop = kart.boost > 0 ? 458 : 0;
  let top = Math.max(kart.isPlayer ? 348 : 330, boostTop);
  if (kart.offroad && kart.boost <= 0) top = 168;
  if (kart.slow > 0) top = Math.min(top, 175);
  if (spinning) top = 60;

  const accel = kart.boost > 0 ? 460 : 320;
  if (!spinning && control.throttle > 0 && kart.speed < top) {
    kart.speed += accel * control.throttle * dt * (1 - Math.max(0, kart.speed) / (top * 1.55));
  }
  if (control.brake > 0) kart.speed -= (kart.speed > 12 ? 380 : 150) * dt;
  kart.speed -= kart.speed * (kart.offroad ? 0.85 : 0.32) * dt;   // drag
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 300 * dt);
  kart.speed = clamp(kart.speed, -95, 470);

  // Velocity follows heading with lateral grip; drifting loosens it.
  const hx = Math.cos(kart.angle), hy = Math.sin(kart.angle);
  const grip = kart.drift > 0 ? 2.1 : gripBase;
  const fwd = kart.vx * hx + kart.vy * hy;
  const latX = kart.vx - fwd * hx, latY = kart.vy - fwd * hy;
  const keep = Math.exp(-grip * dt);
  kart.vx = hx * kart.speed + latX * keep;
  kart.vy = hy * kart.speed + latY * keep;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = clamp(kart.x, 26, 1254);
  kart.y = clamp(kart.y, 26, 774);

  // Progress: unwrap sample-index movement into race distance.
  const after = nearestSample(kart.x, kart.y, kart.sample);
  const dIdx = indexDelta(kart.sample, after.index);
  // A kart can only cover so much road in one frame; a bigger index jump
  // means the nearest-sample search snapped across the infield while the
  // kart was far off-road, which must not mint free race distance.
  const maxStep = (Math.abs(kart.speed) * dt + 26) / (TRACK.length / TRACK.count) + 2;
  if (Math.abs(dIdx) <= maxStep) {
    kart.progress += dIdx * (TRACK.length / TRACK.count);
  }
  kart.sample = after.index;
  kart.lateral = after.lateral;
  kart.wrongWay = race.phase === 'racing' && kart.speed > 60 &&
    Math.abs(wrapAngle(kart.angle - after.sample.angle)) > 2.35;

  // Lap counting off total progress (grid sits behind the line).
  const lapFloat = kart.progress / TRACK.length;
  const newLap = clamp(Math.floor(lapFloat) + 1, 1, LAPS);
  if (race.phase === 'racing' && newLap > kart.lap && !kart.finished) {
    kart.lastLap = race.time - kart.lapStart;
    kart.lapStart = race.time;
    if (!kart.bestLap || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    kart.lap = newLap;
    if (kart.isPlayer) {
      say(race, newLap === LAPS ? '🏁 FINAL LAP!' : `Lap ${newLap} of ${LAPS}`, 1.6);
      events.push({ type: 'lap', kart });
    }
  }
  if (race.phase === 'racing' && !kart.finished && kart.progress >= LAPS * TRACK.length) {
    kart.finished = true;
    kart.finishTime = race.time;
    kart.lastLap = race.time - kart.lapStart;
    if (!kart.bestLap || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    race.results.push(kart);
    events.push({ type: 'finish', kart });
    burst(race, kart.x, kart.y, kart.body, 42, 170, 0.9, 5);
    if (!race.winner) race.winner = kart;
    if (kart.isPlayer) {
      race.phase = 'finished';
      say(race, kart.position === 1 ? '🏆 YOU WIN THE COCONUT CUP!' : `Finished P${kart.position}`, 4);
    } else if (race.karts[0].finished) race.phase = 'finished';
  }

  // Skid marks while drifting or sliding hard.
  if ((kart.drift > 0.05 || Math.abs(latX) + Math.abs(latY) > 130) && Math.abs(kart.speed) > 120) {
    kart.skid.push({ x: kart.x, y: kart.y, angle: kart.angle, life: 2.6 });
    if (kart.skid.length > 90) kart.skid.shift();
    if (race.rnd() < 0.55) {
      race.particles.push({
        x: kart.x - hx * 16, y: kart.y - hy * 16,
        vx: -hx * 40 + (race.rnd() - 0.5) * 50, vy: -hy * 40 + (race.rnd() - 0.5) * 50,
        life: 0.5, maxLife: 0.5, color: kart.drift > 0.9 ? '#ffb703' : 'rgba(240,240,240,0.85)', size: 5,
      });
    }
  }
  for (const s of kart.skid) s.life -= dt;
  kart.skid = kart.skid.filter((s) => s.life > 0);

  if (kart.boost > 0 && race.rnd() < 0.8) {
    race.particles.push({
      x: kart.x - hx * 24, y: kart.y - hy * 24,
      vx: -hx * 150 + (race.rnd() - 0.5) * 60, vy: -hy * 150 + (race.rnd() - 0.5) * 60,
      life: 0.34, maxLife: 0.34, color: race.rnd() < 0.5 ? '#ff8500' : '#ffd60a', size: 7,
    });
  }
  if (kart.offroad && Math.abs(kart.speed) > 90 && race.rnd() < 0.5) {
    race.particles.push({
      x: kart.x, y: kart.y, vx: (race.rnd() - 0.5) * 90, vy: (race.rnd() - 0.5) * 90,
      life: 0.45, maxLife: 0.45, color: '#d9c08a', size: 5,
    });
  }
}

export function stepRace(race, input, dt) {
  const events = [];
  dt = Math.min(dt, 1 / 30);
  if (race.messageT > 0) race.messageT -= dt;
  if (race.playerItemFlash > 0) race.playerItemFlash -= dt;
  if (race.cameraShake > 0) race.cameraShake = Math.max(0, race.cameraShake - dt * 2.2);

  if (race.phase === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after >= 1 && after <= 3) events.push({ type: 'count', n: after });
    if (race.countdown <= 0) {
      race.phase = 'racing'; race.time = 0;
      for (const k of race.karts) k.lapStart = 0;
      say(race, 'GO! 🏁', 1.1);
      events.push({ type: 'go' });
    }
    // Karts may rev but not move; still let particles settle.
    updateParticles(race, dt);
    return events;
  }

  if (race.phase === 'racing') race.time += dt;

  for (const kart of race.karts) {
    let control;
    if (kart.isPlayer) {
      control = race.phase === 'finished'
        ? aiControl(race, kart, dt)
        : { steer: input.steer, throttle: input.throttle, brake: input.brake, drift: input.drift };
      if (input.useItem) { useItem(race, kart, events); input.useItem = false; }
    } else {
      control = aiControl(race, kart, dt);
      if (kart.item && race.phase === 'racing') {
        kart.itemTimer -= dt;
        if (kart.itemTimer <= 0) { useItem(race, kart, events); }
      }
    }
    stepKart(race, kart, control, dt, events);
  }

  // Kart-on-kart contact: soft separation plus a speed exchange.
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 34) {
        const push = (34 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.42; a.vy += uy * rel * 0.42;
          b.vx -= ux * rel * 0.42; b.vy -= uy * rel * 0.42;
          // Only a real impact scrubs speed; gentle grid contact must not
          // compound frame after frame and glue the back rows together.
          if (rel < -55) { a.speed *= 0.93; b.speed *= 0.93; }
          if ((a.isPlayer || b.isPlayer) && Math.abs(rel) > 70) {
            race.cameraShake = Math.min(1, Math.abs(rel) / 260);
            events.push({ type: 'bump' });
          }
        }
      }
    }
  }

  // Item boxes.
  for (const box of race.boxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const kart of race.karts) {
      if (!kart.item && !kart.finished && Math.hypot(kart.x - box.x, kart.y - box.y) < 30) {
        box.taken = 6;
        giveItem(race, kart);
        kart.itemTimer = 1.2 + race.rnd() * 3.4;
        burst(race, box.x, box.y, '#ffe66d', 16, 120, 0.5, 4);
        events.push({ type: 'pickup', kart });
        break;
      }
    }
  }

  // Mango slicks.
  for (const s of race.slicks) s.age += dt;
  race.slicks = race.slicks.filter((s) => s.age < 26);
  for (const s of race.slicks) {
    if (s.age < 0.7) continue;
    for (const kart of race.karts) {
      if (kart.id === s.owner && s.age < 2.2) continue;
      if (kart.spin > 0 || kart.finished) continue;
      if (Math.hypot(kart.x - s.x, kart.y - s.y) < s.r + 13) {
        if (kart.shield > 0) {
          kart.shield = 0;
          events.push({ type: 'blocked', kart });
          if (kart.isPlayer) say(race, '🫧 Shield blocked the slick!', 1.2);
        } else {
          kart.spin = 1.05; kart.speed *= 0.32; kart.drift = 0;
          burst(race, kart.x, kart.y, '#ffb703', 20, 130, 0.6, 5);
          events.push({ type: 'spin', kart });
          if (kart.isPlayer) { say(race, '🥭 Mango slick! You spin out!', 1.4); race.cameraShake = 0.8; }
        }
        s.age = 99;
        break;
      }
    }
  }
  race.slicks = race.slicks.filter((s) => s.age < 26);

  // Live positions by race distance; finished karts keep their order.
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((k, i) => { k.position = i + 1; });
  race.order = order;

  updateParticles(race, dt);
  return events;
}

function updateParticles(race, dt) {
  for (const p of race.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-2.4 * dt); p.vy *= Math.exp(-2.4 * dt);
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}

export function formatTime(t) {
  if (t == null || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export { clamp, wrapAngle, ITEM_KEYS };
