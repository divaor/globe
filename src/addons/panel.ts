// Add-ons (v0.58.0): Settings → Add-ons. Install a pack from a file or a link (or the sample), see what it adds before
// installing, turn packs on and off, open what each adds, share it, update it, remove it.
import { Upload, Link2, Share2, Trash2, RefreshCw, Download, Sparkles } from 'lucide';
import { h, icon, clear, add, toggle } from '../ui/dom';
import { L, Lc, fmtNumber, appLocale } from '../app/i18n';
import { dataUrl } from '../data/store';
import { isNative } from '../native/platform';
import type { Shell } from '../ui/shell';
import type { Addons, Live, Preview } from './addons';
import type { Pack } from './format';
import { measure, packProgress, resetProgress, badgeKey } from './progress';
import { customTag } from './tag';
import { ptx } from './text';
import { soundtrack, musicWanted, setMusicWanted, bgWanted } from './soundtrack';

/** What a pack adds, in words: "12 quizzes · 3 tours". */
export function contentLine(p: Pack): string {
  const parts: string[] = [];
  const n = (l: unknown[] | undefined) => l?.length ?? 0;
  if (n(p.quizzes)) parts.push(L('{0, plural, one {# quiz} other {# quizzes}}', '{0, plural, one {# concurso} other {# concursos}}', n(p.quizzes)));
  if (n(p.tours)) parts.push(L('{0, plural, one {# tour} other {# tours}}', '{0, plural, one {# visita} other {# visitas}}', n(p.tours)));
  if (n(p.stories)) parts.push(L('{0, plural, one {# story} other {# stories}}', '{0, plural, one {# historia} other {# historias}}', n(p.stories)));
  if (n(p.fills)) parts.push(L('{0, plural, one {# map to fill} other {# maps to fill}}', '{0, plural, one {# mapa para llenar} other {# mapas para llenar}}', n(p.fills)));
  if (n(p.decks)) parts.push(L('{0, plural, one {# deck} other {# decks}}', '{0, plural, one {# mazo} other {# mazos}}', n(p.decks)));
  if (n(p.filters)) parts.push(L('{0, plural, one {# filter} other {# filters}}', '{0, plural, one {# filtro} other {# filtros}}', n(p.filters)));
  if (n(p.dailies)) parts.push(L('{0, plural, one {# daily challenge} other {# daily challenges}}', '{0, plural, one {# reto diario} other {# retos diarios}}', n(p.dailies)));
  if (n(p.achievements)) parts.push(L('{0, plural, one {# achievement} other {# achievements}}', '{0, plural, one {# logro} other {# logros}}', n(p.achievements)));
  return parts.join(' · ');
}

/** The web hosts a pack loads pictures and sounds from (shown before installing: the reader's device will reach them). */
function mediaHosts(p: Pack): string[] {
  const hosts = new Set<string>();
  const walk = (x: unknown, key: string) => {
    if (typeof x === 'string') {
      if (!['img', 'audio', 'sound', 'music', 'src', 'geojson'].includes(key) && !/^media\./.test(key)) return;
      if (x.startsWith('https://')) { try { hosts.add(new URL(x).hostname); } catch { /* not an address */ } }
      else if (x.startsWith('commons:')) { hosts.add('commons.wikimedia.org'); hosts.add('upload.wikimedia.org'); }
      return;
    }
    if (Array.isArray(x)) { for (const v of x) walk(v, key); return; }
    if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, key === 'media' ? `media.${k}` : k);
  };
  walk(p, '');
  return [...hosts].sort();
}

/** The guide to making add-ons (docs/ADDONS.md in the open-source repository). */
const GUIDE = 'https://github.com/divaor/globe/blob/main/docs/ADDONS.md';

const fmtSize = (b: number) => (b > 1048576 ? `${fmtNumber(Math.round(b / 104857.6) / 10)} MB` : `${fmtNumber(Math.max(1, Math.round(b / 1024)))} KB`);

export class AddonsPanel {
  constructor(private addons: Addons, private shell: Shell) {}

