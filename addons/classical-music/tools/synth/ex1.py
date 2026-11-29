"""Examples part 1: modes, scales, intervals, chords, cadences."""
from synthlib import Piece, GM, pitch, scale, deg, MODES

EX = {}
def ex(fn):
    EX[fn.__name__.replace('_', '-')] = fn
    return fn

# ---------- modes ----------
MODE_TUNES = {
    # a short melody (scale degrees, 0 = tonic) that shows the mode's colour; durations in beats
    'ionian':     ([0, 2, 4, 5, 4, 2, 3, 1, 0], [1, 1, 1, 1, 1, 1, 1, 1, 2]),
    'dorian':     ([0, 2, 3, 5, 4, 3, 2, 1, 0], [1, 1, 1, 1.5, .5, 1, 1, 1, 2]),   # raised 6th (degree 5)
    'phrygian':   ([0, 1, 0, 2, 3, 2, 1, 1, 0], [1, 1, 1, 1, 1, 1, 1.5, .5, 2]),   # flat 2nd
    'lydian':     ([0, 1, 2, 3, 4, 3, 2, 1, 0], [1, 1, 1, 1.5, .5, 1, 1, 1, 2]),   # raised 4th
    'mixolydian': ([0, 2, 4, 6, 4, 5, 6, 7, 4], [1, 1, 1, 1, 1, 1, 1, 1, 2]),      # flat 7th
    'aeolian':    ([0, 2, 4, 5, 4, 3, 2, 1, 0], [1, 1, 1, 1, 1, 1, 1, 1, 2]),
    'locrian':    ([0, 1, 2, 4, 3, 2, 1, 1, 0], [1, 1, 1, 1, 1, 1, 1.5, .5, 2]),   # diminished 5th
}

def mode_piece(mode, tonic='C4'):
    p = Piece(84)
    p.track('drone', GM['strings'], vol=60); p.track('mel', GM['flute'])
    sc = scale(tonic, mode, 8)
    b = p.line('mel', 0, sc + sc[-2::-1], .5, vel=80)
    p.chord('drone', 0, b + 1, [pitch(tonic) - 24, pitch(tonic) - 17], 50)
    b += 1
    ds, durs = MODE_TUNES[mode]
    start = b
    b = p.line('mel', b, [deg(tonic, mode, d) for d in ds], durs, vel=85)
    p.chord('drone', start, b - start + 1, [pitch(tonic) - 24, pitch(tonic) - 17], 50)
    return p

for m in MODE_TUNES:
    def _f(m=m): return mode_piece(m)
    EX['mode-' + m] = _f

@ex
def modes_compared():
    p = Piece(120); p.track('mel', GM['piano']); p.track('drone', GM['strings'], vol=55)
    b = 0
    for m in ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian']:
        sc = scale('C4', m, 8)
        e = p.line('mel', b, sc, .5, vel=80)
        p.chord('drone', b, 4, [36, 43], 45)
        b = e
    return p

def scale_piece(mode, tonic='C4', prog=GM['piano'], tempo=100):
    p = Piece(tempo); p.track('s', prog)
    n = len(MODES[mode])
    up = scale(tonic, mode, n + 1)
    if mode == 'melodic-minor':
        down = scale(tonic, 'aeolian', 8)[::-1]
        b = p.line('s', 0, up, .5); p.line('s', b, down[1:], .5)
    else:
        b = p.line('s', 0, up, .5); p.line('s', b, up[-2::-1], .5)
    return p

for name, mode in [('scale-major', 'major'), ('scale-natural-minor', 'minor'), ('scale-harmonic-minor', 'harmonic-minor'),
                   ('scale-melodic-minor', 'melodic-minor'), ('scale-chromatic', 'chromatic'), ('scale-whole-tone', 'whole-tone'),
                   ('scale-pentatonic', 'pentatonic'), ('scale-octatonic', 'octatonic')]:
    def _f(mode=mode): return scale_piece(mode)
    EX[name] = _f

TUNE = [0, 1, 2, 3, 4, 4, 5, 4, 3, 2, 1, 0]          # scale degrees
TUNE_D = [1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2]

