"""A tiny score DSL rendered with FluidSynth: notes in beats, programs per track, tempo changes, pan, bends."""
import mido, subprocess, os, re

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
TPB = 480
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

def pitch(n):
    """'C4' -> 60, 'F#3', 'Bb5', 'Ebb4'; ints pass through."""
    if isinstance(n, int): return n
    m = re.fullmatch(r'([A-G])([#b]*)(-?\d)', n)
    if not m: raise ValueError(n)
    p = NAMES[m.group(1)] + m.group(2).count('#') - m.group(2).count('b')
    return 12 * (int(m.group(3)) + 1) + p

MODES = {
    'ionian': [0, 2, 4, 5, 7, 9, 11], 'dorian': [0, 2, 3, 5, 7, 9, 10], 'phrygian': [0, 1, 3, 5, 7, 8, 10],
    'lydian': [0, 2, 4, 6, 7, 9, 11], 'mixolydian': [0, 2, 4, 5, 7, 9, 10], 'aeolian': [0, 2, 3, 5, 7, 8, 10],
    'locrian': [0, 1, 3, 5, 6, 8, 10], 'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10],
    'harmonic-minor': [0, 2, 3, 5, 7, 8, 11], 'melodic-minor': [0, 2, 3, 5, 7, 9, 11],
    'whole-tone': [0, 2, 4, 6, 8, 10], 'pentatonic': [0, 2, 4, 7, 9], 'octatonic': [0, 2, 3, 5, 6, 8, 9, 11],
    'chromatic': list(range(12)),
}

