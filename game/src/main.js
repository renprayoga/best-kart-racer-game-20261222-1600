// Tidepool Turbo — boot, input (keyboard + mouse) and the frame loop.
// Screenshot staging: ?shot=grid|race|final|finish&seed=N freezes a rich,
// deterministic moment of the real simulation for the entry screenshots.

import { makeRace, stepRace, LAPS } from './race.js';
import { draw } from './render.js';
import { ensureAudio, setEngine, toggleMute, sfx } from './audio.js';
import { TRACK, pointAt } from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800, 1.35);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(800 * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');

let race = makeRace(seed);
const input = { steer: 0, throttle: 0, brake: 0, drift: false, useItem: false };
const keys = new Set();
let mouseDown = false;
let mouseX = 640, mouseY = 400;

function restart(newSeed) {
  race = makeRace(newSeed ?? (seed + Math.floor(Math.random() * 100000)));
}

window.addEventListener('keydown', (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === ' ' || k === 'e') input.useItem = true;
  if (k === 'm') toggleMute();
  if (k === 'r') restart();
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (1280 / r.width),
    y: (e.clientY - r.top) * (800 / r.height),
  };
}
canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  const p = canvasPos(e);
  mouseX = p.x; mouseY = p.y;
  if (race.phase === 'finished') { restart(); return; }
  // Clicking the item slot (or anywhere with a quick tap) uses the item;
  // holding steers toward the pointer.
  if (p.x > 1068 && p.y > 682) { input.useItem = true; return; }
  mouseDown = true;
});
window.addEventListener('mouseup', () => { mouseDown = false; });
canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  mouseX = p.x; mouseY = p.y;
});
canvas.addEventListener('touchstart', (e) => {
  ensureAudio();
  const t = e.touches[0];
  const p = canvasPos(t);
  mouseX = p.x; mouseY = p.y; mouseDown = true;
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  const p = canvasPos(e.touches[0]);
  mouseX = p.x; mouseY = p.y;
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', () => { mouseDown = false; });

function pollInput() {
  let steer = 0;
  if (keys.has('a') || keys.has('arrowleft')) steer -= 1;
  if (keys.has('d') || keys.has('arrowright')) steer += 1;
  input.throttle = (keys.has('w') || keys.has('arrowup')) ? 1 : 0;
  input.brake = (keys.has('s') || keys.has('arrowdown')) ? 1 : 0;
  input.drift = keys.has('shift');
  if (mouseDown) {
    // Mouse driving: steer toward the pointer, throttle while held.
    const player = race.karts[0];
    const want = Math.atan2(mouseY - player.y, mouseX - player.x);
    let diff = want - player.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    steer = Math.max(-1, Math.min(1, diff * 2.2));
    if (Math.hypot(mouseX - player.x, mouseY - player.y) > 46) input.throttle = 1;
    if (Math.abs(diff) > 0.85 && player.speed > 200) input.drift = true;
  }
  input.steer = steer;
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'count') sfx.count();
    else if (ev.type === 'go') sfx.go();
    else if (ev.type === 'pickup' && ev.kart.isPlayer) sfx.pickup();
    else if (ev.type === 'boost' && ev.kart.isPlayer) sfx.boost();
    else if (ev.type === 'driftboost' && ev.kart.isPlayer) sfx.driftboost();
    else if (ev.type === 'shield' && ev.kart.isPlayer) sfx.shield();
    else if (ev.type === 'drop' && ev.kart.isPlayer) sfx.drop();
    else if (ev.type === 'gust') sfx.gust();
    else if (ev.type === 'blocked') sfx.blocked();
    else if (ev.type === 'spin' && ev.kart.isPlayer) sfx.spin();
    else if (ev.type === 'bump') sfx.bump();
    else if (ev.type === 'lap') sfx.lap();
    else if (ev.type === 'finish' && ev.kart.isPlayer) sfx.finish(ev.kart.position === 1);
  }
}

// --- Screenshot staging -------------------------------------------------
// Drive the real simulation with an autopilot player so each shot is an
// honest frame of the game: grid, mid-race item battle, final lap, podium.
function autopilotInput() {
  const player = race.karts[0];
  const { sampleAt } = autopilotInput._m;
  const look = 9 + Math.floor(Math.abs(player.speed) / 26);
  const target = sampleAt(player.sample + look);
  const tx = target.x, ty = target.y;
  const want = Math.atan2(ty - player.y, tx - player.x);
  let diff = want - player.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  let curveAhead = 0;
  for (let k = 4; k < 30; k += 5) curveAhead = Math.max(curveAhead, Math.abs(sampleAt(player.sample + k).curve));
  const cornerSpeed = Math.max(155, Math.min(360, 360 - curveAhead * 430));
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: player.speed < cornerSpeed + 55 ? 1 : 0.2,
    brake: player.speed > cornerSpeed + 95 ? 1 : 0,
    drift: Math.abs(diff) > 0.6 && player.speed > 215,
    useItem: false,
  };
}
import('./track.js').then((m) => { autopilotInput._m = m; });

function stageShot(kind) {
  race = makeRace(seed);
  if (kind === 'grid') {
    race.countdown = 2.4; // lights lit, grid full, title up
    return;
  }
  // Run the race headlessly at 60 Hz until the wanted moment.
  race.phase = 'racing';
  race.time = 0;
  for (const k of race.karts) k.lapStart = 0;
  const targetTime = kind === 'race' ? 16.5 : kind === 'final' ? 30.5 : 400;
  let itemClock = 0;
  for (let step = 0; step < 60 * 420; step++) {
    const inp = autopilotInput._m ? autopilotInput() : { steer: 0, throttle: 1, brake: 0, drift: false, useItem: false };
    itemClock += 1 / 60;
    if (race.karts[0].item && itemClock > 2.2) { inp.useItem = true; itemClock = 0; }
    stepRace(race, inp, 1 / 60);
    if (kind !== 'finish' && race.time >= targetTime) break;
    if (kind === 'finish' && race.phase === 'finished') {
      // Let the podium settle and confetti particles fly a touch longer.
      for (let extra = 0; extra < 50; extra++) stepRace(race, inp, 1 / 60);
      break;
    }
  }
  if (kind === 'race') {
    race.message = '🥥 Turbo Coconut — SPACE to use';
    race.messageT = 2;
    race.playerItemFlash = 1;
    if (!race.karts[0].item) race.karts[0].item = 'turbo';
  }
  if (kind === 'final') {
    race.message = '🏁 FINAL LAP!';
    race.messageT = 2;
  }
}

let staged = false;
let last = performance.now();
let clock = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (shot && !staged) {
    if (!autopilotInput._m && shot !== 'grid') return; // wait one tick for track module
    stageShot(shot);
    staged = true;
    draw(ctx, race, 4.2);
    return;
  }
  if (shot) { draw(ctx, race, 4.2); return; }
  pollInput();
  const events = stepRace(race, input, dt);
  handleEvents(events);
  const player = race.karts[0];
  setEngine(player.speed / 340, player.boost > 0);
  draw(ctx, race, clock);
}
requestAnimationFrame(frame);

// Expose a tiny handle for play-testing in devtools.
window.__tidepool = { get race() { return race; }, restart, LAPS, TRACK, pointAt };
