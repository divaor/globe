"""Examples part 2: harmony and tonality, melody and ornaments, rhythm/tempo/dynamics/articulation, texture."""
from synthlib import Piece, GM, pitch, scale, deg
EX = {}
def ex(fn):
    EX[fn.__name__.replace('_', '-')] = fn
    return fn

def chords(p, tr, b, chs, durs, vel=72):
    if not isinstance(durs, list): durs = [durs] * len(chs)
    for c, d in zip(chs, durs):
        p.chord(tr, b, d * .97, c, vel); b += d
    return b

# ---------- harmony and tonality ----------
@ex
def modulation_dominant():   # C: I IV V I | pivot (C=IV of G) | G: ii V7 I, tune in G
    p = Piece(84); p.track('s', GM['strings']); p.track('m', GM['oboe'])
    chs = [['C3','G3','C4','E4'],['F3','A3','C4','F4'],['G2','B3','D4','G4'],['C3','G3','C4','E4'],
           ['A2','A3','C4','E4'],['D3','A3','C4','F#4'],['D3','A3','C4','F#4'],['G2','B3','D4','G4']]
    chords(p, 's', 0, chs, [2, 2, 2, 2, 2, 2, 2, 4])
    p.seq('m', 0, 'E5:1 G5:1 F5:1 A5:1 D5:1 B4:1 C5:2 E5:1 C5:1 D5:1 A4:1 F#5:1 E5:.5 D5:.5 D5:4')
    return p

@ex
def modulation_relative():   # C major -> A minor via E major (V of vi)
    p = Piece(84); p.track('s', GM['strings']); p.track('m', GM['clarinet'])
    chs = [['C3','G3','C4','E4'],['G2','G3','B3','D4'],['C3','G3','C4','E4'],['F3','A3','C4','F4'],
           ['D3','F3','A3','D4'],['E3','G#3','B3','E4'],['E3','G#3','B3','D4'],['A2','A3','C4','E4']]
    chords(p, 's', 0, chs, [2, 2, 2, 2, 2, 2, 2, 4])
    p.seq('m', 0, 'G5:2 F5:1 D5:1 E5:2 F5:1 A5:1 F5:1 D5:1 B4:2 G#4:1 B4:1 E5:1 D5:1 C5:4')
    return p

@ex
def modulation_abrupt():
    p = Piece(96); p.track('s', GM['brass']); p.track('m', GM['trumpet'])
    tune = 'C5:1 E5:1 G5:1.5 F5:.5 E5:1 D5:1 C5:2'
    b = p.seq('m', 0, tune)
    chords(p, 's', 0, [['C3','G3','E4'],['G2','D4','B3'],['C3','G3','E4']], [3, 3, 2])
    p.seq('m', b, tune, transpose=1)
    chords(p, 's', b, [['C#3','G#3','F4'],['G#2','D#4','C4'],['C#3','G#3','F4']], [3, 3, 2])
    return p

@ex
def modulation_enharmonic():   # C major -> dim7 (B D F Ab) reinterpreted (Cb=B..) -> Eb? use G# B D F -> A minor... go C -> Db via dim7
    p = Piece(72); p.track('s', GM['strings'])
    chs = [['C3','G3','C4','E4'],['F3','A3','C4','F4'],['F3','G#3','B3','D4'],   # dim7 heard as vii°7 of A minor...
           ['E3','G#3','B3','E4'],                                           # ...but goes to E (V of A)
           ['A2','A3','C4','E4'],['C3','A3','Eb4','F#4'],                    # same dim7 spelt C Eb F# A
           ['D3','A3','D4','F#4'],['G2','B3','D4','G4']]
    chords(p, 's', 0, chs, [2, 2, 2, 2, 2, 2, 2, 4])
    return p

@ex
def sequence():    # descending-fifths sequence with a melodic pattern
    p = Piece(96); p.track('k', GM['harpsichord']); p.track('b', GM['cello'])
    roots = ['C3', 'F3', 'B2', 'E3', 'A2', 'D3', 'G2', 'C3']
    pat = [0, 2, 4, 2]
    b = 0
    for r in roots:
        mode = 'major'
        base = pitch(r) + 12
        p.line('k', b, [base + 12 + x * 2 - (x == 2) * 1 for x in pat], .5)
        p.note('b', b, 2, pitch(r), 75); b += 2
    return p

@ex
def circle_of_fifths():
    p = Piece(88); p.track('s', GM['piano'])
    chs = [['C3','E4','G4','C5'],['F3','F4','A4','C5'],['B2','D4','F4','B4'],['E3','E4','G4','B4'],['A2','C4','E4','A4'],
           ['D3','D4','F4','A4'],['G2','D4','F4','B4'],['C3','C4','E4','G4','C5']]
    chords(p, 's', 0, chs, [1.5] * 7 + [3])
    return p

@ex
def pedal_point():
    p = Piece(80); p.track('b', GM['organ'], vol=90); p.track('u', GM['strings'])
    p.note('b', 0, 16, 'C2', 70); p.note('b', 0, 16, 'C3', 60)
    chords(p, 'u', 0, [['E4','G4','C5'],['F4','A4','C5'],['D4','F4','B4'],['E4','G4','C5'],['F4','Ab4','D5'],['D4','G4','B4'],['E4','G4','C5']],
           [2, 2, 2, 2, 2, 2, 4])
    return p