  /** Settings' section: what add-ons are, and the button to manage them. */
  settings(): HTMLElement {
    const n = this.addons.stored.length;
    const open = h('button', { type: 'button', class: 'pill sm primary', 'data-addons': 'open' }, icon(Sparkles, 15), L('Manage add-ons', 'Administrar complementos'));
    open.addEventListener('click', () => this.open());
    return h('div', { class: 'addons-settings' },
      h('p', { class: 'muted small' }, L('Add-ons are content packs made by other people: quizzes, tours, stories, maps to fill, decks, filters, daily challenges and achievements. Everything they add is marked Custom.', 'Los complementos son paquetes de contenido hechos por otras personas: concursos, visitas, historias, mapas para llenar, mazos, filtros, retos diarios y logros. Todo lo que agregan está marcado como Personalizado.')),
      n ? h('p', { class: 'small' }, L('{0, plural, one {# add-on installed} other {# add-ons installed}}', '{0, plural, one {# complemento instalado} other {# complementos instalados}}', n)) : '',
      h('div', { class: 'tool-actions' }, open));
  }

  /** The add-ons panel. */
  open() {
    void this.addons.whenReady().then(() => this.shell.openPanel('addons', L('Add-ons', 'Complementos'), this.body()));
  }
  private reopen() { this.open(); }

