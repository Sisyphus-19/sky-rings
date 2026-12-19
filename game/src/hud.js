// hud.js — lit flight instruments and screens: altitude and speed tapes,
// compass, score, hull and fuel, target guidance, title and debrief.
import { headingDeg, stallWarning } from './flight.js';
import { COURSE } from './world.js';
import { VIEW } from './render.js';

const PANEL = 'rgba(13,20,38,0.78)';
const AMBER = '#ffd166';
const GREEN = '#37e08b';
const INK = '#f5f2e4';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,209,102,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
}

function label(ctx, text, x, y, size, colour = INK, align = 'center', weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Vertical tape: altitude on the left, airspeed on the right.
function tape(ctx, x, title, value, unit, step, colour) {
  panel(ctx, x, 150, 104, 330);
  label(ctx, title, x + 52, 172, 15, AMBER);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, 192, 92, 238); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    const y = 311 - (v - value) * (238 / (step * 8));
    ctx.strokeStyle = 'rgba(245,242,228,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + 34, y); ctx.stroke();
    if (v >= 0) label(ctx, String(Math.round(v)), x + 66, y, 19, INK);
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x + 2, 311); ctx.lineTo(x + 20, 299); ctx.lineTo(x + 20, 323);
  ctx.closePath(); ctx.fill();
  panel(ctx, x + 14, 438, 76, 34, 8);
  label(ctx, `${Math.round(value)}${unit}`, x + 52, 456, 21, colour);
}

function compass(ctx, heading) {
  panel(ctx, VIEW.w / 2 - 190, 16, 380, 52);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.save();
  ctx.beginPath(); ctx.rect(VIEW.w / 2 - 182, 20, 364, 44); ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round((heading + d) / 15) * 15) % 360 + 360) % 360;
    const x = VIEW.w / 2 + (deg - heading + (Math.abs(deg - heading) > 180 ? (deg > heading ? -360 : 360) : 0)) * 3;
    if (x < VIEW.w / 2 - 190 || x > VIEW.w / 2 + 190) continue;
    ctx.strokeStyle = 'rgba(245,242,228,0.65)';
    ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, 36); ctx.stroke();
    if (names[deg] || deg % 30 === 0) label(ctx, names[deg] || String(deg), x, 50, 16, names[deg] ? AMBER : INK);
  }
  ctx.restore();
  ctx.fillStyle = '#ff5964';
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2, 70); ctx.lineTo(VIEW.w / 2 - 9, 56); ctx.lineTo(VIEW.w / 2 + 9, 56);
  ctx.closePath(); ctx.fill();
}

function bar(ctx, x, y, w, title, value, colour) {
  label(ctx, title, x, y, 15, AMBER, 'left');
  ctx.fillStyle = 'rgba(245,242,228,0.18)';
  ctx.beginPath(); ctx.roundRect(x + 62, y - 9, w, 18, 9); ctx.fill();
  ctx.fillStyle = value < 28 ? '#ff5964' : colour;
  ctx.beginPath(); ctx.roundRect(x + 62, y - 9, Math.max(8, w * value / 100), 18, 9); ctx.fill();
  label(ctx, `${Math.round(value)}%`, x + 70 + w, y, 16, INK, 'left');
}

