// Point with your phone (v0.60.0): where the back of the phone points in the sky, from its compass and tilt (the
// device orientation of the web, W3C), corrected by a sighting on something known (the Moon, a bright star) because a
// phone's compass is often off by 5–10°. The same direction steers the sky view ("follow the phone").
import { telescope, saveTelescope } from './scope-store';

const RAD = Math.PI / 180;
export interface Aim { alt: number; az: number; ok: boolean; absolute: boolean }

/**
 * The direction the back of the phone points (altitude, azimuth from north through east, degrees) from the phone's
 * angles: alpha about its z axis (out of the screen; counter-clockwise, 0 with the top to the north), beta about x
 * (to the right), gamma about y (up the screen). The back camera looks along −z: the third column of
 * Rz(alpha)·Rx(beta)·Ry(gamma), turned round, in east-north-up.
 */
export function backDirection(alpha: number, beta: number, gamma: number): { alt: number; az: number } {
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD;
  const x = -(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g));
  const y = -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g));
  const z = -(Math.cos(b) * Math.cos(g));
  let az = Math.atan2(x, y) / RAD;
  if (az < 0) az += 360;
  return { alt: Math.asin(Math.max(-1, Math.min(1, z))) / RAD, az };
}

type Listener = (a: Aim) => void;
const listeners = new Set<Listener>();
let raw: { alt: number; az: number; absolute: boolean } | null = null;
let started = false;
let smooth: { alt: number; az: number } | null = null;

function onOrient(e: DeviceOrientationEvent & { webkitCompassHeading?: number }, absoluteEvent: boolean) {
  if (e.beta == null || e.gamma == null) return;
  // iOS gives the compass heading separately (clockwise from north); elsewhere an absolute event's alpha is.
  const heading = typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0 ? e.webkitCompassHeading : null;
  const alpha = heading != null ? 360 - heading : e.alpha;
  if (alpha == null) return;
  const absolute = heading != null || absoluteEvent || !!e.absolute;
  const d = backDirection(alpha, e.beta, e.gamma);
  // Smoothed: a phone's sensors jitter by a degree or two.
  if (!smooth) smooth = d;
  else {
    let da = d.az - smooth.az;
    if (da > 180) da -= 360; else if (da < -180) da += 360;
    smooth = { alt: smooth.alt + (d.alt - smooth.alt) * 0.25, az: (smooth.az + da * 0.25 + 360) % 360 };
  }
  raw = { ...smooth, absolute };
  const fix = telescope().aim;
  const aim: Aim = { alt: Math.max(-90, Math.min(90, raw.alt + fix.alt)), az: (raw.az + fix.az + 360) % 360, ok: true, absolute };
  for (const f of listeners) f(aim);
}
const relEvent = (e: Event) => onOrient(e as DeviceOrientationEvent, false);
const absEvent = (e: Event) => onOrient(e as DeviceOrientationEvent, true);

/** Starts listening (asking for permission where the phone wants it: iOS, from a tap). Resolves false when refused or
 *  when the device has no such sensors. */
export async function startAim(): Promise<boolean> {
  if (typeof DeviceOrientationEvent === 'undefined') return false;
  const req = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (req) { try { if ((await req()) !== 'granted') return false; } catch { return false; } }
  if (!started) {
    started = true;
    const absolute = 'ondeviceorientationabsolute' in (window as object);
    if (absolute) window.addEventListener('deviceorientationabsolute', absEvent);
    else window.addEventListener('deviceorientation', relEvent);
  }
  return true;
}
export function stopAim() {
  if (!started || listeners.size) return;
  started = false; smooth = null; raw = null;
  window.removeEventListener('deviceorientationabsolute', absEvent);
  window.removeEventListener('deviceorientation', relEvent);
}
export function onAim(f: Listener): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); if (!listeners.size) stopAim(); };
}

/** The phone points at something whose true place is known: the difference is kept as the correction. */
export function calibrate(trueAlt: number, trueAz: number): boolean {
  if (!raw) return false;
  let daz = trueAz - raw.az;
  if (daz > 180) daz -= 360; else if (daz < -180) daz += 360;
  saveTelescope({ aim: { az: daz, alt: trueAlt - raw.alt } });
  return true;
}
export const resetCalibration = () => saveTelescope({ aim: { az: 0, alt: 0 } });

/** From where the phone points to the target: how far to turn (right positive) and to raise (up positive). */
export function steer(from: { alt: number; az: number }, to: { alt: number; az: number }): { turn: number; raise: number; off: number } {
  let turn = to.az - from.az;
  if (turn > 180) turn -= 360; else if (turn < -180) turn += 360;
  const raise = to.alt - from.alt;
  // The angle between them on the sky.
  const c = Math.sin(from.alt * RAD) * Math.sin(to.alt * RAD) + Math.cos(from.alt * RAD) * Math.cos(to.alt * RAD) * Math.cos(turn * RAD);
  return { turn, raise, off: Math.acos(Math.max(-1, Math.min(1, c))) / RAD };
}