@ex
def drone():
    p = Piece(76); p.track('d', GM['reed_organ'], vol=80); p.track('m', GM['recorder'])
    p.chord('d', 0, 18, ['D3', 'A3'], 60)
    p.seq('m', 0, 'D5:1 E5:1 F5:1 G5:1 A5:2 G5:1 F5:1 E5:1 D5:1 E5:1 C5:1 D5:4 r:1')
    return p

@ex
def suspension():
    p = Piece(66); p.track('s', GM['strings'])
    p.track('t', GM['violin'])
    chords(p, 's', 0, [['C3','G3','E4'],['G2','D4','B3'],['G2','D4','B3'],['C3','G3','E4']], [2, 2, 2, 3])
    p.seq('t', 0, 'G5:2 G5:2 F#5:2 G5:3', vel=80)        # held G over D-major... (6-5 style)
    p.seq('t', 9, 'C6:2 C6:1 B5:1 C6:3', vel=80)          # 4–3 over G
    chords(p, 's', 9, [['F3','A3','F4'],['G2','D4','G4'],['C3','G3','E4']], [2, 2, 3])
    return p

@ex
def appoggiatura():
    p = Piece(66); p.track('s', GM['strings'], vol=80); p.track('m', GM['oboe'])
    chords(p, 's', 0, [['C3','G3','E4'],['G2','B3','D4'],['F2','A3','C4'],['C3','G3','E4']], [2, 2, 2, 3])
    p.seq('m', 0, 'D5:1.2 C5:.8 E5:1.2 D5:.8 B4:1.2 A4:.8 D5:1.5 C5:1.5')
    return p

@ex
def chromaticism():
    p = Piece(70); p.track('s', GM['strings'])
    # inner voice descends chromatically under a held top
    for i, inner in enumerate(['C4', 'B3', 'Bb3', 'A3', 'Ab3', 'G3']):
        p.chord('s', i * 1.5, 1.45, ['C3', inner, 'E4' if i < 3 else 'F4' if i < 5 else 'E4'], 70)
    p.chord('s', 9, 3, ['C3', 'G3', 'C4', 'E4'], 70)
    return p

@ex
def tonicization():
    p = Piece(80); p.track('s', GM['piano'])
    chords(p, 's', 0, [['C3','E4','G4'],['D3','F#4','A4','C5'],['G2','D4','G4','B4'],['A2','C#4','E4','G4'],['D3','D4','F4','A4'],['G2','D4','F4','B4'],['C3','C4','E4','G4']],
           [2, 2, 2, 2, 2, 2, 3])
    return p

@ex
def dissonance_resolution():
    p = Piece(60); p.track('s', GM['strings'])
    chords(p, 's', 0, [['B3','C4','F4','G4'],['C4','E4','G4'],['G3','B3','D4','F4'],['C4','E4','G4','C5']], [2, 2, 2, 3])
    return p

GROUND = ['G2:2', 'F#2:2', 'E2:2', 'D2:2', 'C2:2', 'D2:2', 'G1:2', 'r:0']
@ex
def ground_bass():
    p = Piece(84); p.track('b', GM['cello']); p.track('v', GM['violin'])
    gb = 'G2:2 F#2:2 E2:2 D2:2 C2:2 D2:2 G2:4'
    b = 0
    for k in range(3): b = p.seq('b', b, gb, vel=78)
    p.seq('v', 0, 'B4:2 A4:2 G4:2 F#4:2 E4:2 F#4:2 G4:4')
    p.seq('v', 16, 'D5:1 B4:1 C5:1 A4:1 B4:1 G4:1 A4:1 F#4:1 G4:1 E4:1 A4:1 F#4:1 G4:4')
    p.seq('v', 32, 'G5:.5 F#5:.5 G5:.5 D5:.5 E5:.5 D5:.5 E5:.5 B4:.5 C5:.5 B4:.5 C5:.5 G4:.5 A4:.5 G4:.5 A4:.5 F#4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 B4:.5 C5:.5 A4:.5 F#4:.5 G4:4')
    return p

@ex
def ostinato():
    p = Piece(132); p.track('o', GM['pizzicato']); p.track('m', GM['horn'])
    b = 0
    for _ in range(8): b = p.seq('o', b, 'D3:.5 F3:.5 A3:.5 F3:.5 E3:.5 G3:.5 A3:.5 G3:.5', vel=80)
    p.seq('m', 8, 'D4:4 A4:4 G4:2 F4:2 E4:4 D4:8')
    return p