export function drawHud(ctx, game, time) {
  const p = game.plane;
  compass(ctx, headingDeg(p));
  tape(ctx, 22, 'ALTITUDE', p.y * 3.28, 'ft', 100, GREEN);
  tape(ctx, VIEW.w - 126, 'AIRSPEED', p.speed * 1.94, 'kt', 20, AMBER);

  // Score block, top-left; mission block, top-right.
  panel(ctx, 22, 16, 252, 104);
  label(ctx, 'SCORE', 42, 40, 15, AMBER, 'left');
  label(ctx, String(game.score).padStart(6, '0'), 42, 76, 42, INK, 'left', 900);
  label(ctx, `TIME ${formatTime(game.time)}`, 42, 104, 16, '#bcd0ff', 'left');

  panel(ctx, VIEW.w - 274, 16, 252, 104);
  const ringLabel = game.ringIndex < COURSE.ringCount
    ? `RING ${game.ringIndex + 1} / ${COURSE.ringCount}` : 'LAND ON THE STRIP';
  label(ctx, ringLabel, VIEW.w - 42, 44, 26, AMBER, 'right', 900);
  label(ctx, `${game.ringsHit} clean · best streak ${game.bestStreak}`,
        VIEW.w - 42, 78, 17, INK, 'right');
  label(ctx, game.windLabel, VIEW.w - 42, 103, 15, '#bcd0ff', 'right');

  // Hull, fuel and throttle, bottom-left.
  panel(ctx, 22, VIEW.h - 118, 330, 96);
  bar(ctx, 42, VIEW.h - 92, 170, 'HULL', p.hull, GREEN);
  bar(ctx, 42, VIEW.h - 60, 170, 'FUEL', p.fuel, AMBER);
  bar(ctx, 42, VIEW.h - 28, 170, 'THR', p.throttle * 100, '#4cc9f0');

  // Artificial horizon mini-gauge, bottom-right.
  panel(ctx, VIEW.w - 172, VIEW.h - 172, 150, 150);
  ctx.save();
  ctx.beginPath(); ctx.arc(VIEW.w - 97, VIEW.h - 97, 58, 0, 6.29); ctx.clip();
  ctx.translate(VIEW.w - 97, VIEW.h - 97);
  ctx.rotate(-p.bank);
  ctx.fillStyle = '#3d7ea6'; ctx.fillRect(-70, -70 + p.pitch * 60, 140, 70);
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(-70, p.pitch * 60, 140, 70);
  ctx.restore();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(VIEW.w - 140, VIEW.h - 97); ctx.lineTo(VIEW.w - 112, VIEW.h - 97);
  ctx.moveTo(VIEW.w - 82, VIEW.h - 97); ctx.lineTo(VIEW.w - 54, VIEW.h - 97);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(VIEW.w - 97, VIEW.h - 97, 5, 0, 6.29); ctx.fill();

  drawGuidance(ctx, game, time);

  if (game.message && time < game.messageUntil) {
    const a = Math.min(1, (game.messageUntil - time) * 2);
    ctx.save(); ctx.globalAlpha = a;
    panel(ctx, VIEW.w / 2 - 300, 92, 600, 58);
    label(ctx, game.message, VIEW.w / 2, 122, 30, game.messageColour || AMBER, 'center', 900);
    ctx.restore();
  }
  if (stallWarning(p) && game.mode === 'play' && Math.sin(time * 8) > -0.2) {
    label(ctx, '⚠ STALL — PUSH THE NOSE DOWN', VIEW.w / 2, 176, 27, '#ff5964', 'center', 900);
  }
  if (p.fuel < 18 && p.fuel > 0 && game.mode === 'play') {
    label(ctx, 'LOW FUEL', VIEW.w / 2, 208, 24, '#ff9f43', 'center', 900);
  }
}

// Arrow and distance to the next ring (or the runway), plus a progress rail.
function drawGuidance(ctx, game, time) {
  const p = game.plane;
  const target = game.ringIndex < COURSE.ringCount
    ? game.rings[game.ringIndex]
    : { x: game.runwayX, y: 20, z: game.runwayZ };
  const dx = target.x - p.x, dy = target.y - p.y, dz = Math.max(1, target.z - p.z);
  const ang = Math.atan2(-dy, dz) + Math.atan2(dx, dz) * 0; // vertical cue below
  void ang;
  const ax = VIEW.w / 2 + Math.max(-260, Math.min(260, dx / dz * 620));
  const ay = VIEW.h * 0.40 - Math.max(-150, Math.min(150, dy / dz * 620));
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(Math.atan2(dx, dz) * 1.4);
  ctx.fillStyle = '#ffd60a';
  ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 14;
  const bob = Math.sin(time * 5) * 4;
  ctx.beginPath();
  ctx.moveTo(0, -26 + bob); ctx.lineTo(17, 12 + bob); ctx.lineTo(0, 4 + bob);
  ctx.lineTo(-17, 12 + bob); ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, `${Math.round(dz)} m`, ax, ay + 40, 20, '#fff3cf', 'center', 900);

  // Course progress rail along the bottom centre.
  const rx = VIEW.w / 2 - 260, rw = 520, ry = VIEW.h - 34;
  panel(ctx, rx - 16, ry - 22, rw + 32, 44, 10);
  ctx.strokeStyle = 'rgba(245,242,228,0.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + rw, ry); ctx.stroke();
  game.rings.forEach((ring, i) => {
    const x = rx + rw * (i + 1) / (COURSE.ringCount + 1);
    ctx.fillStyle = ring.state === 'hit' ? GREEN : ring.state === 'missed' ? '#8b93a7'
      : i === game.ringIndex ? '#ffd60a' : '#5d6fb4';
    ctx.beginPath(); ctx.arc(x, ry, i === game.ringIndex ? 9 : 6.5, 0, 6.29); ctx.fill();
  });
  label(ctx, '🛬', rx + rw + 2, ry, 20, INK);
  const px = rx + rw * Math.min(1, p.z / (game.runwayZ + 200));
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(px, ry - 15); ctx.lineTo(px - 7, ry - 26); ctx.lineTo(px + 7, ry - 26);
  ctx.closePath(); ctx.fill();
}

