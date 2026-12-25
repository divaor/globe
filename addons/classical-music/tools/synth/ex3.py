"""Examples part 3: forms in miniature (exact timings) and instruments."""
from synthlib import Piece, GM, pitch
EX = {}
def ex(fn):
    EX[fn.__name__.replace('_', '-')] = fn
    return fn

CH = {  # chord tones for accompaniments (bass, then upper)
    'C': ('C3', 'E3', 'G3'), 'F': ('F2', 'A2', 'C3'), 'G': ('G2', 'B2', 'D3'), 'G7': ('G2', 'B2', 'F3'), 'Am': ('A2', 'C3', 'E3'),
    'Dm': ('D3', 'F3', 'A3'), 'D7': ('D3', 'F#3', 'C4'), 'D': ('D3', 'F#3', 'A3'), 'Em': ('E3', 'G3', 'B3'), 'E': ('E3', 'G#3', 'B3'),
    'E7': ('E3', 'G#3', 'D4'), 'A7': ('A2', 'C#3', 'G3'), 'Gm': ('G2', 'Bb2', 'D3'), 'Cm': ('C3', 'Eb3', 'G3'), 'Bb': ('Bb2', 'D3', 'F3'),
    'C7': ('C3', 'E3', 'Bb3'), 'F/C': ('C3', 'F3', 'A3'), 'C/G': ('G2', 'C3', 'E3'), 'B7': ('B2', 'D#3', 'A3'),
}

def lh(p, tr, b, chords, style='alberti', vel=55, beats=2):
    """Accompaniment: one chord per `beats`; styles alberti | block | broken | pedal."""
    for c in chords:
        lo, mid, hi = [pitch(x) for x in CH[c]]
        if style == 'alberti':
            p.line(tr, b, [lo, hi, mid, hi] * int(beats / 2), .5, vel=vel)
        elif style == 'block':
            p.note(tr, b, beats * .95, lo - 12, vel + 5); p.chord(tr, b + (1 if beats >= 2 else 0), max(.5, beats - 1) * .9, [mid, hi, lo + 12], vel - 5)
        elif style == 'broken':
            p.line(tr, b, ([lo, mid, hi, mid] * 4)[:int(beats * 2)], .5, vel=vel, art=1.4)
        elif style == 'waltz':
            p.note(tr, b, .9, lo - 12, vel + 5); p.chord(tr, b + 1, .5, [mid, hi], vel - 8); p.chord(tr, b + 2, .5, [mid, hi], vel - 8)
        b += beats
    return b

# ---------------- sonata form (120 bpm: 1 beat = 0.5 s) ----------------
T1 = 'C5:1 E5:1 G5:2 A5:1 G5:.5 F5:.5 E5:1 D5:1 C5:1 E5:1 G5:1 C6:1 B5:1 A5:.5 G5:.5 F5:.5 E5:.5 D5:1 E5:1 D5:1 C5:2'
T1_LH = ['C', 'C', 'F', 'G', 'C', 'C', 'G7', 'G7', 'G', 'C']
T2 = 'B5:2 A5:1 G5:1 F#5:1.5 G5:.5 A5:2 G5:1 E5:1 C6:1.5 B5:.5 A5:2 D5:2 G5:1 F#5:.5 A5:.5 G5:2'
T2_LH = ['G', 'G', 'D7', 'D7', 'C', 'C', 'Am', 'D7', 'D7', 'G']
CLOSE = 'G5:.5 B5:.5 D6:.5 B5:.5 C6:.5 A5:.5 F#5:.5 A5:.5 G5:.5 B5:.5 D6:.5 B5:.5 C6:.5 A5:.5 F#5:.5 D5:.5 G5:1 D5:1 G4:2'
CLOSE_LH = ['G', 'D7', 'G', 'D7', 'D7', 'G']

