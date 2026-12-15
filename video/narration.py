"""Synthesize line-level audio offline. Store timing in integer frames."""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

BASE = Path(__file__).resolve().parent
WORK = BASE / "work"
SOURCE = BASE.parent / "docs/product-tour/chapter-manifest.json"
VOICE = "af_heart"
SPEED = 0.88
RATE = 24000


def chime(audio, closing):
    # Original soft mallet motif. Natural attack and decay, no loop under speech.
    for i, frequency in enumerate(([659, 587, 440] if closing else [440, 659])):
        start = int(RATE * (0.07 + i * 0.16))
        t = np.arange(int(RATE * 0.85)) / RATE
        tone = np.sin(2 * np.pi * frequency * t) + 0.12 * np.sin(4 * np.pi * frequency * t)
        audio[start:start + len(t)] += 0.042 * tone * (1 - np.exp(-100*t)) * np.exp(-6*t)


def narrate(selected):
    source = json.loads(SOURCE.read_text())
    unknown = set(selected) - {c["id"] for c in source["chapters"]}
    if unknown:
        raise ValueError(f"Unknown chapters {unknown}")
    fps = source["fps"]
    assert RATE % fps == 0
    unit = RATE // fps
    model = Kokoro(str(WORK / "kokoro-v1.0.onnx"), str(WORK / "voices-v1.0.bin"))
    for chapter in source["chapters"]:
        name = chapter["id"]
        if selected and name not in selected:
            continue
        beats = []
        pieces = []
        frame = 0
        for i, (scene, heading, line) in enumerate(chapter["cues"]):
            spoken = line.replace("PipQuiz", "Pip Quiz").replace("’", "'")
            key = hashlib.sha256((VOICE + str(SPEED) + spoken).encode()).hexdigest()[:20]
            path = WORK / f"{key}.wav"
            if not path.exists():
                data, sr = model.create(spoken, voice=VOICE, lang="en-us", speed=SPEED)
                assert sr == RATE
                sf.write(path, data, sr, subtype="FLOAT")
            data, sr = sf.read(path)
            assert sr == RATE and np.max(abs(data)) > 0.01
            # Even out level between clips and leave room for the chapter cue.
            data *= min(0.1 / np.sqrt(np.mean(data**2)), 0.83 / np.max(abs(data)))
            before = round(fps * (0.68 if i == 0 else 0.18))
            after = round(fps * (0.8 if scene in ["guess", "shape", "corners", "bye"] else 0.43))
            # Give children a beat to point or count before the next action.
            if scene in {"shape", "guess", "corners", "triangle", "square", "pentagon", "coins", "lesson",
                         "demo", "two", "break", "four", "five", "total", "bye"}:
                after += fps
            speech = math.ceil(len(data)/unit)
            length = before + speech + after
            beats.append(dict(scene=scene, heading=heading, line=line, frame=frame,
                              frames=length, start=frame+before, end=frame+before+speech))
            pieces.append(np.pad(data, (before*unit, (speech+after)*unit-len(data))))
            frame += length
        audio = np.concatenate(pieces)
        chime(audio, name == "closing")
        assert np.max(abs(audio)) < 0.95
        sf.write(WORK / f"{name}.wav", audio, RATE, subtype="PCM_24")
        (WORK / f"{name}.json").write_text(json.dumps(beats, ensure_ascii=False, indent=2))
        print(name, frame, "frames", round(frame/fps, 2), "seconds", flush=True)


if __name__ == "__main__":
    narrate(sys.argv[1:])