@ex
def major_vs_minor():
    p = Piece(110); p.track('mel', GM['piano']); p.track('acc', GM['strings'], vol=70)
    b = 0
    for mode in ['major', 'minor']:
        st = b
        b = p.line('mel', b, [deg('C5', mode, d) for d in TUNE], TUNE_D, vel=85)
        i, iv, v = [deg('C4', mode, x) for x in (0, 2, 4)], [deg('C4', mode, x) for x in (3, 5, 7)], [deg('C4', mode, x) for x in (4, 6, 8)]
        if mode == 'minor': v = [pitch('G3'), pitch('B3'), pitch('D4')]
        for k, ch in enumerate([i, i, iv, v, i]):
            p.chord('acc', st + [0, 4, 6, 8, 11][k], [4, 2, 2, 3, 3][k], [c - 12 for c in ch], 55)
        b += 2
    return p

@ex
def gregorian_modes():
    p = Piece(90); p.track('v', GM['choir'], reverb=110)
    dor = [0, 2, 3, 4, 3, 2, 1, 2, 0, -1, 0]
    phr = [0, 1, 3, 2, 1, 0, 1, 2, 1, 0]
    b = p.line('v', 0, [deg('D4', 'dorian', d) for d in dor], [1, 1, 1, 1.5, .5, 1, 1, 1, 1, 1, 2], vel=75)
    b += 1.5
    p.line('v', b, [deg('E4', 'phrygian', d) for d in phr], [1, 1, 1, 1, 1, 1, 1.5, .5, 1, 2], vel=75)
    return p

# ---------- intervals ----------
for name, semis in [('minor-2nd', 1), ('major-2nd', 2), ('minor-3rd', 3), ('major-3rd', 4), ('perfect-4th', 5), ('tritone', 6),
                    ('perfect-5th', 7), ('minor-6th', 8), ('major-6th', 9), ('minor-7th', 10), ('major-7th', 11), ('octave', 12)]:
    def _f(s=semis):
        p = Piece(72); p.track('p', GM['piano'])
        p.note('p', 0, 1, 60, 85); p.note('p', 1, 1, 60 + s, 85); p.chord('p', 2.5, 2.5, [60, 60 + s], 80)
        return p
    EX['interval-' + name] = _f

# ---------- chords ----------
def block(ps, prog=GM['piano'], tempo=60, arp=True):
    p = Piece(tempo); p.track('p', prog)
    b = 0
    if arp:
        b = p.line('p', 0, ps, .5, vel=78)
    p.chord('p', b + .25, 3, ps, 82)
    return p

for name, ps in [('major', ['C4', 'E4', 'G4']), ('minor', ['C4', 'Eb4', 'G4']), ('diminished', ['C4', 'Eb4', 'Gb4']),
                 ('augmented', ['C4', 'E4', 'G#4']), ('dominant-7th', ['G3', 'B3', 'D4', 'F4']),
                 ('diminished-7th', ['B3', 'D4', 'F4', 'Ab4']), ('half-diminished-7th', ['B3', 'D4', 'F4', 'A4']),
                 ('major-7th', ['C4', 'E4', 'G4', 'B4']), ('cluster', ['C4', 'Db4', 'D4', 'Eb4', 'E4', 'F4', 'F#4', 'G4']),
                 ('quartal', ['D3', 'G3', 'C4', 'F4', 'Bb4'])]:
    def _f(ps=ps, name=name): return block(ps, arp=name not in ('cluster',))
    EX['chord-' + name] = _f

def prog_piece(chords, durs, tempo=72, prog=GM['strings'], vel=78, bass_prog=None):
    p = Piece(tempo); p.track('u', prog)
    b = 0
    for ch, d in zip(chords, durs):
        p.chord('u', b, d * 0.98, ch, vel); b += d
    return p

@ex
def chord_neapolitan():   # C minor: i – N6 – V7 – i
    return prog_piece([['C3', 'G3', 'C4', 'Eb4'], ['F3', 'F3', 'Ab3', 'Db4'], ['G2', 'F3', 'B3', 'D4'], ['C3', 'Eb3', 'G3', 'C4']], [2, 2, 2, 3])

