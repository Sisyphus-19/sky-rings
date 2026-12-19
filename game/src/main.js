// main.js — Sky Rings: game state, the main loop, ring scoring, mission
// flow (12 rings, then land), pause, restart and screenshot staging.
import { COURSE, RUNWAY, buildRings, buildScenery, canyonCentre } from './world.js';
import { newPlane, stepFlight } from './flight.js';
import { VIEW, drawScene } from './render.js';
import { drawHud, drawTitle, drawEnd } from './hud.js';
import { createInput } from './input.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const game = {
  mode: 'title', // title | play | pause | win | lose
  plane: newPlane(),
  rings: buildRings(),
  scenery: buildScenery(),
  controls: { roll: 0, pitch: 0, throttleDelta: 0, boost: false },
  cam: { x: 0, y: 99, z: -30 },
  score: 0, ringsHit: 0, ringIndex: 0, streak: 0, bestStreak: 0,
  time: 0, message: '', messageUntil: 0, messageColour: '#ffd166',
  endReason: '', grade: '', windLabel: 'wind calm',
  runwayX: RUNWAY.x, runwayZ: RUNWAY.zStart + 240,
  prevZ: 0, prevHull: 100,
};

function reset() {
  game.plane = newPlane();
  game.plane.x = canyonCentre(0);
  game.rings = buildRings();
  game.score = 0; game.ringsHit = 0; game.ringIndex = 0;
  game.streak = 0; game.bestStreak = 0; game.time = 0;
  game.message = ''; game.endReason = ''; game.grade = '';
  game.prevZ = 0; game.prevHull = 100;
}

function say(text, colour = '#ffd166', seconds = 2.2) {
  game.message = text;
  game.messageColour = colour;
  game.messageUntil = performance.now() / 1000 + seconds;
}

function startFlight() {
  reset();
  game.mode = 'play';
  sfx.ensureAudio();
  say('THREAD THE GOLD RINGS!', '#ffd60a', 2.6);
}

function finish(won, reason) {
  game.mode = won ? 'win' : 'lose';
  game.endReason = reason;
  if (won) {
    game.score += Math.round(game.plane.hull) * 8 + Math.round(game.plane.fuel) * 5
      + Math.max(0, 900 - Math.round(game.time) * 4);
    game.grade = game.ringsHit >= 11 && game.plane.hull > 80 ? 'S ★ ACE'
      : game.ringsHit >= 9 ? 'A · SHARP' : game.ringsHit >= 6 ? 'B · STEADY' : 'C · HOME SAFE';
    sfx.landingChime();
  } else {
    sfx.crashThud();
  }
  sfx.setEngine(0, 0, false);
}

function checkRingCrossing() {
  const p = game.plane;
  while (game.ringIndex < COURSE.ringCount) {
    const ring = game.rings[game.ringIndex];
    if (game.prevZ >= ring.z || p.z < ring.z) break;
    const dist = Math.hypot(p.x - ring.x, p.y - ring.y);
    if (dist <= ring.radius) {
      ring.state = 'hit';
      game.ringsHit++;
      game.streak++;
      game.bestStreak = Math.max(game.bestStreak, game.streak);
      const centreBonus = Math.round((1 - dist / ring.radius) * 150);
      const gained = 200 + centreBonus + (game.streak - 1) * 50;
      game.score += gained;
      say(game.streak >= 3 ? `STREAK ×${game.streak}  +${gained}` : `CLEAN RING  +${gained}`,
          '#37e08b');
      sfx.ringChime(game.streak);
      p.fuel = Math.min(100, p.fuel + 5); // a clean ring tops up the tank a touch
    } else {
      ring.state = 'missed';
      game.streak = 0;
      say(`MISSED RING ${ring.index + 1}`, '#ff9f43');
      sfx.missBuzz();
    }
    game.ringIndex++;
    if (game.ringIndex === COURSE.ringCount) {
      say('LAND ON THE STRIP 🛬', '#ffd60a', 3.4);
    }
  }
}