@ex
def form_sonata():
    p = Piece(120); p.track('rh', GM['piano']); p.track('lh', GM['piano'], vol=90)
    # EXPOSITION
    p.seq('rh', 0, T1, vel=88); lh(p, 'lh', 0, T1_LH)                                     # 0:00 first theme (C)
    p.seq('rh', 20, 'C6:.5 B5:.5 A5:.5 G5:.5 F#5:.5 G5:.5 A5:.5 B5:.5 C6:.5 A5:.5 F#5:.5 D5:.5 G5:.5 B5:.5 D6:1 D6:1 C6:.5 A5:.5 F#5:1 D5:1', vel=86)
    lh(p, 'lh', 20, ['Am', 'D7', 'D7', 'G', 'D7', 'D'])                                     # 0:10 transition, then a pause
    p.seq('rh', 34, T2, vel=70); lh(p, 'lh', 34, T2_LH, style='block', vel=48)              # 0:17 second theme (G)
    p.seq('rh', 54, CLOSE, vel=88); lh(p, 'lh', 54, CLOSE_LH)                               # 0:27 closing (G)
    # DEVELOPMENT 0:33
    p.seq('rh', 66, 'G4:1 Bb4:1 D5:2 Eb5:1 D5:.5 C5:.5 Bb4:1 A4:1 D5:1 F5:1 A5:2 Bb5:1 A5:.5 G5:.5 F5:1 E5:1 '
                    'A5:.5 C6:.5 E6:1 A5:.5 C6:.5 E6:1 E6:.5 D6:.5 C6:.5 B5:.5 A5:.5 G5:.5 F5:.5 E5:.5 C5:.5 E5:.5 G5:.5 Bb5:.5 C6:1 r:1', vel=90)
    lh(p, 'lh', 66, ['Gm', 'Gm', 'Cm', 'D7', 'Dm', 'Dm', 'Gm', 'A7', 'Am', 'Am', 'Dm', 'C7', 'C7', 'C7'], style='broken', vel=58)
    # FALSE RECAPITULATION 0:47 (first theme in F)
    p.seq('rh', 94, 'F5:1 A5:1 C6:2 D6:1 C6:.5 Bb5:.5 A5:1 G5:1 F5:1 A5:1 C6:1 F6:1', vel=88)
    lh(p, 'lh', 94, ['F', 'F', 'Bb', 'C7', 'F', 'F'])
    # RETRANSITION 0:53 (dominant pedal)
    p.seq('rh', 106, 'E5:.5 F5:.5 G5:.5 A5:.5 B5:.5 C6:.5 D6:.5 B5:.5 G5:.5 F5:.5 E5:.5 D5:.5 B4:.5 C5:.5 D5:.5 F5:.5 G5:1 r:1', vel=84)
    for k in range(5): p.note('lh', 106 + 2 * k, 1.9, 'G2', 62); p.note('lh', 106 + 2 * k, 1.9, 'G1', 55)
    # RECAPITULATION 0:58
    p.seq('rh', 116, T1, vel=90); lh(p, 'lh', 116, T1_LH)
    p.seq('rh', 136, 'C6:.5 B5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5 D5:1 F5:1 G5:1 r:1', vel=86); lh(p, 'lh', 136, ['F', 'G', 'G7', 'G7'])
    p.seq('rh', 144, T2, vel=70, transpose=-7); lh(p, 'lh', 144, ['C', 'C', 'G7', 'G7', 'F', 'F', 'Dm', 'G7', 'G7', 'C'], style='block', vel=48)   # 1:12 second theme now in C
    # CODA 1:22
    p.seq('rh', 164, CLOSE, vel=90, transpose=-7); lh(p, 'lh', 164, ['C', 'G7', 'C', 'G7', 'G7', 'C'])
    p.seq('rh', 176, 'C5:.5 E5:.5 G5:.5 E5:.5 F5:.5 D5:.5 B4:.5 D5:.5 C5:1 G4:1 C4+E4+G4+C5:2', vel=92)
    lh(p, 'lh', 176, ['C', 'G7'], vel=60); p.chord('lh', 180, 4, ['C2', 'C3', 'G3'], 70)
    return p

# ---------------- binary, ternary (80 bpm: 4 bars = 12 s) ----------------
@ex
def form_binary():
    p = Piece(80); p.track('rh', GM['harpsichord']); p.track('lh', GM['harpsichord'])
    p.seq('rh', 0, 'C5:1 E5:1 G5:1 C6:1 B5:.5 A5:.5 G5:.5 F5:.5 E5:1 C5:1 D5:.5 E5:.5 F5:.5 G5:.5 A5:1 F#5:1 G5:2 G4:2')
    p.seq('lh', 0, 'C3:2 E3:2 G2:2 C3:2 D3:2 D3:2 G2:4')
    p.seq('rh', 16, 'G5:1 B5:1 D6:1 B5:1 C6:.5 B5:.5 A5:.5 G5:.5 F5:1 D5:1 E5:.5 F5:.5 G5:.5 E5:.5 F5:1 D5:1 C5:2 C4:2')
    p.seq('lh', 16, 'G2:2 B2:2 E3:2 G2:2 C3:2 G2:2 C3:4')
    return p

