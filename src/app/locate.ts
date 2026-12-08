// "Use my location" (v0.82.1): one way of asking the device where it is, for every panel that offers it. It asks for
// an approximate place (a few kilometres is all the app needs), asks again once if the phone is slow, says what went
// wrong when it can't (the app not allowed, the phone's location off, too slow) instead of only "Couldn't find where
// you are", and can fall back to the last place it found. That place is kept on the device and sent nowhere.
import { L } from './i18n';

const LAST = 'atlas-globe:last-place';

export interface Found { lon: number; lat: number; /** The last place found before, not a new one. */ old?: boolean }

/** The place last found on this device (to a hundredth of a degree, about a kilometre), or null. */
export function lastPlace(): Found | null {
  try {
    const p = JSON.parse(localStorage.getItem(LAST) ?? 'null') as { lon: number; lat: number } | null;
    return p && Number.isFinite(p.lon) && Number.isFinite(p.lat) ? { lon: p.lon, lat: p.lat, old: true } : null;
  } catch { return null; }
}

function ask(o: PositionOptions): Promise<GeolocationPosition | GeolocationPositionError> {
  return new Promise((ok) => navigator.geolocation.getCurrentPosition(ok, ok, o));
}

/** What went wrong, in words. The apps' own errors say more than the web's codes. */
export function whyNot(e: GeolocationPositionError | null): string {
  const m = String(e?.message ?? '');
  if (/enable location|not enabled|location services|disabled|turned off|settings/i.test(m)) return L('Your phone’s location is turned off: turn it on and try again.', 'La ubicación del teléfono está desactivada: actívala y vuelve a intentarlo.');
  if (e?.code === 1) return L('The app isn’t allowed to know where you are: you can allow it in the phone’s settings.', 'La app no tiene permiso para saber dónde estás: puedes dárselo en los ajustes del teléfono.');
  if (e?.code === 3) return L('Your phone took too long to find where you are: try again in a moment.', 'El teléfono tardó demasiado en saber dónde estás: vuelve a intentarlo en un momento.');
  return L('Couldn’t find where you are.', 'No se pudo saber dónde estás.');
}

/**
 * Where the device is. `toast` shows what went wrong (leave it out to ask quietly); `fallback` uses the last place
 * found when no new one comes.
 */
export async function locateMe(o: { toast?: (m: string) => void; fallback?: boolean } = {}): Promise<Found | null> {
  if (!navigator.geolocation) { o.toast?.(L('This device can’t tell where you are.', 'Este dispositivo no puede saber dónde estás.')); return null; }
  let r = await ask({ enableHighAccuracy: false, maximumAge: 30 * 60 * 1000, timeout: 15000 });
  // Slow or unavailable: once more, letting the phone use whatever it has (satellites too).
  if (!('coords' in r) && r.code !== 1 && !/enable location|not enabled|location services|disabled/i.test(String(r.message))) {
    r = await ask({ enableHighAccuracy: true, maximumAge: 30 * 60 * 1000, timeout: 20000 });
  }
  if ('coords' in r) {
    const found = { lon: Math.round(r.coords.longitude * 100) / 100, lat: Math.round(r.coords.latitude * 100) / 100 };
    try { localStorage.setItem(LAST, JSON.stringify(found)); } catch { /* private mode */ }
    return { lon: r.coords.longitude, lat: r.coords.latitude };
  }
  const last = o.fallback ? lastPlace() : null;
  o.toast?.(last ? `${whyNot(r)} ${L('Showing where you were last found.', 'Se muestra dónde estabas la última vez.')}` : whyNot(r));
  return last;
}
