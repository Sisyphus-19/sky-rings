// flight.js — aircraft state and the physics step: throttle, bank, pitch,
// stall, wind gusts, fuel burn, terrain collision and the landing check.
import { COURSE, RUNWAY, terrainHeight } from './world.js';

export function newPlane() {
  return {
    x: 0, y: 86, z: 0,
    vx: 0, vy: 0, speed: 58,          // m/s forward
    bank: 0, pitch: 0,                // radians, smoothed for the camera
    throttle: 0.62,
    hull: 100, fuel: 100,
    onGround: false, crashed: false, landed: false,
    scrapeCooldown: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// controls: { roll: -1..1, pitch: -1..1, throttleDelta, brake }
export function stepFlight(p, controls, dt, time) {
  if (p.crashed || p.landed) return;
  p.throttle = clamp(p.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;

  // Bank turns the plane sideways; pitch trades speed for altitude.
  const targetBank = controls.roll * 0.85;
  p.bank += (targetBank - p.bank) * Math.min(1, dt * 4.2);
  const targetPitch = controls.pitch * 0.42;
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 3.0);

  const gust = Math.sin(time * 0.7) * Math.sin(time * 0.23 + 2) * 3.2
             * (0.4 + p.z / COURSE.runwayZ); // wind picks up down-course
  p.vx = Math.sin(p.bank) * p.speed * 0.62 + gust;
  const lift = Math.cos(p.bank) * Math.min(1, p.speed / 46);
  p.vy = clamp(Math.sin(p.pitch) * p.speed * 0.40 - (1 - lift) * 15, -15, 17);

  const thrust = p.throttle * 34;
  const drag = 0.0062 * p.speed * p.speed + Math.abs(p.bank) * 2.4;
  p.speed = clamp(p.speed + (thrust - drag - Math.sin(p.pitch) * 22) * dt, 14, 118);

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.speed * dt;
  p.y = Math.min(p.y, COURSE.ceiling);
  p.fuel = Math.max(0, p.fuel - dt * (0.42 + p.throttle * 0.92));
  p.scrapeCooldown = Math.max(0, p.scrapeCooldown - dt);

  const ground = terrainHeight(p.x, p.z);
  const overRunway = p.z > RUNWAY.zStart && p.z < RUNWAY.zEnd
    && Math.abs(p.x - RUNWAY.x) < RUNWAY.halfWidth;
  const floorY = overRunway ? RUNWAY.elevation : ground;

  if (p.y <= floorY + 2.2) {
    const gentle = p.vy > -9.5 && Math.abs(p.bank) < 0.4;
    if (overRunway && gentle && p.speed < 80) {
      p.y = floorY + 2.2; p.landed = true; p.onGround = true;
    } else if (gentle && p.speed < 40 && !overRunway) {
      // A rough belly scrape on the canyon floor: survivable, costly.
      p.y = floorY + 2.2; p.vy = 6; p.speed *= 0.82;
      if (p.scrapeCooldown <= 0) { p.hull -= 14; p.scrapeCooldown = 1.2; }
    } else {
      p.y = floorY + 2.2; p.crashed = true; p.hull = 0;
    }
  }
  if (p.hull <= 0) p.crashed = true;
}

// Heading in degrees for the compass tape: course direction plus drift.
export function headingDeg(p) {
  const drift = Math.atan2(p.vx, Math.max(10, p.speed)) * 180 / Math.PI;
  return ((drift % 360) + 360) % 360;
}

export function stallWarning(p) {
  return p.speed < 34 && p.y > terrainHeight(p.x, p.z) + 12;
}