A_TERN = 'E5:1.5 D5:.5 C5:1 G4:1 A4:1 C5:1 G4:2 E5:1.5 F5:.5 G5:1 C6:1 B5:1 D5:1 C5:2'
@ex
def form_ternary():
    p = Piece(80); p.track('rh', GM['piano']); p.track('lh', GM['piano'], vol=90)
    p.seq('rh', 0, A_TERN, vel=80); lh(p, 'lh', 0, ['C', 'C', 'F', 'C', 'C', 'Em', 'G7', 'C'])
    p.seq('rh', 16, 'A5:.5 A5:.5 C6:.5 A5:.5 E5:1 r:1 F5:.5 F5:.5 A5:.5 F5:.5 D5:1 r:1 E5:.5 G#5:.5 B5:.5 G#5:.5 A5:.5 E5:.5 C5:.5 E5:.5 B4:1 E5:1 A4:2', vel=88, art=.45)
    lh(p, 'lh', 16, ['Am', 'Am', 'Dm', 'Dm', 'E', 'Am', 'E7', 'Am'], style='broken', vel=55)
    p.seq('rh', 32, A_TERN, vel=80); lh(p, 'lh', 32, ['C', 'C', 'F', 'C', 'C', 'Em', 'G7', 'C'])
    p.chord('rh', 48, 2, ['C4', 'E4', 'G4', 'C5'], 70); p.note('lh', 48, 2, 'C2', 70)
    return p

# ---------------- rondo (3/4 at 80 bpm: 4 bars = 9 s) ----------------
RA = 'G5:.5 E5:.5 C5:1 E5:1 G5:.5 A5:.5 G5:1 E5:1 F5:.5 D5:.5 B4:1 D5:1 C5:3'
@ex
def form_rondo():
    p = Piece(80); p.track('rh', GM['piano']); p.track('lh', GM['piano'], vol=90)
    def A(b): p.seq('rh', b, RA, vel=85); lh(p, 'lh', b, ['C', 'C', 'G7', 'C'], style='waltz', beats=3)
    A(0)
    p.seq('rh', 12, 'D5:1 B4:1 G4:1 A4:.5 B4:.5 C5:1 A4:1 B4:1 G4:.5 F#4:.5 A4:1 G4:3', vel=75); lh(p, 'lh', 12, ['G', 'D7', 'G', 'G'], style='waltz', beats=3)
    A(24)
    p.seq('rh', 36, 'A4:1 C5:1 E5:1 F5:1.5 E5:.5 D5:1 E5:.5 D5:.5 C5:1 B4:1 G#4:.5 B4:.5 A4:3', vel=72); lh(p, 'lh', 36, ['Am', 'Dm', 'Am', 'Am'], style='waltz', beats=3)
    A(48)
    p.chord('rh', 60, 2, ['C4', 'E4', 'G4', 'C5'], 75)
    return p

# ---------------- theme and variations (80 bpm: 4 bars = 12 s) ----------------
THEME = 'C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2 F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2'
TH_LH = ['C', 'C', 'F', 'C', 'F', 'C', 'G7', 'C']
@ex
def form_variations():
    p = Piece(80); p.track('rh', GM['piano']); p.track('lh', GM['piano'], vol=90)
    p.seq('rh', 0, THEME, vel=82); lh(p, 'lh', 0, TH_LH, style='block')
    v1 = 'C5:.25 D5:.25 C5:.25 B4:.25 C5:.25 D5:.25 E5:.25 F5:.25 G5:.25 A5:.25 G5:.25 F#5:.25 G5:.25 A5:.25 B5:.25 G5:.25 ' \
         'A5:.25 B5:.25 C6:.25 A5:.25 B5:.25 C6:.25 D6:.25 B5:.25 G5:2 ' \
         'F5:.25 G5:.25 A5:.25 F5:.25 G5:.25 A5:.25 B5:.25 G5:.25 E5:.25 F5:.25 G5:.25 E5:.25 F5:.25 G5:.25 A5:.25 F5:.25 ' \
         'D5:.25 E5:.25 F5:.25 D5:.25 E5:.25 F5:.25 G5:.25 E5:.25 C5:2'
    p.seq('rh', 16, v1, vel=80); lh(p, 'lh', 16, TH_LH, style='alberti')
    p.seq('rh', 32, 'C5:1 C5:1 G5:1 G5:1 Ab5:1 Ab5:1 G5:2 F5:1 F5:1 Eb5:1 Eb5:1 D5:1 D5:1 C5:2', vel=75)
    for c, b in zip(['Cm', 'Cm', 'Cm', 'Cm', 'G7', 'Cm', 'G7', 'Cm'], range(32, 48, 2)):
        lo, mid, hi = [pitch(x) for x in CH[c]]; p.note('lh', b, 1.9, lo - 12, 60); p.chord('lh', b, 1.9, [mid, hi], 50)
    trip = lambda ns: ' '.join(f'{n}:{1/3:.4f}' for n in ns)
    v3 = ' '.join([trip(['C5', 'E5', 'G5']), trip(['C6', 'G5', 'E5']), trip(['G5', 'B5', 'D6']), trip(['G5', 'D6', 'B5']),
                   trip(['A5', 'C6', 'F6']), trip(['C6', 'A5', 'F5']), 'G5:2',
                   trip(['F5', 'A5', 'D6']), trip(['A5', 'F5', 'D5']), trip(['E5', 'G5', 'C6']), trip(['G5', 'E5', 'C5']),
                   trip(['D5', 'F5', 'B5']), trip(['G5', 'F5', 'D5']), 'C5:2'])
    p.seq('rh', 48, v3, vel=84); lh(p, 'lh', 48, TH_LH, style='block')
    return p

