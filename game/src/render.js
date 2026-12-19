// render.js — the chase-camera scene: sunset sky, canyon terrain mesh,
// river, runway, glowing target rings, scenery and the aircraft itself.
import { COURSE, RUNWAY, canyonCentre, riverCentre, terrainHeight } from './world.js';

export const VIEW = { w: 1280, h: 720 };

function project(cam, wx, wy, wz) {
  const dz = wz - cam.z;
  if (dz < 4) return null;
  const f = 860;
  return {
    x: VIEW.w / 2 + (wx - cam.x) * f / dz,
    y: VIEW.h * 0.47 - (wy - cam.y) * f / dz,
    s: f / dz,
    dz,
  };
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const HAZE = [244, 164, 110];

function terrainColour(h, dz) {
  let c;
  if (h < 14) c = [94, 138, 74];        // valley grass
  else if (h < 34) c = [128, 150, 78];  // scrub
  else if (h < 72) c = [176, 118, 70];  // sandstone
  else if (h < 125) c = [150, 84, 62];  // red rock
  else c = [112, 78, 84];               // high ridge
  return css(mix(c, HAZE, Math.min(0.72, dz / 1500)));
}

function drawSky(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h * 0.72);
  g.addColorStop(0, '#27407c');
  g.addColorStop(0.38, '#5d6fb4');
  g.addColorStop(0.62, '#e08a5e');
  g.addColorStop(0.82, '#f7b267');
  g.addColorStop(1, '#f9cf8e');
  ctx.fillStyle = g;
  ctx.fillRect(-80, -80, VIEW.w + 160, VIEW.h + 160);

  // Low sun ahead, slightly left of the course line.
  const sunX = VIEW.w * 0.60 - (cam.x - canyonCentre(cam.z)) * 0.35;
  const sunY = VIEW.h * 0.335;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
  glow.addColorStop(0, 'rgba(255,236,180,0.95)');
  glow.addColorStop(0.18, 'rgba(255,196,110,0.55)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 360, sunY - 360, 720, 720);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, 6.29); ctx.fill();

  // Two silhouette mountain ranges for depth.
  for (const [base, amp, col, par] of [
    [0.50, 92, 'rgba(84,74,128,0.75)', 0.05],
    [0.55, 64, 'rgba(70,58,104,0.9)', 0.11],
  ]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-80, VIEW.h * base + 130);
    for (let x = -80; x <= VIEW.w + 80; x += 64) {
      const n = Math.sin((x + cam.z * par) * 0.008) + Math.sin((x + cam.z * par) * 0.021 + 3) * 0.55;
      ctx.lineTo(x, VIEW.h * base - Math.abs(n) * amp * 0.5);
    }
    ctx.lineTo(VIEW.w + 80, VIEW.h * base + 130);
    ctx.closePath(); ctx.fill();
  }
  void time;
}

