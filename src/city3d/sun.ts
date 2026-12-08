// Where the Sun stood over the 3D city (v0.82.0), worked out by astronomy-engine (Don Cross, MIT licence) for the
// city's own day in the past: the tilt of the Earth, the calendar and the slowing of the Earth's turning since then
// are all taken into account, so the shadows fall as they did. Times are the city's local solar time (noon when the
// Sun is highest), and the Romans' hours: twelve from sunrise to sunset, longer in summer than in winter.
import { Body, Equator, Horizon, Observer, MakeTime, SearchRiseSet, type AstroTime } from 'astronomy-engine';

export interface SunAt { alt: number; az: number }

/** A moment of a day in the past: year (AD), month (1-12) and day of the proleptic Gregorian calendar, and the hour
 * of local mean solar time. */
function moment(year: number, month: number, day: number, hour: number, lon: number): AstroTime {
  const d = new Date(Date.UTC(2000, month - 1, day, 0, 0, 0));
  d.setUTCFullYear(year);
  return MakeTime(new Date(d.getTime() + (hour - lon / 15) * 3600000));
}

export class SunDay {
  readonly obs: Observer;
  rise = 6; set = 18;
  constructor(readonly lat: number, readonly lon: number, readonly year: number, readonly month: number, readonly day: number) {
    this.obs = new Observer(lat, lon, 0);
    const t0 = moment(year, month, day, 0, lon);
    const r = SearchRiseSet(Body.Sun, this.obs, +1, t0, 1), s = SearchRiseSet(Body.Sun, this.obs, -1, t0, 1);
    if (r) this.rise = ((r.ut - t0.ut) * 24) % 24;
    if (s) this.set = ((s.ut - t0.ut) * 24) % 24;
  }
  /** The Sun's height above the horizon and its bearing (degrees, from north through east) at an hour of the day. */
  at(hour: number): SunAt {
    const t = moment(this.year, this.month, this.day, hour, this.lon);
    const eq = Equator(Body.Sun, t, this.obs, true, true);
    const hz = Horizon(t, this.obs, eq.ra, eq.dec, 'normal');
    return { alt: hz.altitude, az: hz.azimuth };
  }
  /** The Roman hour (1-12 by day; 0 before sunrise or after sunset). */
  romanHour(hour: number): number {
    if (hour < this.rise || hour >= this.set) return 0;
    return Math.min(12, Math.floor(((hour - this.rise) / (this.set - this.rise)) * 12) + 1);
  }
}