function update(dt, now) {
  const p = game.plane;
  if (game.mode === 'title') {
    // Attract mode: the plane cruises the canyon behind the title.
    const target = { roll: Math.max(-0.5, Math.min(0.5, (canyonCentre(p.z + 260) - p.x) / 160)),
                     pitch: Math.max(-0.4, Math.min(0.4, (84 - p.y) / 90)),
                     throttleDelta: 0, boost: false };
    game.controls = target;
    p.throttle = 0.62;
    stepFlight(p, target, dt, now);
    if (p.z > 2600 || p.crashed) { reset(); }
    sfx.setEngine(0, 0, false);
    return;
  }
  if (game.mode !== 'play') return;

  game.time += dt;
  game.prevZ = p.z;
  const controls = input.poll();
  if (controls.boost && p.fuel > 2) {
    p.throttle = Math.min(1, p.throttle + dt * 1.6);
    p.fuel = Math.max(0, p.fuel - dt * 2.4);
  }
  game.controls = controls;
  stepFlight(p, controls, dt, now);
  game.windLabel = p.z < 1800 ? 'wind calm' : p.z < 3800 ? 'crosswind rising' : 'gusty canyon wind';
  checkRingCrossing();

  if (p.hull < game.prevHull && !p.crashed) {
    say('HULL DAMAGE!', '#ff5964');
    sfx.scrapeNoise();
  }
  game.prevHull = p.hull;
  sfx.setEngine(p.throttle, p.speed, true);

  if (p.landed) {
    finish(true, game.ringsHit === COURSE.ringCount
      ? 'A perfect sortie: every ring, then a greased landing.'
      : 'Home on the strip with the canyon behind you.');
  } else if (p.crashed) {
    finish(false, p.fuel <= 0 ? 'The tank ran dry over the canyon.'
      : 'The canyon walls are unforgiving.');
  } else if (p.z > RUNWAY.zEnd + 500) {
    finish(false, 'You flew past the home strip into the dark.');
  }
}

const input = createInput(canvas, {
  onConfirm() {
    sfx.ensureAudio();
    if (game.mode === 'title' || game.mode === 'win' || game.mode === 'lose') startFlight();
    else if (game.mode === 'pause') game.mode = 'play';
  },
  onPause() {
    if (game.mode === 'play') game.mode = 'pause';
    else if (game.mode === 'pause') game.mode = 'play';
  },
  onMute() { say(sfx.toggleMute() ? 'SOUND OFF' : 'SOUND ON', '#bcd0ff', 1.2); },
  onRestart() { if (game.mode === 'play' || game.mode === 'pause') startFlight(); },
  onTap() {
    sfx.ensureAudio();
    if (game.mode === 'title' || game.mode === 'win' || game.mode === 'lose') startFlight();
  },
});

// Deterministic staging for the maker's screenshots (?shot=play|title|landing|win).
function stageShot(name) {
  reset();
  const p = game.plane;
  if (name === 'title') {
    game.mode = 'title';
    p.z = 620; p.x = canyonCentre(620) - 12; p.y = 88; p.speed = 64;
  } else if (name === 'play') {
    game.mode = 'play';
    game.rings[0].state = 'hit'; game.rings[1].state = 'hit';
    game.ringsHit = 2; game.ringIndex = 2; game.streak = 2; game.bestStreak = 2;
    game.score = 1150; game.time = 41;
    const ring = game.rings[2];
    p.z = ring.z - 265; p.x = ring.x - 34; p.y = ring.y + 7;
    p.speed = 76; p.throttle = 0.74; p.bank = 0.34; p.fuel = 82; p.hull = 100;
    say('CLEAN RING  +350', '#37e08b', 60);
  } else if (name === 'landing') {
    game.mode = 'play';
    game.rings.forEach((r, i) => { r.state = i === 7 ? 'missed' : 'hit'; });
    game.ringsHit = 11; game.ringIndex = 12; game.bestStreak = 6;
    game.score = 4280; game.time = 118;
    p.z = RUNWAY.zStart - 430; p.x = RUNWAY.x - 7; p.y = 46;
    p.speed = 54; p.throttle = 0.34; p.bank = -0.08; p.pitch = -0.12;
    p.fuel = 31; p.hull = 86;
    say('LAND ON THE STRIP 🛬', '#ffd60a', 60);
    game.windLabel = 'gusty canyon wind';
  } else if (name === 'win') {
    game.mode = 'play';
    game.rings.forEach((r) => { r.state = 'hit'; });
    game.ringsHit = 12; game.ringIndex = 12; game.bestStreak = 9;
    game.score = 5120; game.time = 126;
    p.z = RUNWAY.zStart + 330; p.x = RUNWAY.x; p.y = RUNWAY.elevation + 2.2;
    p.speed = 0; p.throttle = 0; p.fuel = 27; p.hull = 92; p.landed = true;
    finish(true, 'A perfect sortie: every ring, then a greased landing.');
  }
  game.prevZ = p.z;
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
else { game.plane.x = canyonCentre(0); }

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot || game.mode === 'title') update(dt, now);
  else if (game.mode === 'play' && shot === 'play') {
    // Hold the staged pose, only the world shimmers.
    game.plane.bank = 0.34 + Math.sin(now * 1.4) * 0.03;
  }
  drawScene(ctx, game, now);
  if (game.mode === 'play' || game.mode === 'pause') drawHud(ctx, game, now);
  if (game.mode === 'title') drawTitle(ctx, game, now);
  if (game.mode === 'win' || game.mode === 'lose') drawEnd(ctx, game, now);
  if (game.mode === 'pause') {
    ctx.fillStyle = 'rgba(10,16,34,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#fff3cf';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2);
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('P or Enter to resume · R to restart', VIEW.w / 2, VIEW.h / 2 + 52);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for the maker's own playtest scripts.
window.__skyRings = { game, startFlight, stageShot };