@ex
def basso_continuo():
    p = Piece(76); p.track('vc', GM['cello']); p.track('hc', GM['harpsichord']); p.track('vn', GM['violin'])
    bass = ['G2', 'D3', 'E3', 'B2', 'C3', 'G2', 'C3', 'D3', 'G2']
    durs = [1, 1, 1, 1, 1, 1, 1, 1, 2]
    p.line('vc', 0, [pitch(x) for x in bass], durs)
    rh = [['B3','D4','G4'],['A3','D4','F#4'],['G3','B3','E4'],['F#3','B3','D4'],['G3','C4','E4'],['G3','B3','D4'],['G3','C4','E4'],['F#3','A3','D4'],['G3','B3','D4']]
    b = 0
    for c, d in zip(rh, durs):
        p.chord('hc', b, d * .9, c, 65); b += d
    p.seq('vn', 0, 'D5:.5 G5:.5 F#5:.5 A5:.5 G5:.5 B5:.5 F#5:.5 D5:.5 E5:.5 G5:.5 D5:.5 B4:.5 C5:.5 E5:.5 A4:.5 F#5:.5 G5:2')
    return p

@ex
def alberti_bass():
    p = Piece(132); p.track('p', GM['piano'])
    pats = [('C3','G3','E3'), ('C3','G3','E3'), ('B2','G3','D3'), ('C3','G3','E3'), ('C3','A3','F3'), ('C3','G3','E3'), ('B2','G3','D3'), ('C3','G3','E3')]
    b = 0
    for lo, hi, mid in pats:
        for _ in range(2): b = p.line('p', b, [pitch(lo), pitch(hi), pitch(mid), pitch(hi)], .5, vel=58)
    p.seq('p', 0, 'C5:2 E5:1 G5:1 B4:1.5 C5:.25 D5:.25 C5:2 A5:2 G5:1 C6:1 G5:1 F5:.5 E5:.5 D5:1 C5:3', vel=82)
    return p

@ex
def walking_bass():
    p = Piece(100); p.track('b', GM['contrabass']); p.track('k', GM['harpsichord'], vol=80)
    p.seq('b', 0, 'C3:1 D3:1 E3:1 F3:1 G3:1 A3:1 B3:1 C4:1 A3:1 F3:1 D3:1 G2:1 C3:4', art=.9)
    chords(p, 'k', 0, [['E4','G4','C5'],['G4','B4','D5'],['F4','A4','C5'],['D4','F4','B4'],['E4','G4','C5']], [4, 2, 2, 2, 4], vel=55)
    return p

@ex
def polytonality():
    p = Piece(92); p.track('a', GM['flute'], pan=30); p.track('b', GM['clarinet'], pan=98); p.track('c', GM['strings'], vol=70)
    p.seq('a', 0, 'C5:1 D5:1 E5:1 G5:1 E5:2 C5:2 D5:1 E5:1 D5:1 C5:1 G4:4')       # C major
    p.seq('b', 0, 'F#4:1 G#4:1 A#4:1 C#5:1 A#4:2 F#4:2 G#4:1 A#4:1 G#4:1 F#4:1 C#4:4', vel=70)  # F-sharp major
    p.chord('c', 0, 16, ['C3', 'G3'], 50); p.chord('c', 0, 16, ['F#3', 'C#4'], 45)
    return p

@ex
def atonality():
    p = Piece(60); p.track('v', GM['viola']); p.track('pf', GM['piano'])
    p.seq('v', 0, 'E4:1.5 F5:.5 C#5:1 r:.5 G4:.5 D5:2 Bb3:1 A4:.75 Eb5:.25 B4:2', vel=72)
    p.chord('pf', .5, 1.5, ['C3', 'F#3', 'B3'], 60); p.chord('pf', 3, 1, ['Ab2', 'G3', 'Db4'], 55); p.chord('pf', 6, 2, ['D2', 'Eb3', 'A3'], 60)
    return p