# ---------------- minuet and trio (3/4 at 72 bpm: 8 bars = 20 s) ----------------
MIN = 'G5:1 E5:.5 F5:.5 G5:1 C5:1 D5:1 E5:1 F5:1 D5:.5 E5:.5 F5:1 B4:1 C5:1 D5:1 E5:1 C6:1 B5:1 A5:1 G5:1 F5:1 E5:1 D5:1 B4:1 G4:1 C5:3 C5:3'
@ex
def form_minuet_trio():
    p = Piece(72); p.track('s', GM['strings']); p.track('b', GM['cello']); p.track('w', GM['oboe']); p.track('h', GM['bassoon'])
    def minuet(b):
        p.seq('s', b, MIN, vel=82)
        p.seq('b', b, 'C3:3 E3:3 D3:3 G2:3 C3:3 F3:3 G3:3 G2:3 C3:3', vel=70)
    minuet(0)
    p.seq('w', 24, 'D5:2 E5:1 F5:2 D5:1 C5:1 B4:1 A4:1 G4:3 B4:2 C5:1 D5:2 G5:1 F5:1 E5:1 D5:1 G4:3', vel=72)
    p.seq('h', 24, 'G3:3 D3:3 F#3:3 G3:3 G3:3 B3:3 D3:3 G2:3', vel=62)
    minuet(48)
    return p

# ---------------- ritornello (120 bpm) ----------------
RIT = 'C5:.5 E5:.5 G5:.5 C6:.5 B5:.5 A5:.5 G5:.5 F5:.5 E5:.5 G5:.5 C6:.5 E6:.5 D6:1 B5:1 C6:.5 G5:.5 E5:.5 G5:.5 A5:.5 F5:.5 D5:.5 F5:.5 G5:1 G4:1 C5:2 r:2'
@ex
def form_ritornello():
    p = Piece(120); p.track('t', GM['strings']); p.track('hc', GM['harpsichord'], vol=80); p.track('sv', GM['violin'], pan=40); p.track('vc', GM['cello'])
    def rit(b, tr, bars=5):
        spec = RIT if bars == 5 else 'C5:.5 E5:.5 G5:.5 C6:.5 B5:.5 A5:.5 G5:.5 F5:.5 E5:.5 G5:.5 C6:.5 E6:.5 D6:1 B5:1 C6:2 r:2'
        p.seq('t', b, spec, vel=96, transpose=tr); p.seq('hc', b, spec, vel=85, transpose=tr)
        bass = {5: 'C3:2 F3:2 C3:2 G2:2 A2:2 F2:2 G2:2 C3:2 C3:4', 3: 'C3:2 F3:2 C3:2 G2:2 C3:4'}[bars]
        p.seq('vc', b, bass, transpose=tr)
    def solo(b, tr):
        p.seq('sv', b, 'E6:.25 D6:.25 C6:.25 B5:.25 C6:.5 G5:.5 A5:.25 G5:.25 F5:.25 E5:.25 F5:.5 D5:.5 G5:.25 A5:.25 B5:.25 C6:.25 D6:.5 B5:.5 C6:1 r:1 '
                      'D6:.5 B5:.5 G5:.5 B5:.5 C6:.5 A5:.5 F5:.5 A5:.5 B5:1 G5:1', vel=86, transpose=tr)
        p.seq('hc', b, 'C4+E4:2 F3+A3:2 G3+B3:2 C4+E4:2 G3+D4:2 F3+A3:2 G3+B3:4', vel=50, transpose=tr)
    rit(0, 0); solo(20, 0); rit(36, 7, 3); solo(48, 7); rit(64, 9, 3)
    solo(76, -3); rit(92, 0)
    return p

