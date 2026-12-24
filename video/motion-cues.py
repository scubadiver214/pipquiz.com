"""Extract speech activity from the existing recorded game hints.

Run with the project's video Python environment. This uses the actual audio
waveform for mouth movement; it does not claim to identify phonemes.
"""
import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

root = Path(__file__).resolve().parent.parent
content = root / "src/api/src/PipQuiz.Api/Content"
web = root / "src/web"
index = json.loads((web / "src/features/play/speakClips.json").read_text())
hints = {
    item["hint"]
    for path in content.glob("*/*.json")
    for item in json.loads(path.read_text())["items"]
}
hints.update([
    "Try putting two small tiles together. Is that sum on another tile?",
    "Think of equal groups. Does any tile show that many altogether?",
    "Find a corner in the target. Which tile could turn to fit it?",
])

# Include progressive story hints and coach lines from the same source used
# by the speech bank generator.
hints.update(json.loads(subprocess.check_output(
    ["node", str(root / "video/hint-lines.mjs"), "--feedback"],
    cwd=root,
    text=True,
)))
hints.intersection_update(index)

banks = {}
result = {}
for text in sorted(hints):
    cue = index[text]
    filename = cue["file"]
    if filename not in banks:
        banks[filename] = sf.read(web / "public/speak" / filename)
    audio, rate = banks[filename]
    wave = audio[round(cue["start"] * rate):round((cue["start"] + cue["duration"]) * rate)]
    if wave.ndim > 1:
        wave = wave.mean(axis=1)
    hop = round(.06 * rate)
    peak = max(float(np.sqrt(np.mean(wave ** 2))), .001)
    intervals = []
    for start in range(0, len(wave), hop):
        sample = wave[max(0, start-hop//3):min(len(wave), start+hop+hop//3)]
        rms = float(np.sqrt(np.mean(sample ** 2)))
        if rms < max(.004, peak * .09):
            pose = "closed"
        elif rms < peak * .65:
            pose = "wide"
        else:
            pose = "open" if rms >= peak * 1.12 else "round"
        low = round(start / rate, 3)
        high = min(cue["duration"], round((start+hop) / rate, 3))
        if high <= low:
            continue
        if intervals and intervals[-1][2] == pose:
            intervals[-1][1] = high
        else:
            intervals.append([low, high, pose])
    voiced = [interval for interval in intervals if interval[2] != "closed"]
    assert voiced, text
    result[text] = {"speech": voiced[-1][1], "mouths": voiced}
path = web / "src/features/pip/lessons/catalogMouthCues.json"
path.write_text("{\n" + ",\n".join("  " + json.dumps(text, ensure_ascii=False) + ": " + json.dumps(cue, separators=(",", ":")) for text, cue in result.items()) + "\n}\n")
print(len(result), "recorded hint cues", path.stat().st_size, "bytes")
