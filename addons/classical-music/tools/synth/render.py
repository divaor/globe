"""Renders the pack's examples (EXAMPLES.md) to media/synth/*.mp3 and writes data/synth-durations.json.
Needs: python3, mido (pip install mido), fluidsynth with the FluidR3_GM soundfont (apt install fluidsynth fluid-soundfont-gm), ffmpeg.
Usage: python3 addons/classical-music/tools/synth/render.py [id ...]"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ex1, ex2, ex3
PACK = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(PACK, 'media', 'synth')
EX = {**ex1.EX, **ex2.EX, **ex3.EX}
STEREO = {'antiphony', 'polyrhythm', 'polytonality', 'chord-petrushka', 'hocket', 'canon', 'polyphony', 'heterophony', 'imitation',
          'counterpoint', 'form-fugue', 'call-and-response'}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    dpath = os.path.join(PACK, 'data', 'synth-durations.json')
    durs = json.load(open(dpath)) if os.path.exists(dpath) else {}
    only = set(sys.argv[1:])
    for k, f in sorted(EX.items()):
        if only and k not in only: continue
        durs[k] = round(f().render(os.path.join(OUT, f'{k}.mp3'), stereo=k in STEREO, kbps=64), 1)
        print(k, durs[k])
    json.dump(dict(sorted(durs.items())), open(dpath, 'w'), indent=0)
    print(len(durs), 'examples')