# ---------------- fugue (96 bpm, organ) ----------------
SUBJ = 'C5:1 G4:.5 A4:.5 B4:1 C5:1 D5:.5 C5:.5 D5:.5 E5:.5 F5:.5 E5:.5 D5:1'
@ex
def form_fugue():
    p = Piece(96); p.track('s', GM['organ'], pan=40); p.track('a', GM['organ'], pan=64); p.track('b', GM['organ'], pan=88)
    p.seq('a', 0, SUBJ, transpose=-12, vel=80)                                                    # 0:00 subject (alto)
    p.seq('s', 8, 'G5:1 D5:.5 E5:.5 F#5:1 G5:1 A5:.5 G5:.5 A5:.5 B5:.5 C6:.5 B5:.5 A5:1', vel=80)  # 0:05 answer (soprano)
    p.seq('a', 8, 'B4:1 B4:.5 C5:.5 D5:1 D5:1 D5:.5 E5:.5 F#5:.5 G5:.5 A5:.5 G5:.5 F#5:1', vel=72, transpose=-12)
    p.seq('b', 16, SUBJ, transpose=-24, vel=82)                                                   # 0:10 third entry (bass)
    p.seq('s', 16, 'G5:2 G5:1 F5:1 F5:1 E5:1 A5:1 G5:1', vel=72); p.seq('a', 16, 'E4:1 C4:1 D4:1 E4:1 F4:1 G4:1 C5:1 B4:1', vel=70)
    p.seq('s', 24, 'C6:.5 B5:.5 A5:.5 G5:.5 B5:.5 A5:.5 G5:.5 F5:.5 A5:.5 G5:.5 F5:.5 E5:.5 G5:.5 F5:.5 E5:.5 D5:.5 G#5:1 B5:1', vel=78)  # 0:15 episode
    p.seq('b', 24, 'A2:2 G2:2 F2:2 E2:2 E2:2', vel=72); p.seq('a', 24, 'E4:2 D4:2 C4:2 B3:2 B3:2', vel=66)
    p.seq('a', 34, 'A4:1 E4:.5 F4:.5 G#4:1 A4:1 B4:.5 A4:.5 B4:.5 C5:.5 D5:.5 C5:.5 B4:1', vel=80)  # 0:21 middle entry in A minor
    p.seq('s', 34, 'C5:2 B4:1 E5:1 F5:2 E5:1 D5:1', vel=70, transpose=12); p.seq('b', 34, 'A2:2 G#2:2 A2:2 E2:2', vel=72)
    p.seq('s', 42, SUBJ, vel=82)                                                                  # 0:26 stretto: entries 2 beats apart
    p.seq('a', 44, SUBJ, transpose=-5, vel=78)
    p.seq('b', 46, SUBJ, transpose=-24, vel=82)
    p.note('b', 54, 8, 'G2', 80); p.note('b', 54, 8, 'G1', 70)                                     # 0:33 final entry over a pedal
    p.seq('s', 52, SUBJ, transpose=12, vel=85); p.seq('a', 54, 'D5:2 C5:1 B4:1 C5:1 D5:1 F5:1 E5:1', vel=70)
    p.seq('s', 60, 'C6:1 B5:1 D6:1 B5:1', vel=85); p.seq('a', 62, 'F5:2', vel=70)
    p.chord('s', 64, 4, ['C5', 'E5', 'G5'], 85); p.chord('b', 62, 2, ['G2', 'G3'], 80); p.chord('b', 64, 4, ['C2', 'C3'], 85)
    return p

# ---------------- strophic and through-composed ----------------
VERSE = 'G4:1 C5:1 C5:1 E5:1 D5:1 C5:1 A4:2 G4:1 C5:1 E5:1 G5:1 F5:1 D5:1 C5:2'
@ex
def form_strophic():
    p = Piece(108); p.track('v', GM['voice']); p.track('g', GM['guitar'])
    b = 0
    for _ in range(3):
        p.seq('v', b, VERSE, vel=80); lh(p, 'g', b, ['C', 'C', 'F', 'F', 'C', 'C', 'G7', 'C'], style='broken', vel=55); b += 18
    return p