export function formatTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(10,16,34,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  label(ctx, 'SKY RINGS', VIEW.w / 2, 128, 104, '#fff3cf', 'center', 900);
  label(ctx, 'C A N Y O N   F L I G H T', VIEW.w / 2, 192, 30, AMBER, 'center', 800);
  panel(ctx, VIEW.w / 2 - 360, 232, 720, 118);
  label(ctx, 'Thread 12 glowing rings down the canyon at sunset,', VIEW.w / 2, 266, 25, INK);
  label(ctx, 'mind your fuel and hull, then land on the home strip.', VIEW.w / 2, 302, 25, INK);
  label(ctx, 'Clean rings build your streak multiplier.', VIEW.w / 2, 334, 21, '#bcd0ff');
  panel(ctx, VIEW.w / 2 - 360, 372, 720, 128);
  label(ctx, '← →  bank      ↑ ↓  climb / dive      W / S  throttle', VIEW.w / 2, 406, 25, INK);
  label(ctx, 'Mouse or drag to steer · Space = boost · P = pause', VIEW.w / 2, 444, 22, '#bcd0ff');
  label(ctx, 'Land slow and level. Scraping the canyon floor costs hull.', VIEW.w / 2, 476, 20, '#ffb4a2');
  panel(ctx, VIEW.w / 2 - 190, 540, 380, 72);
  const pulse = 0.78 + Math.sin(time * 4) * 0.22;
  ctx.save(); ctx.globalAlpha = pulse;
  label(ctx, '▶  TAKE OFF', VIEW.w / 2, 577, 38, GREEN, 'center', 900);
  ctx.restore();
  label(ctx, 'Press Enter or tap to fly', VIEW.w / 2, 642, 20, INK);
  void game;
}

export function drawEnd(ctx, game, time) {
  const won = game.mode === 'win';
  ctx.fillStyle = won ? 'rgba(8,26,22,0.55)' : 'rgba(30,10,14,0.58)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  label(ctx, won ? '🛬  LANDED!' : '💥  DOWN IN THE CANYON', VIEW.w / 2, 150, 72,
        won ? GREEN : '#ff5964', 'center', 900);
  label(ctx, game.endReason, VIEW.w / 2, 212, 27, INK);
  panel(ctx, VIEW.w / 2 - 300, 252, 600, 252);
  const rows = [
    ['Rings threaded', `${game.ringsHit} / ${COURSE.ringCount}`],
    ['Best streak', `×${game.bestStreak}`],
    ['Flight time', formatTime(game.time)],
    ['Hull remaining', `${Math.round(game.plane.hull)}%`],
    ['Fuel remaining', `${Math.round(game.plane.fuel)}%`],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k, VIEW.w / 2 - 250, 292 + i * 42, 24, '#bcd0ff', 'left');
    label(ctx, v, VIEW.w / 2 + 250, 292 + i * 42, 26, INK, 'right', 900);
  });
  label(ctx, `SCORE  ${game.score}`, VIEW.w / 2, 556, 52, AMBER, 'center', 900);
  if (won) label(ctx, `PILOT GRADE  ${game.grade}`, VIEW.w / 2, 612, 34, GREEN, 'center', 900);
  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.save(); ctx.globalAlpha = pulse;
  label(ctx, 'Press Enter or tap to fly again', VIEW.w / 2, 668, 24, INK);
  ctx.restore();
}