@ex
def chord_augmented_6th():  # It+6, Fr+6, Ger+6 each resolving to V in C minor
    ch = []
    for aug in [['Ab2', 'C4', 'C4', 'F#4'], ['Ab2', 'C4', 'D4', 'F#4'], ['Ab2', 'C4', 'Eb4', 'F#4']]:
        ch += [['C3', 'Eb3', 'G3', 'C4'], aug, ['G2', 'B3', 'D4', 'G4']]
    return prog_piece(ch, [1.5, 2, 2.5] * 3, tempo=80)

@ex
def chord_tristan():
    p = Piece(54); p.track('vc', GM['cello']); p.track('ob', GM['oboe']); p.track('w', GM['strings'], vol=85)
    p.seq('vc', 0, 'r:2 A3:1 F4:3 E4:1.5 r:.5', vel=70)
    p.chord('w', 3, 3, ['F3', 'B3', 'D#4'], 65)          # Tristan chord with G# in the oboe
    p.seq('ob', 3, 'G#4:2.5 A4:.5 A#4:1 B4:2', vel=78)
    p.chord('w', 6, 3, ['E3', 'G#3', 'D4'], 62)          # dominant seventh of A minor
    return p

@ex
def chord_petrushka():
    p = Piece(116); p.track('cl1', GM['clarinet'], pan=40); p.track('cl2', GM['clarinet'], pan=88)
    c = [['C5', 'E5', 'G5'], ['E5', 'G5', 'C6'], ['C5', 'E5', 'G5'], ['G4', 'C5', 'E5']]
    fs = [['F#5', 'A#5', 'C#6'], ['A#5', 'C#6', 'F#6'], ['F#5', 'A#5', 'C#6'], ['C#5', 'F#5', 'A#5']]
    b = 0
    for _ in range(2):
        for x, y in zip(c, fs):
            p.chord('cl1', b, .45, x, 85); p.chord('cl2', b, .45, y, 85); b += .5
    p.chord('cl1', b, 2, c[0], 85); p.chord('cl2', b, 2, fs[0], 85)
    return p

# ---------- cadences ----------
PH = [['C3', 'G3', 'C4', 'E4'], ['A2', 'A3', 'C4', 'E4'], ['F2', 'A3', 'C4', 'F4']]     # I – vi – IV
def cad(end, tempo=76):
    chs = PH + end
    return prog_piece(chs, [1.5] * (len(chs) - 1) + [3], tempo=tempo, prog=GM['strings'])

@ex
def cadence_perfect(): return cad([['G2', 'G3', 'B3', 'D4'], ['C3', 'G3', 'C4', 'E4']])
@ex
def cadence_plagal(): return cad([['G2', 'G3', 'B3', 'D4'], ['C3', 'G3', 'C4', 'E4'], ['F2', 'A3', 'C4', 'F4'], ['C3', 'G3', 'C4', 'E4']])
@ex
def cadence_imperfect(): return cad([['D3', 'A3', 'C4', 'F#4'], ['G2', 'G3', 'B3', 'D4']])
@ex
def cadence_interrupted(): return cad([['G2', 'G3', 'B3', 'D4'], ['A2', 'A3', 'C4', 'E4']])
@ex
def cadence_picardy():
    return prog_piece([['C3', 'G3', 'C4', 'Eb4'], ['F2', 'Ab3', 'C4', 'F4'], ['G2', 'G3', 'B3', 'D4'], ['C3', 'G3', 'C4', 'E4']], [1.5, 1.5, 1.5, 3.5])
@ex
def cadence_phrygian():   # iv6 – V in A minor
    return prog_piece([['A2', 'E3', 'A3', 'C4'], ['D3', 'F3', 'A3', 'D4'], ['F3', 'A3', 'D4'], ['E3', 'G#3', 'B3', 'E4']], [1.5, 1.5, 1.5, 3.5])
EX['tierce-de-picardie'] = EX['cadence-picardy']