ROW = ['E4', 'F4', 'G4', 'C#4', 'F#4', 'D#4', 'G#4', 'D4', 'B3', 'C4', 'A4', 'A#4']   # an all-different row
@ex
def twelve_tone_row():
    p = Piece(96); p.track('k', GM['piano']); p.track('c', GM['celesta'])
    r = [pitch(x) for x in ROW]
    inv = [r[0] - (x - r[0]) for x in r]
    inv = [x + 12 * ((60 - x) // 12 + (1 if x < 55 else 0)) for x in inv]
    b = p.line('k', 0, r, .5, vel=78); b += 1                  # prime
    b = p.line('k', b, inv, .5, vel=78); b += 1                # inversion
    b = p.line('k', b, r[::-1], .5, vel=78); b += 1            # retrograde
    p.line('k', b, inv[::-1], .5, vel=78)                      # retrograde inversion
    return p

@ex
def whole_tone_harmony():
    p = Piece(66); p.track('h', GM['harp']); p.track('f', GM['flute'])
    for i, root in enumerate(['C3', 'D3', 'E3', 'F#3']):
        r = pitch(root); p.line('h', i * 2, [r, r + 4, r + 8, r + 12, r + 16], .25, vel=60)
    p.seq('f', 0, 'G#5:1 F#5:1 E5:1.5 D5:.5 C5:1 D5:1 E5:2')
    return p

@ex
def parallel_chords():
    p = Piece(60); p.track('p', GM['piano'])
    tops = ['E5', 'D5', 'C5', 'D5', 'E5', 'G5', 'E5']
    b = 0
    for t in tops:
        x = pitch(t); p.chord('p', b, 1.4, [x - 16, x - 12, x - 9, x - 5, x], 66); b += 1.5
    return p

@ex
def pentatonic_melody():
    p = Piece(84); p.track('f', GM['flute']); p.track('h', GM['harp'], vol=80)
    p.seq('f', 0, 'G4:1 A4:1 C5:1.5 D5:.5 E5:2 D5:1 C5:1 A4:1 G4:1 A4:1 C5:1 D5:4')
    for k in range(4): p.line('h', k * 4, [pitch('C3'), pitch('G3'), pitch('D4'), pitch('E4')], 1, vel=55)
    return p

# ---------- melody and ornaments ----------
@ex
def arpeggio():
    p = Piece(108); p.track('p', GM['piano'])
    b = 0
    for root, q in [('C3', [0, 4, 7]), ('A2', [0, 3, 7]), ('F2', [0, 4, 7]), ('G2', [0, 4, 7])]:
        r = pitch(root); ps = [r + x for x in q] + [r + 12 + x for x in q] + [r + 24]
        b = p.line('p', b, ps + ps[-2:0:-1], .25, vel=72, art=1.3)
    p.chord('p', b, 3, ['C3', 'C4', 'E4', 'G4', 'C5'], 78)
    return p

@ex
def broken_chord():
    p = Piece(100); p.track('p', GM['piano'])
    b = 0
    for c in [['C4','E4','G4'], ['F4','A4','C5'], ['G3','B3','D4','F4'], ['C4','E4','G4']]:
        b = p.line('p', b, [pitch(x) for x in c], .5, vel=72, art=1.6) + .5
    return p

@ex
def scale_run():
    p = Piece(84); p.track('v', GM['violin']); p.track('s', GM['strings'], vol=70)
    p.chord('s', 0, 2, ['G3', 'D4', 'B4'], 60)
    b = p.line('v', 0, scale('G4', 'major', 16), .125, vel=82)
    p.note('v', b, 2, 'B6', 82); p.chord('s', b, 2, ['G3', 'D4', 'G4'], 60)
    b2 = p.line('v', b + 2, scale('G4', 'major', 15)[::-1], .125, vel=78)
    p.note('v', b2, 2, 'G4', 80); p.chord('s', b2, 2, ['G2', 'D3', 'B3'], 60)
    return p

def orn_piece(fig, tempo=60):
    p = Piece(tempo); p.track('k', GM['harpsichord'])
    p.chord('k', 0, 4, ['C3', 'G3'], 60)
    b = p.seq('k', 0, 'E5:1 D5:1')
    b = p.seq('k', b, fig)
    p.chord('k', 4, 4, ['G2', 'D3'], 60); p.chord('k', b, 2, ['C3', 'E3'], 60)
    return p

@ex
def trill(): return orn_piece(' '.join(['E5:.0625 D5:.0625'] * 16) + ' C5:2')
@ex
def mordent(): return orn_piece('D5:.125 C#5:.125 D5:1.75 C5:2')
@ex
def turn(): return orn_piece('E5:.25 D5:.25 C#5:.25 D5:1.25 C5:2')
@ex
def acciaccatura(): return orn_piece('C#5:.06 D5:1.94 C5:2')
@ex
def appoggiatura_melodic(): return orn_piece('E5:1 D5:1 C5:2')

@ex
def glissando():
    p = Piece(90); p.track('h', GM['harp'])
    up = scale('C3', 'major', 22); b = p.line('h', 0, up, .08, vel=70, art=4)
    p.line('h', b + .5, up[::-1], .08, vel=70, art=4)
    return p

@ex
def portamento():
    p = Piece(60); p.track('v', GM['violin'])
    p.note('v', 0, 2, 'E4', 82); p.note('v', 2, 3, 'E4', 82); p.bend('v', 2, 2.6, 0, 9); p.bend('v', 5, 5.01, 9, 0, steps=1)
    p.note('v', 5.2, 2, 'A4', 82); p.note('v', 7.2, 2.5, 'A4', 82); p.bend('v', 7.2, 7.8, 0, -5); p.bend('v', 9.7, 9.71, -5, 0, steps=1)
    return p

@ex
def melodic_sequence():
    p = Piece(100); p.track('o', GM['oboe']); p.track('s', GM['strings'], vol=70)
    fig = [0, 1, 2, 0]
    b = 0
    for start in [4, 3, 2, 1, 0]:
        b = p.line('o', b, [deg('C5', 'major', start + x) for x in fig], .5)
    p.note('o', b, 2, 'C5', 80)
    chords(p, 's', 0, [['C3','G3','E4'],['F3','A3','D4'],['E3','G3','C4'],['D3','F3','B3'],['C3','G3','E4']], [2, 2, 2, 2, 4], vel=55)
    return p

@ex
def motif_development():
    p = Piece(108); p.track('s', GM['strings']); p.track('b', GM['cello'])
    b = p.seq('s', 0, 'r:.5 G4:.5 G4:.5 G4:.5 Eb4:2 r:.5 F4:.5 F4:.5 F4:.5 D4:2', vel=90)    # a short-short-short-long motif
    b = p.seq('s', b, 'r:.5 G4:.5 G4:.5 G4:.5 Eb4:.5 Ab4:.5 Ab4:.5 Ab4:.5 G4:.5 Eb5:.5 Eb5:.5 Eb5:.5 C5:2')  # sequence upward
    b = p.seq('s', b, 'r:.5 G5:.5 G5:.5 G5:.5 r:.5 F5:.5 F5:.5 F5:.5 r:.5 Eb5:.5 Eb5:.5 Eb5:.5 D5:3')       # fragmentation
    p.seq('b', 4, 'C3:4 Ab2:2 C3:2 G2:4', vel=70)
    return p

MOT = ['C5:.5', 'D5:.5', 'E5:.5', 'G5:1', 'E5:.5', 'C5:1']
def motif_piece(variant_tokens, tempo=96):
    p = Piece(tempo); p.track('k', GM['piano'])
    b = p.seq('k', 0, ' '.join(MOT)) + 1
    p.seq('k', b, variant_tokens)
    return p

@ex
def inversion(): return motif_piece('C5:.5 Bb4:.5 A4:.5 F4:1 A4:.5 C5:1')
@ex
def retrograde(): return motif_piece('C5:1 E5:.5 G5:1 E5:.5 D5:.5 C5:.5')
@ex
def augmentation(): return motif_piece('C5:1 D5:1 E5:1 G5:2 E5:1 C5:2')
@ex
def diminution(): return motif_piece('C5:.25 D5:.25 E5:.25 G5:.5 E5:.25 C5:.5 C5:.25 D5:.25 E5:.25 G5:.5 E5:.25 C5:.5')

@ex
def call_and_response():
    p = Piece(104); p.track('t', GM['trumpet'], pan=30); p.track('c', GM['choir'], pan=98)
    b = 0
    for call, resp in [('G4:1 B4:1 D5:2', 'D4+B4:1 C4+A4:1 B3+G4:2'), ('A4:1 C5:1 E5:2', 'E4+C5:1 D4+B4:1 C4+A4:2'),
                       ('B4:1 D5:1 F#5:2', 'F#4+D5:1 E4+C5:1 D4+B4:2'), ('G4:1 B4:1 D5:1 G5:1', 'B3+G4:4')]:
        b = p.seq('t', b, call); b = p.seq('c', b, resp, vel=75)
    return p

@ex
def melisma():
    p = Piece(84); p.track('v', GM['choir'], reverb=100)
    p.seq('v', 0, 'D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 G4:.5 F4:.5 G4:.5 A4:.5 Bb4:.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:2', vel=78, art=1.0)
    return p

@ex
def syllabic():
    p = Piece(96); p.track('v', GM['choir'], reverb=100)
    p.seq('v', 0, 'D4:1 F4:1 G4:1 A4:1 A4:1 G4:1 F4:1 E4:1 D4:2', vel=78, art=.85)
    return p

# ---------- rhythm, tempo, dynamics, articulation ----------
@ex
def syncopation():
    p = Piece(100); p.track('m', GM['clarinet']); p.track('b', GM['pizzicato'])
    p.seq('m', 0, 'C5:.5 E5:1 G5:1 E5:1 C5:.5 D5:.5 F5:1 A5:1 F5:1 D5:.5 C5:4')
    for k in range(12): p.note('b', k, .3, 'C3' if k % 2 == 0 else 'G3', 75)
    return p

@ex
def hemiola():   # two bars of 3/4 felt as one bar of 3/2
    p = Piece(132); p.track('h', GM['harpsichord']); p.track('b', GM['cello'])
    b = p.seq('h', 0, 'G4:1 B4:1 D5:1 C5:1 B4:1 A4:1 B4:1 G4:1 A4:1')    # 3/4 bars
    b = p.seq('h', b, 'B4:2 C5:2 A4:2 G4:6')                               # hemiola: 2+2+2 across two bars, then cadence
    p.seq('b', 0, 'G2:3 E3:3 D3:3 G2:2 E3:2 D3:2 G2:6')
    return p

@ex
def dotted_rhythm():
    p = Piece(66); p.track('s', GM['strings'])
    p.seq('s', 0, 'D4+A4:.75 D4+A4:.25 F4+D5:1.5 E4+C#5:.25 D4+D5:.25 A3+E5:.75 A3+E5:.25 G4+E5:1.5 F4+D5:.25 E4+C#5:.25 D4+D5:2', vel=85)
    return p

@ex
def triplets():
    p = Piece(84); p.track('p', GM['piano'])
    b = p.seq('p', 0, 'C5:.5 D5:.5 E5:.5 F5:.5 G5:2')
    p.seq('p', b, ' '.join(f'{n}:{1/3:.4f}' for n in ['C5', 'D5', 'E5', 'F5', 'G5', 'A5']) + ' G5:2')
    return p

@ex
def polyrhythm():
    p = Piece(60); p.track('a', GM['xylophone'], pan=30); p.track('b', GM['harpsichord'], pan=98)
    for k in range(4 * 3): p.note('a', k / 3 * 2 / 2 * 1, .2, 'G5' if k % 3 == 0 else 'E5', 80)
    for k in range(4 * 2): p.note('b', k * .5, .3, 'C4' if k % 2 == 0 else 'G3', 85)
    return p

PHRASE = 'E5:1 D5:.5 C5:.5 D5:1 E5:1 G5:1.5 F5:.5 E5:1 D5:1 C5:2'
@ex
def rubato():
    p = Piece(80); p.track('p', GM['piano'])
    b = p.seq('p', 0, PHRASE) + 1
    st = b; b = p.seq('p', b, PHRASE)
    for off, bpm in [(0, 72), (1, 96), (2, 88), (3, 64), (4, 58), (5, 92), (7, 84), (8, 70), (9, 56)]:
        p.tempo(st + off, bpm)
    for k, c in enumerate([['C3','G3'], ['G2','F3'], ['C3','E3'], ['F2','C3'], ['G2','D3'], ['C3','E3']]):
        p.chord('p', [0, 2, 4, 6, 8, 9][k], 1.8, c, 55); p.chord('p', st + [0, 2, 4, 6, 8, 9][k], 1.8, c, 55)
    return p

@ex
def accelerando():
    p = Piece(70); p.track('s', GM['strings'])
    b = 0
    for k in range(8): b = p.seq('s', b, 'C4+E4:.5 G4:.5 E4:.5 G4:.5')
    for k in range(9): p.tempo(k * 2, 70 + k * 14)
    return p

@ex
def ritardando():
    p = Piece(150); p.track('s', GM['strings'])
    b = 0
    for k in range(8): b = p.seq('s', b, 'C4+E4:.5 G4:.5 E4:.5 G4:.5')
    p.chord('s', b, 3, ['C3', 'C4', 'E4', 'G4'], 70)
    for k in range(10): p.tempo(k * 2, 150 - k * 11)
    return p

@ex
def fermata():
    p = Piece(110); p.track('s', GM['strings'])
    b = p.seq('s', 0, 'C4+E4+G4:1 C4+F4+A4:1 B3+D4+G4:1 C4+E4+G4:1 A3+C4+F4:1 G3+B3+D4+F4:5 C4+E4+G4:1 C4+E4+G4:2')
    return p

def dyn_piece(vels, prog=GM['strings'], tempo=96, tones=None):
    p = Piece(tempo); p.track('s', prog)
    ps = tones or (['C4+E4+G4', 'D4+F4+A4', 'E4+G4+B4', 'F4+A4+C5'] * 4)
    b = 0
    for t, v in zip(ps, vels): b = p.seq('s', b, f'{t}:1', vel=int(v))
    return p

@ex
def crescendo(): return dyn_piece([25 + i * 6 for i in range(16)])
@ex
def diminuendo(): return dyn_piece([118 - i * 6 for i in range(16)])
@ex
def sforzando():
    v = [55] * 16; v[5] = 125; v[11] = 125
    return dyn_piece(v)
@ex
def fortepiano():
    p = Piece(80); p.track('s', GM['strings'])
    p.chord('s', 0, .3, ['C4', 'E4', 'G4', 'C5'], 120); p.chord('s', .3, 3.7, ['C4', 'E4', 'G4', 'C5'], 35)
    p.chord('s', 4, .3, ['B3', 'D4', 'G4', 'F5'], 120); p.chord('s', 4.3, 3.7, ['B3', 'D4', 'G4', 'F5'], 35)
    return p
@ex
def terraced_dynamics():
    p = Piece(100); p.track('k', GM['harpsichord']); p.track('s', GM['strings'])
    phrase = 'G4:.5 B4:.5 D5:.5 B4:.5 C5:.5 A4:.5 F#4:.5 D4:.5'
    b = 0
    for loud in [True, False, True, False]:
        if loud: p.seq('s', b, phrase, vel=105)
        b = p.seq('k', b, phrase, vel=110 if loud else 45)
    return p
@ex
def mannheim_rocket():
    p = Piece(120); p.track('s', GM['strings']); p.track('b', GM['cello'])
    p.seq('s', 0, 'C4:1 E4:1 G4:1 C5:1 E5:1 G5:1 C6:2', vel=90)
    p.seq('s', 0, 'r:8')
    for k in range(8): p.note('b', k, .9, 'C3', 70)
    return p
@ex
def mannheim_steamroller():
    p = Piece(120); p.track('s', GM['strings']); p.track('w', GM['brass']); p.track('t', GM['timpani'])
    for k in range(16):
        v = 30 + k * 6
        p.chord('s', k * .5, .45, ['G3', 'D4', 'B4'] if (k // 4) % 2 == 0 else ['A3', 'D4', 'C5'], v)
        p.note('t', k * .5, .3, 'D3', max(20, v - 20))
    p.chord('w', 8, 2, ['D3', 'F#3', 'A3', 'D4'], 110); p.chord('s', 8, 2, ['D4', 'F#4', 'A4', 'D5'], 120)
    return p
@ex
def staccato():
    p = Piece(110); p.track('p', GM['piano']); p.seq('p', 0, 'C5:.5 D5:.5 E5:.5 F5:.5 G5:.5 E5:.5 C5:1 G4:.5 G4:.5 C5:1', art=.25); return p
@ex
def legato():
    p = Piece(90); p.track('p', GM['violin']); p.seq('p', 0, 'C5:1 D5:1 E5:1 F5:1 G5:2 E5:1 C5:2', art=1.02); return p
@ex
def staccato_vs_legato():
    p = Piece(100); p.track('p', GM['piano'])
    b = p.seq('p', 0, 'C5:.5 D5:.5 E5:.5 F5:.5 G5:1 E5:.5 C5:.5 G4:2', art=.25) + 1
    p.seq('p', b, 'C5:.5 D5:.5 E5:.5 F5:.5 G5:1 E5:.5 C5:.5 G4:2', art=1.0)
    return p
@ex
def tenuto():
    p = Piece(96); p.track('p', GM['piano']); p.seq('p', 0, 'G4:1 G4:1 A4:1 B4:1 C5:2', art=1.0, vel=88); return p
@ex
def marcato():
    p = Piece(108); p.track('p', GM['brass']); p.seq('p', 0, 'C4+G4:1:120 C4+G4:1:120 D4+A4:1:120 E4+B4:1:120 C4+G4+C5:2:125', art=.6); return p
@ex
def accent():
    p = Piece(120); p.track('p', GM['piano'])
    p.seq('p', 0, 'C5:.5:115 D5:.5:55 E5:.5:55 C5:.5:115 D5:.5:55 E5:.5:55 C5:.5:115 D5:.5:55 G5:2:110', art=.8); return p
@ex
def pizzicato():
    p = Piece(120); p.track('s', GM['pizzicato']); p.seq('s', 0, 'G3:.5 B3:.5 D4:.5 G4:.5 F#4:.5 D4:.5 A3:.5 C4:.5 B3:.5 G3:.5 D4:1 G3:1', vel=95); return p
@ex
def arco_vs_pizzicato():
    p = Piece(110); p.track('a', GM['strings']); p.track('z', GM['pizzicato'])
    tune = 'G3:.5 B3:.5 D4:.5 G4:.5 F#4:.5 D4:.5 A3:1 G3:2'
    b = p.seq('a', 0, tune) + 1
    p.seq('z', b, tune, vel=95)
    return p
@ex
def tremolo():
    p = Piece(70); p.track('t', GM['tremolo']); p.chord('t', 0, 4, ['D3', 'A3', 'F4'], 60); p.chord('t', 4, 4, ['C#3', 'A3', 'E4', 'G4'], 90); p.chord('t', 8, 3, ['D3', 'A3', 'D4', 'F4'], 70); return p
@ex
def tempo_ladder():
    p = Piece(46); p.track('p', GM['piano'])
    ph = 'C5:.5 E5:.5 G5:.5 E5:.5 F5:.5 D5:.5 C5:1'
    b = 0
    for bpm in [46, 60, 80, 108, 140, 184]:
        p.tempo(b, bpm); b = p.seq('p', b, ph) + 1
    return p

# ---------- texture ----------
TUNE1 = 'D4:1 F4:1 G4:1 A4:2 G4:1 F4:1 E4:1 D4:3'
@ex
def monophony():
    p = Piece(90); p.track('v', GM['choir'], reverb=110); p.seq('v', 0, TUNE1, vel=80); return p
@ex
def homophony():
    p = Piece(90); p.track('s', GM['choir'], reverb=100)
    for (b, d, ch) in [(0, 1, ['D3','A3','F4']), (1, 1, ['D3','A3','F4']), (2, 1, ['C3','G3','E4','G4']), (3, 2, ['F3','C4','F4','A4']),
                       (5, 1, ['C3','G3','E4','G4']), (6, 1, ['Bb2','F3','D4','F4']), (7, 1, ['A2','E3','C#4','E4']), (8, 3, ['D3','A3','D4','F4'])]:
        p.chord('s', b, d * .95, ch, 72)
    return p
@ex
def polyphony():
    p = Piece(84); p.track('s', GM['strings'], pan=30); p.track('a', GM['oboe'], pan=64); p.track('b', GM['bassoon'], pan=98)
    p.seq('s', 0, 'D5:1 F5:1 G5:1 A5:2 G5:1 F5:1 E5:1 D5:3')
    p.seq('a', 2, 'A4:1 C5:1 D5:1 E5:2 D5:1 C5:1 A4:1 Bb4:1')
    p.seq('b', 4, 'D3:1 F3:1 G3:1 A3:2 G3:1 F3:1 D3:1')
    return p
@ex
def heterophony():
    p = Piece(84); p.track('a', GM['flute'], pan=40); p.track('b', GM['violin'], pan=88)
    p.seq('a', 0, TUNE1, transpose=12)
    p.seq('b', 0, 'D4:.5 E4:.5 F4:1 G4:.75 F4:.25 A4:1.5 Bb4:.5 G4:1 F4:.5 G4:.5 E4:1 D4:3')
    return p
@ex
def imitation():
    p = Piece(96); p.track('a', GM['recorder'], pan=30); p.track('b', GM['recorder'], pan=98)
    s = 'G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:.5 G4:.5 F#4:1 G4:2'
    p.seq('a', 0, s, transpose=12); p.seq('b', 2, s)
    return p
@ex
def canon():
    p = Piece(108); p.track('a', GM['choir'], pan=20, reverb=90); p.track('b', GM['choir'], pan=64, reverb=90); p.track('c', GM['choir'], pan=108, reverb=90)
    r = 'C4:1 D4:1 E4:1 C4:1 E4:1 F4:1 G4:2 G4:.5 A4:.5 G4:.5 F4:.5 E4:1 C4:1 C4:1 G3:1 C4:2'
    for k, tr in enumerate(['a', 'b', 'c']):
        b = 4 * k
        for _ in range(2): b = p.seq(tr, b, r, vel=72)
    return p
@ex
def counterpoint():
    p = Piece(88); p.track('a', GM['violin'], pan=40); p.track('b', GM['cello'], pan=88)
    p.seq('a', 0, 'C5:2 D5:1 E5:1 F5:2 E5:1 D5:1 C5:2 B4:2 C5:4')
    p.seq('b', 0, 'C3:1 E3:1 G3:1 C4:1 A3:1 F3:1 G3:1 B3:1 A3:1 F3:1 G3:1 G2:1 C3:4')
    return p
CHANT = ['D4:1', 'F4:1', 'G4:1', 'A4:1.5', 'G4:.5', 'F4:1', 'E4:1', 'D4:2']
@ex
def organum():
    p = Piece(72); p.track('v', GM['choir'], reverb=120); p.track('w', GM['choir'], reverb=120)
    b = p.seq('v', 0, ' '.join(CHANT), vel=75) + 1
    p.seq('v', b, ' '.join(CHANT), vel=75); p.seq('w', b, ' '.join(CHANT), transpose=-5, vel=70)
    return p
@ex
def fauxbourdon():
    p = Piece(84); p.track('s', GM['choir'], reverb=110)
    top = ['A4', 'C5', 'D5', 'E5', 'D5', 'C5', 'B4', 'A4']; low = ['A3', 'C4', 'D4', 'E4', 'D4', 'C4', 'B3', 'A3']
    for i, (t, l) in enumerate(zip(top, low)):
        mid = pitch(t) - 5; sixth = pitch(t) - 9 if i not in (0, 7) else pitch(t) - 12
        p.chord('s', i, .97, [pitch(t), mid, sixth if i not in (0, 7) else pitch(l)], 72)
    return p
@ex
def cantus_firmus():
    p = Piece(110); p.track('cf', GM['organ'], vol=85); p.track('a', GM['recorder'])
    cf = 'D4:4 F4:4 E4:4 D4:4'
    p.seq('cf', 0, cf, vel=70)
    p.seq('a', 0, 'A4:1 B4:1 C5:1 D5:1 C5:1 A4:1 F5:1 E5:1 D5:1 C5:1 B4:1 G4:1 A4:1 F4:1 E4:1 F#4:1 D4:4', transpose=12)
    return p
@ex
def hocket():
    p = Piece(116); p.track('a', GM['recorder'], pan=20); p.track('b', GM['oboe'], pan=108)
    notes = ['D5', 'F5', 'E5', 'G5', 'F5', 'A5', 'G5', 'E5', 'F5', 'D5', 'E5', 'C#5', 'D5']
    for i, n in enumerate(notes): p.note('a' if i % 2 == 0 else 'b', i * .5, .45, n, 85)
    return p
@ex
def antiphony():
    p = Piece(92); p.track('l', GM['brass'], pan=5); p.track('r', GM['choir'], pan=122)
    b = p.seq('l', 0, 'C4+E4+G4:1 C4+F4+A4:1 B3+D4+G4:2')
    b = p.seq('r', b, 'E4+G4+C5:1 F4+A4+C5:1 D4+G4+B4:2', vel=80)
    b = p.seq('l', b, 'A3+C4+E4:1 F3+A3+D4:1 G3+B3+D4:2')
    b = p.seq('r', b, 'C4+E4+A4:1 D4+F4+A4:1 D4+G4+B4:2', vel=80)
    p.seq('l', b, 'C4+E4+G4:3'); p.seq('r', b, 'E4+G4+C5:3', vel=80)
    return p
@ex
def klangfarbenmelodie():
    p = Piece(60); progs = ['flute', 'trumpet', 'harp', 'cello', 'clarinet', 'celesta', 'horn', 'violin']
    notes = ['E5', 'C5', 'A4', 'B4', 'G#4', 'D5', 'F4', 'E4']
    for i, (pg, n) in enumerate(zip(progs, notes)):
        p.track(pg, GM[pg]); p.note(pg, i * .75, .9, n, 78)
    return p
@ex
def unison_vs_harmony():
    p = Piece(92); p.track('a', GM['choir'], reverb=100)
    b = p.seq('a', 0, 'G4:1 A4:1 B4:1 C5:1 B4:2 A4:2 G4:2', vel=78) + 1
    p.seq('a', b, 'B3+D4+G4:1 C4+E4+A4:1 D4+G4+B4:1 E4+A4+C5:1 D4+G4+B4:2 D4+F#4+A4:2 B3+D4+G4:2', vel=72)
    return p