  private body(): HTMLElement {
    const box = h('div', { class: 'addons', 'data-addons': 'panel' });
    const status = h('div', { class: 'addons-status' });
    // From a file: in the apps any file can be picked (some phones grey out .zip or .json otherwise).
    const input = h('input', { type: 'file', accept: isNative() ? undefined : '.zip,.json,application/zip,application/json', hidden: true, 'data-addons': 'file' }) as HTMLInputElement;
    input.addEventListener('change', () => { const f = input.files?.[0]; input.value = ''; if (f) void this.readAndShow(f, f.name, status); });
    const fromFile = h('button', { type: 'button', class: 'pill sm primary', 'data-addons': 'from-file' }, icon(Upload, 15), L('Install from a file', 'Instalar desde un archivo'));
    fromFile.addEventListener('click', () => input.click());
    // From a link (an https address of a .zip or .json).
    const url = h('input', { type: 'url', class: 'addons-url', placeholder: 'https://…/addon.zip', 'aria-label': L('Add-on link', 'Enlace del complemento'), 'data-addons': 'url' }) as HTMLInputElement;
    const fromLink = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'from-link' }, icon(Link2, 15), L('Install', 'Instalar'));
    const go = () => { const u = url.value.trim(); if (u) void this.fetchAndShow(u, status); };
    fromLink.addEventListener('click', go);
    url.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    // The sample pack: every kind of content, to see what add-ons can do (and as a model for authors).
    const sample = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'sample' }, icon(Sparkles, 15), L('Try the sample add-on', 'Probar el complemento de ejemplo'));
    sample.addEventListener('click', () => void (async () => {
      try {
        const res = await fetch(dataUrl('addons/sample.zip'));
        if (!res.ok) throw new Error(String(res.status));
        await this.readAndShow(await res.blob(), 'sample.zip', status, true);
      } catch { this.say(status, L('The sample could not be loaded; check your connection.', 'No se pudo cargar el ejemplo; revisa tu conexión.')); }
    })());
    // Dropped on the panel (a computer).
    box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('drop'); });
    box.addEventListener('dragleave', () => box.classList.remove('drop'));
    box.addEventListener('drop', (e) => { e.preventDefault(); box.classList.remove('drop'); const f = e.dataTransfer?.files?.[0]; if (f) void this.readAndShow(f, f.name, status); });

    add(box,
      h('p', { class: 'muted small' }, L('Add quizzes, tours, stories, maps to fill, decks, filters, daily challenges and achievements made by other people, or made by you. Everything an add-on adds is marked Custom.', 'Agrega concursos, visitas, historias, mapas para llenar, mazos, filtros, retos diarios y logros hechos por otras personas, o por ti. Todo lo que agrega un complemento está marcado como Personalizado.')),
      h('p', { class: 'small' }, h('a', { href: GUIDE, target: '_blank', rel: 'noopener', 'data-addons': 'guide' }, L('How to make an add-on (a guide for people and AI assistants)', 'Cómo hacer un complemento (una guía para personas y asistentes de IA)'))),
      h('div', { class: 'tool-actions' }, fromFile, sample), input,
      h('div', { class: 'addons-link' }, url, fromLink),
      status,
      // Music (v0.59.0): the tours' soundtrack, and the background music of quizzes, maps to fill and decks.
      h('div', { class: 'addons-music', 'data-addons': 'music' },
        toggle(musicWanted(), (v) => setMusicWanted(v), L('Music in the add-ons’ tours', 'Música en las visitas de los complementos')),
        toggle(bgWanted(), (v) => soundtrack.setWanted(v), L('Background music in the add-ons’ quizzes, maps to fill and decks', 'Música de fondo en los concursos, mapas para llenar y mazos de los complementos'))));
    const list = h('div', { class: 'addons-list' });
    const packs = this.addons.stored.slice().sort((a, b) => a.installed - b.installed);
    if (packs.length) {
      box.append(h('h3', { class: 'sec-title' }, Lc('add-ons on this device', 'Installed', 'Instalados')), list);
      for (const s of packs) list.append(this.row(s.id));
    } else box.append(h('p', { class: 'muted small addons-none' }, L('No add-ons yet.', 'Todavía no hay complementos.')));
    box.append(h('p', { class: 'muted small' }, L('Add-ons are made by other people: Mundora does not check what they say. Install only those you trust. Their pictures and sounds may load from other websites.', 'Los complementos los hacen otras personas: Mundora no revisa lo que dicen. Instala solo los que te den confianza. Sus imágenes y sonidos pueden cargarse desde otros sitios web.')));
    return box;
  }

  private say(status: HTMLElement, msg: string) { clear(status); status.append(h('p', { class: 'backup-warn' }, msg)); }

  private async readAndShow(blob: Blob, name: string, status: HTMLElement, sample = false) {
    clear(status); status.append(h('p', { class: 'muted small' }, L('Reading…', 'Leyendo…')));
    const pv = await this.addons.read(blob, name);
    this.preview(pv, status, sample);
  }
  private async fetchAndShow(url: string, status: HTMLElement) {
    clear(status); status.append(h('p', { class: 'muted small' }, L('Downloading…', 'Descargando…')));
    const pv = await this.addons.fetchUrl(url);
    this.preview(pv, status);
  }

  /** What a pack would add, its problems if any, and the button to install it. */
  preview(pv: Preview, status: HTMLElement, sample = false) {
    clear(status);
    const p = pv.pack;
    const box = h('div', { class: 'addons-preview', 'data-addons': 'preview' });
    if (!p || pv.failed) {
      box.append(h('p', { class: 'backup-warn', 'data-addons': 'error' }, pv.failed ?? L('This is not a Mundora add-on.', 'Este no es un complemento de Mundora.')));
      status.append(box);
      return;
    }
    const name = ptx(p.name) || p.id;
    add(box,
      h('div', { class: 'addons-head' }, h('span', { class: 'addons-icon' }, p.icon ?? '🧩'),
        h('div', { class: 'addons-title' }, h('strong', null, name), h('span', { class: 'muted small' }, [`v${p.version}`, p.author].filter(Boolean).join(' · ')))),
      p.description ? h('p', { class: 'small' }, ptx(p.description)) : null,
      h('p', { class: 'small' }, contentLine(p) || L('Nothing to play or see.', 'Nada para jugar o ver.')),
      h('p', { class: 'muted small' }, fmtSize(pv.size)));
    const hosts = mediaHosts(p);
    if (hosts.length) box.append(h('p', { class: 'muted small', 'data-addons': 'hosts' }, L('Loads pictures and sounds from: {0}', 'Carga imágenes y sonidos de: {0}', hosts.join(', '))));
    const issues = (title: string, list: { path: string; msg: string }[], cls: string) => {
      if (!list.length) return;
      const ul = h('ul', { class: `addons-issues ${cls}` }, ...list.slice(0, 30).map((x) => h('li', null, x.path ? h('code', null, x.path) : null, x.path ? ' ' : null, x.msg)));
      box.append(h('details', { open: cls === 'err' ? '' : null }, h('summary', null, title), ul, list.length > 30 ? h('p', { class: 'muted small' }, `… +${list.length - 30}`) : null));
    };
    issues(L('{0, plural, one {# problem stops it from installing} other {# problems stop it from installing}}', '{0, plural, one {# problema impide instalarlo} other {# problemas impiden instalarlo}}', pv.checked.errors.length), pv.checked.errors, 'err');
    issues(L('{0, plural, one {# warning} other {# warnings}}', '{0, plural, one {# aviso} other {# avisos}}', pv.checked.warnings.length), pv.checked.warnings, 'warn');
    const actions = h('div', { class: 'tool-actions' });
    if (pv.checked.ok) {
      const label = pv.replaces ? (pv.replaces.pack.version === p.version ? L('Install again', 'Instalar de nuevo') : L('Update to {0}', 'Actualizar a {0}', p.version)) : L('Install', 'Instalar');
      const yes = h('button', { type: 'button', class: 'pill sm primary', 'data-addons': 'install' }, label);
      yes.addEventListener('click', () => void (async () => {
        yes.disabled = true;
        try {
          await this.addons.install(pv);
          if (sample) { const s = this.addons.stored.find((x) => x.id === p.id); if (s) { s.source = 'sample'; } }
          this.shell.toast(L('Installed: {0}', 'Instalado: {0}', name), 2600);
          this.reopen();
        } catch (e) { yes.disabled = false; this.say(status, L('It could not be installed: {0}', 'No se pudo instalar: {0}', (e as Error).message)); }
      })());
      actions.append(yes);
    }
    const no = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'cancel' }, L('Cancel', 'Cancelar'));
    no.addEventListener('click', () => clear(status));
    actions.append(no);
    box.append(actions);
    status.append(box);
  }

  /** An installed pack: on/off, what it adds, open, share, update, remove. */
  private row(id: string): HTMLElement {
    const s = this.addons.stored.find((x) => x.id === id)!;
    const p = s.pack;
    const name = ptx(p.name) || p.id;
    const el = h('div', { class: 'addons-row', 'data-addon': id });
    const sw = toggle(s.enabled, (v) => void this.addons.setEnabled(id, v).then(() => this.reopen()), L('On', 'Activado'));
    sw.classList.add('addons-switch');
    const openBtn = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'details', disabled: s.enabled ? null : '' }, L('Open', 'Abrir'));
    openBtn.addEventListener('click', () => { const live = this.addons.live.get(id); if (live) this.details(live); });
    add(el,
      h('div', { class: 'addons-head' }, h('span', { class: 'addons-icon' }, p.icon ?? '🧩'),
        h('div', { class: 'addons-title' }, h('strong', null, name, ' ', customTag(name)), h('span', { class: 'muted small' }, [`v${p.version}`, p.author].filter(Boolean).join(' · ')))),
      h('p', { class: 'small' }, contentLine(p)),
      h('div', { class: 'tool-actions' }, sw, openBtn));
    return el;
  }

  /** A pack's page: everything it adds, each with its button; credits; share, update, remove. */
  details(live: Live) {
    const p = live.pack, s = live.stored;
    const name = ptx(p.name) || p.id;
    const box = h('div', { class: 'addons addons-details', 'data-addons': 'details', 'data-addon': p.id });
    const status = h('div', { class: 'addons-status' });
    add(box,
      h('div', { class: 'addons-head' }, h('span', { class: 'addons-icon big' }, p.icon ?? '🧩'),
        h('div', { class: 'addons-title' }, h('strong', null, name, ' ', customTag(name)), h('span', { class: 'muted small' }, [`v${p.version}`, p.author, p.license].filter(Boolean).join(' · ')))),
      p.description ? h('p', null, ptx(p.description)) : null,
      p.homepage ? h('p', { class: 'small' }, h('a', { href: p.homepage, target: '_blank', rel: 'noopener' }, p.homepage)) : null);
    const pg = packProgress(p.id);
    const section = (title: string, rows: HTMLElement[]) => { if (rows.length) box.append(h('h3', { class: 'sec-title' }, title), h('div', { class: 'mode-list' }, ...rows)); };
    const card = (kind: keyof Addons['open'], id: string, ic: string | undefined, title: string, desc: string) => {
      const c = h('button', { type: 'button', class: 'mode-card', 'data-addon-open': `${kind}:${id}` }, h('span', { class: 'mode-icon' }, ic ?? '🧩'),
        h('span', { class: 'mode-text' }, h('span', { class: 'mode-title' }, title), h('span', { class: 'mode-desc' }, desc)));
      c.addEventListener('click', () => { const f = this.addons.open[kind]; if (f) { this.shell.sheet.close(); f(live, id); } else this.shell.toast(L('Loading…', 'Cargando…'), 1500); });
      return c;
    };
    section(L('Quizzes', 'Concursos'), (p.quizzes ?? []).map((q) => card('quiz', q.id, q.icon, ptx(q.name), [ptx(q.desc), pg.quizzes[q.id] ? L('Best: {0}/{1}', 'Récord: {0}/{1}', pg.quizzes[q.id].best, pg.quizzes[q.id].n) : ''].filter(Boolean).join(' · '))));
    section(L('Daily challenges', 'Retos diarios'), (p.dailies ?? []).map((d) => card('daily', d.id, d.icon, ptx(d.name), ptx(d.desc))));
    section(L('Guided tours', 'Visitas guiadas'), (p.tours ?? []).map((t) => card('tour', t.id, t.icon, ptx(t.name), [ptx(t.desc), L('{0} stops', '{0} paradas', t.stops.length)].filter(Boolean).join(' · '))));
    section(L('Stories', 'Historias'), (p.stories ?? []).map((t) => card('story', t.id, t.icon, ptx(t.name), [ptx(t.summary), `${t.start}–${t.end}`].filter(Boolean).join(' · '))));
    section(L('Fill the map', 'Llena el mapa'), (p.fills ?? []).map((f) => card('fill', f.id, f.icon, ptx(f.name), [ptx(f.desc), L('{0} countries', '{0} países', new Set(f.targets.map((x) => x.country)).size)].filter(Boolean).join(' · '))));
    section(L('Master the world', 'Domina el mundo'), (p.decks ?? []).map((d) => card('deck', d.id, d.icon, ptx(d.name), ptx(d.desc))));
    section(L('Filters', 'Filtros'), (p.filters ?? []).map((f) => card('filter', f.id, f.icon, ptx(f.name), ptx(f.desc))));
    // Achievements: earned ones with their day, the others with how far along.
    const achs = p.achievements ?? [];
    if (achs.length) {
      const rows = achs.flatMap((a) => (a.tiers?.length ? a.tiers.map((g, k) => ({ a, tier: k + 1, goal: g })) : [{ a, tier: 0, goal: 0 }])).map(({ a, tier, goal }) => {
        const day = pg.badges[badgeKey(a, tier)];
        const m = measure(p, a.when, pg, goal || undefined);
        const hidden = a.secret && !day;
        const title = hidden ? '?' : `${ptx(a.name)}${tier ? ` ${['I', 'II', 'III', 'IV', 'V'][tier - 1]}` : ''}`;
        const when = day ? new Date(`${day}T12:00:00`).toLocaleDateString(appLocale(), { dateStyle: 'medium' }) : null;
        return h('div', { class: `badge-chip${day ? ' got' : ''}`, 'data-addon-badge': badgeKey(a, tier) },
          h('span', { class: 'badge-icon', 'aria-hidden': 'true' }, hidden ? '❔' : a.icon),
          h('span', { class: 'badge-text' }, h('span', { class: 'badge-name' }, title), h('span', { class: 'badge-how' }, day ? Lc('an achievement', 'Earned on {0}', 'Obtenido el {0}', when) : `${hidden ? L('Secret', 'Secreto') : ptx(a.how)}${m.goal > 1 ? ` · ${fmtNumber(Math.min(m.have, m.goal))}/${fmtNumber(m.goal)}` : ''}`)));
      });
      box.append(h('h3', { class: 'sec-title' }, L('Achievements', 'Logros')), h('div', { class: 'badge-list' }, ...rows));
    }
    // Credits of its pictures and sounds.
    const credits = new Map<string, string>();
    const seen = (ref: unknown) => { if (ref == null) return; const m = live.media.resolve(ref as string); if (m && (m.by || m.license)) credits.set(m.src, [m.title ? ptx(m.title) : m.src.replace(/^commons:|^media\//, ''), m.by, m.license].filter(Boolean).join(' · ')); };
    const walk = (x: unknown, key: string) => {
      if (Array.isArray(x)) { for (const v of x) walk(v, key); return; }
      if (x && typeof x === 'object') { if (['img', 'audio', 'sound', 'music'].includes(key) && 'src' in x) seen(x); else for (const [k, v] of Object.entries(x)) walk(v, k); return; }
      if (typeof x === 'string' && ['img', 'audio', 'sound', 'music'].includes(key)) seen(x);
    };
    walk(p, '');
    for (const k of Object.keys(p.media ?? {})) seen(`@${k}`);
    if (credits.size) box.append(h('details', { class: 'addons-credits' }, h('summary', null, L('Credits ({0})', 'Créditos ({0})', credits.size)), h('ul', null, ...[...credits.values()].map((c) => h('li', { class: 'small' }, c)))));
    // Share, update, remove.
    const share = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'share' }, icon(Share2, 15), L('Share', 'Compartir'));
    share.addEventListener('click', () => void this.share(live));
    const save = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'save' }, icon(Download, 15), L('Save the file', 'Guardar el archivo'));
    save.addEventListener('click', () => void (async () => {
      const f = await this.addons.exportFile(p.id);
      const u = URL.createObjectURL(f);
      const a = h('a', { href: u, download: f.name }) as HTMLAnchorElement;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
    })());
    const actions = h('div', { class: 'tool-actions' }, share, save);
    if (s.url ?? p.update) {
      const upd = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'update' }, icon(RefreshCw, 15), L('Check for updates', 'Buscar actualizaciones'));
      upd.addEventListener('click', () => void (async () => {
        upd.disabled = true;
        const pv = await this.addons.checkUpdate(p.id).catch(() => null);
        upd.disabled = false;
        if (pv) this.preview(pv, status);
        else { clear(status); status.append(h('p', { class: 'muted small' }, L('This is the latest version.', 'Esta es la versión más reciente.'))); }
      })());
      actions.append(upd);
    }
    const reset = h('button', { type: 'button', class: 'pill sm', 'data-addons': 'reset' }, L('Forget my progress', 'Olvidar mi progreso'));
    reset.addEventListener('click', () => {
      if (!confirm(L('Forget your scores and achievements in “{0}”?', '¿Olvidar tus puntuaciones y logros en «{0}»?', name))) return;
      resetProgress(p.id);
      this.details(live);
    });
    const remove = h('button', { type: 'button', class: 'pill sm danger', 'data-addons': 'remove' }, icon(Trash2, 15), L('Remove', 'Quitar'));
    remove.addEventListener('click', () => void (async () => {
      if (!confirm(L('Remove “{0}” from this device? Your achievements in it are kept.', '¿Quitar «{0}» de este dispositivo? Tus logros en él se conservan.', name))) return;
      await this.addons.remove(p.id);
      this.shell.toast(L('Removed: {0}', 'Quitado: {0}', name), 2200);
      this.reopen();
    })());
    box.append(h('h3', { class: 'sec-title' }, L('This add-on', 'Este complemento')), actions, status, h('div', { class: 'tool-actions' }, reset, remove),
      h('p', { class: 'muted small' }, [s.fileName, fmtSize(s.size), new Date(s.updated).toLocaleDateString(appLocale(), { dateStyle: 'medium' })].join(' · ')));
    this.shell.openPanel('addon', name, box);
  }

  /** Shares a pack: its link (installed from one), or its file. */
  async share(live: Live) {
    const s = live.stored, name = ptx(live.pack.name);
    const url = s.url ?? live.pack.update;
    if (url) {
      const link = `${location.origin}${location.pathname}#addon=${encodeURIComponent(url)}`;
      try { await navigator.share({ title: name, text: L('An add-on for Mundora: {0}', 'Un complemento para Mundora: {0}', name), url: link }); return; } catch { /* no share sheet, or cancelled */ }
      try { await navigator.clipboard.writeText(link); this.shell.toast(L('Link copied', 'Enlace copiado')); } catch { prompt('URL', link); }
      return;
    }
    const f = await this.addons.exportFile(live.id);
    try { await navigator.share({ files: [f], title: name }); } catch {
      const u = URL.createObjectURL(f);
      const a = h('a', { href: u, download: f.name }) as HTMLAnchorElement;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
    }
  }

  /** A link opened with #addon=<address>: the pack, shown before installing. */
  async fromLink(url: string) {
    await this.addons.whenReady();
    const status = h('div', { class: 'addons-status' });
    this.shell.openPanel('addon-link', L('Add-on', 'Complemento'), h('div', { class: 'addons' }, status));
    clear(status); status.append(h('p', { class: 'muted small' }, L('Downloading…', 'Descargando…')));
    this.preview(await this.addons.fetchUrl(url), status);
  }
}