function drawTerrain(ctx, cam) {
  const rows = [];
  for (let dz = 14; dz < 1150; dz *= 1.16) rows.push(dz);
  const cols = [];
  for (let dx = -460; dx <= 460; dx += 38) cols.push(dx);
  for (let r = rows.length - 1; r > 0; r--) {
    const zFar = cam.z + rows[r], zNear = cam.z + rows[r - 1];
    const cFar = canyonCentre(zFar), cNear = canyonCentre(zNear);
    for (let i = 0; i < cols.length - 1; i++) {
      const pts = [
        [cFar + cols[i], zFar], [cFar + cols[i + 1], zFar],
        [cNear + cols[i + 1], zNear], [cNear + cols[i], zNear],
      ].map(([x, z]) => project(cam, x, terrainHeight(x, z), z));
      if (pts.some((p) => !p)) continue;
      const hMid = terrainHeight(cNear + cols[i], zNear);
      ctx.fillStyle = terrainColour(hMid, rows[r]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.closePath(); ctx.fill();
    }
    // River ribbon down the valley floor.
    const river = [zFar, zNear].map((z) => {
      const cx = riverCentre(z);
      return [project(cam, cx - 13, terrainHeight(cx, z) + 0.6, z),
              project(cam, cx + 13, terrainHeight(cx, z) + 0.6, z)];
    });
    if (river.flat().every(Boolean)) {
      ctx.fillStyle = `rgba(64,150,190,${Math.max(0.25, 0.9 - rows[r] / 1300)})`;
      ctx.beginPath();
      ctx.moveTo(river[0][0].x, river[0][0].y);
      ctx.lineTo(river[0][1].x, river[0][1].y);
      ctx.lineTo(river[1][1].x, river[1][1].y);
      ctx.lineTo(river[1][0].x, river[1][0].y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawRunway(ctx, cam, time) {
  if (cam.z > RUNWAY.zEnd + 60) return;
  const corners = [
    [RUNWAY.x - RUNWAY.halfWidth, RUNWAY.zStart], [RUNWAY.x + RUNWAY.halfWidth, RUNWAY.zStart],
    [RUNWAY.x + RUNWAY.halfWidth, RUNWAY.zEnd], [RUNWAY.x - RUNWAY.halfWidth, RUNWAY.zEnd],
  ].map(([x, z]) => project(cam, x, RUNWAY.elevation + 0.4, z));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#3c414d';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  corners.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  // Centreline dashes and threshold bars.
  ctx.fillStyle = '#f5f2e4';
  for (let z = RUNWAY.zStart + 30; z < RUNWAY.zEnd - 40; z += 90) {
    const a = project(cam, RUNWAY.x - 1.6, RUNWAY.elevation + 0.6, z);
    const b = project(cam, RUNWAY.x + 1.6, RUNWAY.elevation + 0.6, z + 42);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), b.y, Math.max(2, Math.abs(b.x - a.x)), Math.max(2, a.y - b.y));
  }
  // Edge lights, pulsing amber so the strip reads from far out.
  for (let z = RUNWAY.zStart; z <= RUNWAY.zEnd; z += 75) {
    for (const side of [-1, 1]) {
      const p = project(cam, RUNWAY.x + side * (RUNWAY.halfWidth + 3), RUNWAY.elevation + 1.4, z);
      if (!p) continue;
      const r = Math.max(1.6, 2.6 * p.s);
      ctx.fillStyle = Math.sin(time * 4 + z * 0.05) > 0 ? '#ffd166' : '#ff9f43';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.fill();
    }
  }
}

function drawRing(ctx, cam, ring, isNext, time) {
  const c = project(cam, ring.x, ring.y, ring.z);
  if (!c || c.dz > 1400) return;
  const r = ring.radius * c.s;
  if (r < 3) return;
  const done = ring.state !== 'pending';
  const col = ring.state === 'hit' ? '#37e08b' : ring.state === 'missed' ? '#8b93a7'
    : isNext ? '#ffd60a' : '#ffb703';
  ctx.save();
  ctx.globalAlpha = done ? 0.45 : 1;
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2.5, r * 0.085);
  ctx.shadowColor = col;
  ctx.shadowBlur = isNext ? 26 + Math.sin(time * 5) * 8 : 10;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 6.29); ctx.stroke();
  ctx.shadowBlur = 0;
  // Corner beacons on the ring so its size reads in a still frame.
  ctx.fillStyle = '#fff8e1';
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + time * (isNext ? 0.9 : 0.25);
    ctx.beginPath();
    ctx.arc(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, Math.max(2, r * 0.055), 0, 6.29);
    ctx.fill();
  }
  if (isNext && r > 26) {
    ctx.fillStyle = '#1d2438';
    ctx.font = `800 ${Math.max(15, r * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(ring.index + 1), c.x, c.y - r - Math.max(14, r * 0.3));
  }
  ctx.restore();
}

function drawScenery(ctx, cam, scenery, time) {
  const items = [];
  for (const t of scenery.trees) {
    const dz = t.z - cam.z;
    if (dz > 16 && dz < 900) items.push({ ...t, kind: 'tree', dz });
  }
  for (const r of scenery.rocks) {
    const dz = r.z - cam.z;
    if (dz > 16 && dz < 800) items.push({ ...r, kind: 'rock', dz });
  }
  items.sort((a, b) => b.dz - a.dz);
  for (const it of items) {
    const base = terrainHeight(it.x, it.z);
    const p = project(cam, it.x, base, it.z);
    if (!p) continue;
    if (it.kind === 'tree') {
      const h = Math.min(120, 15 * it.s * p.s), w = Math.min(52, 6.5 * it.s * p.s);
      if (h < 3) continue;
      ctx.fillStyle = css(mix([34, 84, 52], HAZE, Math.min(0.7, it.dz / 1100)));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.lineTo(p.x - w, p.y);
      ctx.lineTo(p.x + w, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(p.x - w * 0.12, p.y - h * 0.18, w * 0.24, h * 0.18);
    } else {
      const w = 9 * it.s * p.s, h = 5 * it.s * p.s;
      if (w < 3) continue;
      ctx.fillStyle = css(mix([122, 96, 88], HAZE, Math.min(0.7, it.dz / 1000)));
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x - w * 0.3, p.y - h);
      ctx.lineTo(p.x + w * 0.5, p.y - h * 0.7); ctx.lineTo(p.x + w, p.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Clouds drift above the ridges.
  for (const cl of scenery.clouds) {
    const p = project(cam, cl.x, cl.y, cl.z);
    if (!p || p.dz > 2600) continue;
    const w = Math.min(300, cl.s * p.s);
    if (w < 14) continue;
    ctx.fillStyle = 'rgba(255,226,196,0.6)';
    for (const [ox, oy, ow] of [[0, 0, 1], [-0.45, 0.12, 0.62], [0.45, 0.1, 0.7], [0.1, -0.22, 0.55]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, w * ow, w * ow * 0.30, 0, 0, 6.29);
      ctx.fill();
    }
  }
  // A few birds crossing the valley.
  ctx.strokeStyle = 'rgba(38,34,54,0.85)';
  ctx.lineWidth = 2.4;
  for (const b of scenery.birds) {
    const bx = b.x + Math.sin(time * 0.24 + b.phase) * 60;
    const p = project(cam, bx, b.y + Math.sin(time * 1.7 + b.phase) * 3, b.z);
    if (!p || p.dz > 700) continue;
    const w = Math.max(5, 7 * p.s), flap = Math.sin(time * 9 + b.phase) * w * 0.45;
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap);
    ctx.quadraticCurveTo(p.x, p.y + 2, p.x + w, p.y - flap);
    ctx.stroke();
  }
}

// The aircraft, drawn large from a rear three-quarter chase view.
export function drawPlane(ctx, game, time) {
  const p = game.plane;
  const cx = VIEW.w / 2 + (p.x - game.cam.x) * 2.1;
  const cy = VIEW.h * 0.70 - p.pitch * 90 + Math.sin(time * 7) * 1.6;
  const roll = game.controls.roll;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.92);
  const S = 1.0;
  ctx.scale(S, S);

  // Soft shadow far below is skipped; exhaust shimmer instead.
  if (p.throttle > 0.15 && !p.crashed) {
    const flick = 0.75 + Math.sin(time * 41) * 0.25;
    const flame = ctx.createRadialGradient(0, 58, 2, 0, 58, 46 * p.throttle * flick);
    flame.addColorStop(0, 'rgba(255,214,120,0.85)');
    flame.addColorStop(0.5, 'rgba(255,130,60,0.35)');
    flame.addColorStop(1, 'rgba(255,110,50,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.ellipse(0, 62, 20, 44 * p.throttle * flick, 0, 0, 6.29); ctx.fill();
  }
  if (p.hull < 55 && !p.crashed) { // damage smoke trail
    ctx.fillStyle = 'rgba(70,70,78,0.4)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(time * 3 + i) * 6, 66 + i * 26, 9 + i * 6, 0, 6.29);
      ctx.fill();
    }
  }

  // Main wing with orange tips and deflecting ailerons.
  const wingGrad = ctx.createLinearGradient(-215, 0, 215, 0);
  wingGrad.addColorStop(0, '#f4f1e6'); wingGrad.addColorStop(0.5, '#fdfaf0');
  wingGrad.addColorStop(1, '#e9e2cf');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-218, 26); ctx.lineTo(-52, -6); ctx.lineTo(52, -6); ctx.lineTo(218, 26);
  ctx.lineTo(206, 44); ctx.lineTo(48, 22); ctx.lineTo(-48, 22); ctx.lineTo(-206, 44);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,80,60,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f26430';
  ctx.beginPath(); ctx.moveTo(-218, 26); ctx.lineTo(-168, 17); ctx.lineTo(-162, 36); ctx.lineTo(-206, 44); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(218, 26); ctx.lineTo(168, 17); ctx.lineTo(162, 36); ctx.lineTo(206, 44); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9d2ba';
  const ail = roll * 10;
  ctx.beginPath(); ctx.moveTo(-160, 34); ctx.lineTo(-70, 20); ctx.lineTo(-70, 30 + ail); ctx.lineTo(-158, 43 + ail); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(160, 34); ctx.lineTo(70, 20); ctx.lineTo(70, 30 - ail); ctx.lineTo(158, 43 - ail); ctx.closePath(); ctx.fill();
  // Registration stripes along the wing.
  ctx.fillStyle = '#16697a';
  ctx.fillRect(-150, 24, 96, 5); ctx.fillRect(54, 24, 96, 5);

  // Tailplane and fin.
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.moveTo(-92, 66); ctx.lineTo(-24, 48); ctx.lineTo(24, 48); ctx.lineTo(92, 66);
  ctx.lineTo(84, 78); ctx.lineTo(-84, 78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f26430';
  ctx.beginPath();
  ctx.moveTo(-7, 52); ctx.lineTo(0, -34); ctx.lineTo(16, -30); ctx.lineTo(13, 54);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff8e1';
  ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SR', 4, 8);

  // Fuselage, spine and canopy.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#d8d0b8'); body.addColorStop(0.38, '#fdfaf0');
  body.addColorStop(0.62, '#f7f2df'); body.addColorStop(1, '#cfc5a8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.bezierCurveTo(34, -80, 46, -34, 44, 8);
  ctx.bezierCurveTo(42, 44, 26, 66, 0, 70);
  ctx.bezierCurveTo(-26, 66, -42, 44, -44, 8);
  ctx.bezierCurveTo(-46, -34, -34, -80, 0, -88);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,80,60,0.4)'; ctx.stroke();
  ctx.fillStyle = '#16697a';
  ctx.beginPath();
  ctx.moveTo(-44, 26); ctx.quadraticCurveTo(0, 40, 44, 26);
  ctx.lineTo(42, 40); ctx.quadraticCurveTo(0, 54, -42, 40);
  ctx.closePath(); ctx.fill();
  const canopy = ctx.createLinearGradient(0, -84, 0, -18);
  canopy.addColorStop(0, '#bfe9ff'); canopy.addColorStop(0.55, '#3d7ea6');
  canopy.addColorStop(1, '#1d4e63');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.bezierCurveTo(24, -80, 30, -48, 26, -22);
  ctx.quadraticCurveTo(0, -12, -26, -22);
  ctx.bezierCurveTo(-30, -48, -24, -80, 0, -86);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-11, -58, 7, 20, 0.35, 0, 6.29); ctx.fill();
  // Pilot helmet silhouette inside the canopy.
  ctx.fillStyle = '#26324d';
  ctx.beginPath(); ctx.arc(0, -34, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f26430';
  ctx.beginPath(); ctx.arc(0, -37, 11, Math.PI, 6.29); ctx.fill();

  // Navigation lights: red left, green right, white tail strobe.
  const blink = Math.sin(time * 6) > 0.55;
  ctx.fillStyle = '#ff3355';
  ctx.beginPath(); ctx.arc(-214, 33, 6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2bff88';
  ctx.beginPath(); ctx.arc(214, 33, 6, 0, 6.29); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 72, 7, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

export function drawScene(ctx, game, time) {
  const p = game.plane;
  game.cam = {
    x: p.x * 0.86 + canyonCentre(p.z) * 0.14,
    y: p.y + 13,
    z: p.z - 30,
  };
  ctx.save();
  // The horizon tilts against the bank, like a real chase camera.
  ctx.translate(VIEW.w / 2, VIEW.h * 0.47);
  ctx.rotate(-p.bank * 0.38);
  ctx.translate(-VIEW.w / 2, -VIEW.h * 0.47);
  drawSky(ctx, game.cam, time);
  drawTerrain(ctx, game.cam);
  drawRunway(ctx, game.cam, time);
  drawScenery(ctx, game.cam, game.scenery, time);
  const sorted = [...game.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) drawRing(ctx, game.cam, ring, ring.index === game.ringIndex, time);
  ctx.restore();

  // Speed streaks at the frame edges when fast.
  if (p.speed > 82 && game.mode === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const y = ((i * 137 + time * 900) % VIEW.h);
      const side = i % 2 ? 0 : VIEW.w;
      const len = 60 + (i * 29) % 70;
      ctx.beginPath();
      ctx.moveTo(side, y);
      ctx.lineTo(side + (side === 0 ? len : -len), y + 8);
      ctx.stroke();
    }
  }
  drawPlane(ctx, game, time);

  // Gentle vignette to seat the HUD.
  const v = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  v.addColorStop(0, 'rgba(10,14,30,0)');
  v.addColorStop(1, 'rgba(10,14,30,0.34)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

export { project };
export const COURSE_END = COURSE.runwayZ + COURSE.runwayLength;
