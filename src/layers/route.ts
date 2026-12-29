// A journey drawn on the globe: a line along the great circle with an arrow's tip short of its end, broken where the link is
// only argued. The fairy tales' versions and the words that travelled use it.
import { geoDistance, geoInterpolate } from 'd3-geo';
import type { RenderCtx } from './types';

export interface RouteLook { color?: string; sure?: boolean; width?: number; /** Room left at the end, for what stands there. */ gap?: number }
export function route(rc: RenderCtx, a: [number, number], b: [number, number], { color = rc.theme.dark ? '#ffd43b' : '#b45309', sure = true, width = 2.4, gap = 11 }: RouteLook = {}) {
  const { ctx } = rc, f = geoInterpolate(a, b);
  const draw = (w: number, ink: string) => {
    ctx.beginPath();
    let pen = false;
    for (let k = 0; k <= 48; k++) { const p = rc.project(...(f(k / 48) as [number, number])); if (!p) { pen = false; continue; } if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); pen = true; }
    ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.stroke();
  };
  ctx.setLineDash([]); draw(width + 2.6, rc.theme.dark ? 'rgba(10,16,30,0.75)' : 'rgba(255,255,255,0.85)');
  ctx.setLineDash(sure ? [] : [7, 6]); draw(width, color); ctx.setLineDash([]);
  const tip = rc.project(b[0], b[1]), back = rc.project(...(f(0.93) as [number, number]));
  if (!tip || !back || Math.hypot(tip[0] - back[0], tip[1] - back[1]) < 2) return;
  const ang = Math.atan2(tip[1] - back[1], tip[0] - back[0]), x = tip[0] - gap * Math.cos(ang), y = tip[1] - gap * Math.sin(ang);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9 * Math.cos(ang - 0.45), y - 9 * Math.sin(ang - 0.45)); ctx.lineTo(x - 9 * Math.cos(ang + 0.45), y - 9 * Math.sin(ang + 0.45)); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}

/** The part of the globe that holds all the places: their middle, so that a journey of Europe with one end in China shows
 * Europe, and how many degrees across (never more than one side of the globe). */
export function spread(places: [number, number][]): { at: [number, number]; span: number } {
  const R = Math.PI / 180, m = [0, 0, 0];
  for (const [x, y] of places) { m[0] += Math.cos(y * R) * Math.cos(x * R); m[1] += Math.cos(y * R) * Math.sin(x * R); m[2] += Math.sin(y * R); }
  const at: [number, number] = Math.hypot(...m) < 1e-6 ? places[0] : [Math.atan2(m[1], m[0]) / R, Math.atan2(m[2], Math.hypot(m[0], m[1])) / R];
  return { at, span: Math.min(150, Math.max(14, (Math.max(...places.map((p) => geoDistance(p, at))) / R) * 2.5)) };
}