@ex
def form_through_composed():
    p = Piece(100); p.track('v', GM['voice']); p.track('pf', GM['piano'], vol=90)
    p.seq('v', 0, 'E5:1 D5:1 C5:2 G4:1 A4:1 B4:2 C5:1 E5:1 G5:1.5 F5:.5 E5:2 r:2 A5:1 G5:1 F5:1 E5:1 D5:1 Eb5:1 F5:2 '
                  'G5:1.5 Ab5:.5 G5:1 F5:1 Eb5:2 D5:2 B4:1 C5:1 D5:1 G4:1 C5:4', vel=80)
    lh(p, 'pf', 0, ['C', 'C', 'G', 'G', 'C', 'C', 'Am', 'Am', 'F', 'G7', 'Cm', 'Cm', 'Cm', 'G7', 'G7', 'C', 'C'], style='broken', vel=50)
    return p

# ---------------- instruments ----------------
TUNE = 'C5:1 E5:1 G5:1 E5:1 F5:1 A5:1 G5:2 E5:1 C5:1 D5:1 B4:1 C5:4'
INST = [('violin', 'violin', 0), ('viola', 'viola', -12), ('cello', 'cello', -24), ('double-bass', 'contrabass', -36),
        ('harp', 'harp', 0), ('flute', 'flute', 12), ('piccolo', 'piccolo', 12), ('oboe', 'oboe', 0), ('clarinet', 'clarinet', -12),
        ('bassoon', 'bassoon', -24), ('horn', 'horn', -12), ('trumpet', 'trumpet', 0), ('trombone', 'trombone', -24),
        ('tuba', 'tuba', -36), ('harpsichord', 'harpsichord', 0), ('organ', 'organ', 0), ('piano', 'piano', 0),
        ('celesta', 'celesta', 12), ('glockenspiel', 'glockenspiel', 12), ('xylophone', 'xylophone', 12),
        ('recorder', 'recorder', 12), ('guitar', 'guitar', -12), ('choir', 'choir', -12), ('strings', 'strings', 0)]
for name, prog, tr in INST:
    def _f(prog=prog, tr=tr):
        p = Piece(120); p.track('i', GM[prog], reverb=50); p.seq('i', 0, TUNE, vel=88, transpose=tr, art=.97); return p
    EX['inst-' + name] = _f

@ex
def inst_timpani():
    p = Piece(108); p.track('t', GM['timpani'])
    p.seq('t', 0, 'C3:1 G2:1 C3:1 G2:1 C3:.5 C3:.5 G2:.5 G2:.5 C3:2 ' + ' '.join(['C3:.125:%d' % (40 + 4 * k) for k in range(16)]) + ' C3:2:120', vel=95)
    return p

@ex
def orchestra_families():
    p = Piece(120)
    for t, pg in [('vn', 'violin'), ('va', 'viola'), ('vc', 'cello'), ('fl', 'flute'), ('ob', 'oboe'), ('cl', 'clarinet'), ('bn', 'bassoon'),
                  ('tp', 'trumpet'), ('hn', 'horn'), ('tb', 'trombone'), ('tu', 'tuba'), ('ti', 'timpani')]:
        p.track(t, GM[pg])
    p.track('dr', 0, channel=9)
    harm = [('vn', 0), ('va', -8), ('vc', -24)]
    for tr, x in harm: p.seq(tr, 0, TUNE, transpose=x if x != -8 else -12, vel=85)                       # strings
    for tr, x in [('fl', 12), ('ob', 0), ('cl', -12), ('bn', -24)]: p.seq(tr, 16, TUNE, transpose=x, vel=85)  # woodwinds
    for tr, x in [('tp', 0), ('hn', -12), ('tb', -24), ('tu', -36)]: p.seq(tr, 32, TUNE, transpose=x, vel=90)  # brass
    p.seq('ti', 48, 'C3:1 G2:1 C3:1 G2:1 C3:.5 C3:.5 G2:.5 G2:.5 C3:2 C3:4', vel=95)                     # percussion
    for k, n in enumerate([38, 38, 38, 38, 49, 38, 38, 81, 49, 35, 49, 35]):
        p.note('dr', 48 + [0, 1, 2, 3, 4, 4.5, 5, 6, 8, 8, 12, 12][k], .5, n, 90)
    return p