def scale(tonic, mode, n=None, start_degree=0):
    """Pitches of a scale from a tonic, n notes (default one octave + top)."""
    t = pitch(tonic); s = MODES[mode]; k = len(s)
    n = n or k + 1
    return [t + s[(start_degree + i) % k] + 12 * ((start_degree + i) // k) for i in range(n)]

def deg(tonic, mode, d):
    """Scale degree d (0-based, may be negative or > 7) of a mode on a tonic."""
    s = MODES[mode]; k = len(s)
    return pitch(tonic) + s[d % k] + 12 * (d // k)

class Piece:
    def __init__(self, tempo=100):
        self.tracks = {}      # name -> dict(program, channel, pan, events: list)
        self.tempos = [(0, tempo)]
        self.meta = []        # (beat, msg) global (e.g. RPN)
        self.free = [c for c in range(16) if c != 9]

    def track(self, name, program=0, pan=64, vol=100, channel=None, reverb=40):
        ch = channel if channel is not None else self.free.pop(0)
        self.tracks[name] = {'program': program, 'channel': ch, 'pan': pan, 'vol': vol, 'reverb': reverb, 'events': []}
        return name

    def tempo(self, beat, bpm):
        self.tempos.append((beat, bpm))

    def note(self, tr, beat, dur, p, vel=80):
        t = self.tracks[tr]
        p = pitch(p)
        t['events'].append((beat, 'on', p, vel))
        t['events'].append((beat + dur, 'off', p, 0))

    def chord(self, tr, beat, dur, ps, vel=72):
        for p in ps: self.note(tr, beat, dur, p, vel)

    def seq(self, tr, beat, spec, vel=80, art=0.95, transpose=0):
        """'C4:1 D4:.5 r:.5 E4+G4:2 C5:1:100' -> plays from beat; returns end beat. art = legato fraction."""
        for tok in spec.split():
            parts = tok.split(':')
            d = float(parts[1]) if len(parts) > 1 else 1
            v = int(parts[2]) if len(parts) > 2 else vel
            if parts[0] != 'r':
                for n in parts[0].split('+'):
                    self.note(tr, beat, d * art, pitch(n) + transpose, v)
            beat += d
        return beat

    def line(self, tr, beat, ps, durs, vel=80, art=0.95):
        """Pitches with durations (list or one number)."""
        if not isinstance(durs, (list, tuple)): durs = [durs] * len(ps)
        if not isinstance(vel, (list, tuple)): vel = [vel] * len(ps)
        for p, d, v in zip(ps, durs, vel):
            if p is not None:
                for q in (p if isinstance(p, (list, tuple)) else [p]):
                    self.note(tr, beat, d * art, q, v)
            beat += d
        return beat

    def cc(self, tr, beat, num, val):
        self.tracks[tr]['events'].append((beat, 'cc', num, val))

    def bend(self, tr, b0, b1, s0, s1, rng=12, steps=24):
        """Pitch bend from s0 to s1 semitones between beats b0 and b1 (bend range rng)."""
        for i in range(steps + 1):
            s = s0 + (s1 - s0) * i / steps
            val = int(max(-8192, min(8191, s / rng * 8192)))
            self.tracks[tr]['events'].append((b0 + (b1 - b0) * i / steps, 'bend', val, 0))

    def program_at(self, tr, beat, program):
        self.tracks[tr]['events'].append((beat, 'prog', program, 0))

    def end(self):
        return max((e[0] for t in self.tracks.values() for e in t['events']), default=0)

    def seconds(self, beat):
        """Seconds at a beat with the tempo map."""
        ts = sorted(self.tempos); s = 0.0
        for i, (b, bpm) in enumerate(ts):
            nb = ts[i + 1][0] if i + 1 < len(ts) else 1e9
            if beat <= b: break
            seg = min(beat, nb) - b
            s += seg * 60.0 / bpm
        return s

    def save_mid(self, path):
        mf = mido.MidiFile(ticks_per_beat=TPB)
        tt = mido.MidiTrack(); mf.tracks.append(tt)
        last = 0
        for b, bpm in sorted(self.tempos):
            tick = int(round(b * TPB)); tt.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm), time=tick - last)); last = tick
        for name, t in self.tracks.items():
            tr = mido.MidiTrack(); mf.tracks.append(tr); ch = t['channel']
            evs = [(0, 0, mido.Message('program_change', channel=ch, program=t['program'] if ch != 9 else 0))]
            evs += [(0, 0, mido.Message('control_change', channel=ch, control=10, value=t['pan'])),
                    (0, 0, mido.Message('control_change', channel=ch, control=7, value=t['vol'])),
                    (0, 0, mido.Message('control_change', channel=ch, control=91, value=t['reverb'])),
                    # bend range 12 semitones
                    (0, 0, mido.Message('control_change', channel=ch, control=101, value=0)),
                    (0, 0, mido.Message('control_change', channel=ch, control=100, value=0)),
                    (0, 0, mido.Message('control_change', channel=ch, control=6, value=12)),
                    (0, 0, mido.Message('control_change', channel=ch, control=38, value=0))]
            order = {'off': 0, 'prog': 1, 'cc': 2, 'bend': 3, 'on': 4}
            for (b, kind, a, v) in t['events']:
                tick = int(round(b * TPB))
                if kind == 'on': m = mido.Message('note_on', channel=ch, note=a, velocity=max(1, min(127, v)))
                elif kind == 'off': m = mido.Message('note_off', channel=ch, note=a, velocity=0)
                elif kind == 'cc': m = mido.Message('control_change', channel=ch, control=a, value=v)
                elif kind == 'prog': m = mido.Message('program_change', channel=ch, program=a)
                else: m = mido.Message('pitchwheel', channel=ch, pitch=a)
                evs.append((tick, order[kind], m))
            evs.sort(key=lambda e: (e[0], e[1]))
            last = 0
            for tick, _, m in evs:
                m.time = tick - last; last = tick; tr.append(m)
        mf.save(path)

    def render(self, out_mp3, tail=1.5, stereo=False, gain=0.9, kbps=96):
        base = out_mp3[:-4]
        self.save_mid(base + '.mid')
        wav = base + '.wav'
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', str(gain), '-R', '1', '-C', '0', '-F', wav, '-r', '44100', SF2, base + '.mid'],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        dur = self.seconds(self.end()) + tail
        af = f'atrim=0:{dur:.2f},afade=t=out:st={max(0, dur - 1.0):.2f}:d=1.0,loudnorm=I=-18:TP=-2:LRA=11'
        cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', af, '-ac', '2' if stereo else '1', '-ar', '44100',
               '-codec:a', 'libmp3lame', '-b:a', f'{kbps if not stereo else kbps + 32}k', out_mp3]
        subprocess.run(cmd, check=True)
        os.remove(wav); os.remove(base + '.mid')
        return dur

# General MIDI programs (0-based)
GM = dict(piano=0, harpsichord=6, celesta=8, glockenspiel=9, xylophone=13, organ=19, reed_organ=20, guitar=24,
          violin=40, viola=41, cello=42, contrabass=43, tremolo=44, pizzicato=45, harp=46, timpani=47, strings=48,
          strings2=49, choir=52, voice=53, trumpet=56, trombone=57, tuba=58, horn=60, brass=61, oboe=68,
          english_horn=69, bassoon=70, clarinet=71, piccolo=72, flute=73, recorder=74, pad=89)
