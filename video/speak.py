"""Build the Speak button audio locally with the tour's Kokoro installation.

Run video/.venv/bin/python video/speak.py from the repository root after
video/setup.sh. Authored prompts, Shape Shop choices and puzzle vocabulary are synthesized.
"""
import hashlib
import json
import re
import subprocess

import imageio_ffmpeg
import numpy as np
import soundfile as sf

from kokoro_onnx import Kokoro

from narration import BASE, RATE, SPEED, VOICE, WORK

WEB = BASE.parent / "src/web"
CONTENT = BASE.parent / "src/api/src/PipQuiz.Api/Content"
OUTPUT = WEB / "public/speak"
CACHE = WORK / "speak"
REFERENCE = BASE.parent / "assets/sounds/pip-reference-preview.mp3"


def reference_clips():
    data, rate = sf.read(REFERENCE)
    assert rate == RATE and data.ndim == 1
    # The approved take pauses between 1.61s and 2.23s.
    split = 2 * RATE
    return {
        "How many sides are there in all?": data[:split],
        "Your choices are 5, 8, 6, 7.": data[split:],
    }


def number(n):
    small = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
    if n < 20:
        return small[n]
    if n >= 100:
        return "one hundred" + (" " + number(n - 100) if n > 100 else "")
    tens = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split()
    return tens[n // 10] + ("-" + small[n % 10] if n % 10 else "")


def script(text):
    if text.isdecimal():
        return number(int(text)) + "."
    # Read symbols as instructions. Never supply the missing number or pattern.
    line = text.replace("’", "'").replace(" + ", " plus ").replace(" − ", " minus ")
    line = line.replace(" × ", " times ").replace(" ÷ ", " divided by ")
    line = line.replace(" = ? How many coins?", ". How many coins?")
    line = line.replace(", ?", ". What comes next?")
    line = re.sub(r"\d+", lambda m: number(int(m[0])), line)
    if line.startswith("Your choices are "):
        first, last = line.rsplit(", ", 1)
        line = first + ", or " + last
    return line


def lines():
    instructions = WEB / "src/features/play/instructions.json"
    for text in json.loads(instructions.read_text()).values():
        yield "instructions", text
    for path in sorted(CONTENT.glob("*/*.json")):
        for item in json.loads(path.read_text())["items"]:
            yield path.parent.name, item["prompt"]
            if path.parent.name == "shapes":
                labels = [choice["label"] for choice in item["config"]["choices"]]
                yield "shapes", "Your choices are " + ", ".join(labels) + "."
    story_hints = WEB / "src/features/story/hints.json"
    for steps in json.loads(story_hints.read_text()).values():
        for line in steps:
            yield "story-hints", line
    puzzle = [
        "Two plus three makes five. Tap 5.", "Two times three makes six. Tap 6.",
        "Add two tiles. Tap their sum.", "Multiply two tiles. Tap their product.",
        "Pip Finale", "Try", "or", "Look for a pair that makes one of them.",
        "Start with", "What can you add to it?", "What can you multiply by it?",
        "plus", "times", "equals",
    ]
    puzzle += [f"Group {i} of {count}" for count in range(3, 7) for i in range(1, count + 1)]
    puzzle += [str(n) for n in range(1, 145)]
    for phrase in puzzle:
        yield "pips", phrase


def clip(model, line):
    key = hashlib.sha256(f"{VOICE}/{SPEED}/{line}".encode()).hexdigest()[:20]
    path = CACHE / f"{key}.wav"
    if not path.exists():
        data, rate = model.create(line, voice=VOICE, speed=SPEED, lang="en-us")
        sf.write(path, data, rate, subtype="FLOAT")
    data, rate = sf.read(path)
    assert rate == RATE and np.max(abs(data)) > 0.01, line
    active = np.flatnonzero(abs(data) > 0.004)
    data = data[max(0, active[0] - 1200):active[-1] + 2400]
    data *= min(0.095 / np.sqrt(np.mean(data**2)), 0.82 / np.max(abs(data)))
    return data


def retime(parts, speed):
    # Process cues separately so rounding and tempo adjustments cannot drift
    # into the next spoken tile. Keep each boundary at its original time / speed.
    start = 0
    for audio in parts:
        end = start + len(audio)
        size = round(end / speed) - round(start / speed)
        if speed == 1:
            yield audio
        else:
            result = subprocess.run([
                imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error",
                "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                "-af", f"atempo={speed},apad,atrim=end_sample={size}", "-f", "f32le", "-"
            ], input=audio.astype("<f4").tobytes(), stdout=subprocess.PIPE, check=True)
            adjusted = np.frombuffer(result.stdout, dtype="<f4")
            assert len(adjusted) == size and np.max(abs(adjusted)) > 0.01
            yield adjusted
        start = end


def encode(bank, parts, speed):
    path = CACHE / (bank + ".mp3")
    audio = np.concatenate(list(retime(parts, speed)))
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-y",
                    "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-ar", str(RATE), "-b:a", "64k", str(path)],
                   input=audio.astype("<f4").tobytes(), check=True)
    content = path.read_bytes()
    filename = f"{bank}-{hashlib.sha256(content).hexdigest()[:12]}.mp3"
    (OUTPUT / filename).write_bytes(content)
    return filename


def build():
    CACHE.mkdir(exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    model = Kokoro(str(WORK / "kokoro-v1.0.onnx"), str(WORK / "voices-v1.0.bin"))
    banks = {}
    for bank, text in lines():
        banks.setdefault(bank, {})[text] = script(text)
    existing = {text for prompts in banks.values() for text in prompts}
    hints = json.loads(subprocess.check_output(["node", BASE / "hint-lines.mjs"]))
    new_hints = [text for text in hints if text not in existing]
    # Keep each mobile download small enough to decode on the first tap.
    for i, text in enumerate(new_hints):
        banks.setdefault(f"game-hints-{i // 24 + 1}", {})[text] = script(text)
    index = {}
    speeds = {}
    approved = reference_clips()
    for bank, prompts in banks.items():
        parts = []
        offset = 0
        cues = {}
        for text, line in prompts.items():
            # Guard both sides from codec delay and short pauses between cues.
            if text in approved:
                audio = approved[text]
            else:
                audio = np.pad(clip(model, line), (1200, 1800))
            cues[text] = [round(offset / RATE, 5), round(len(audio) / RATE, 5)]
            parts.append(audio)
            offset += len(audio)
        filename = encode(bank, parts, 1)
        speeds[filename] = {rate: encode(bank, parts, rate) for rate in (0.7, 0.85, 1.2)}
        for text, cue in cues.items():
            index[text] = dict(file=filename, start=cue[0], duration=cue[1])
        print(bank, len(cues), round(offset / RATE, 1), "seconds", flush=True)
    manifest = WEB / "src/features/play/speakClips.json"
    manifest.with_name("speakSpeeds.json").write_text(json.dumps(speeds, indent=2) + "\n")
    manifest.write_text("{\n" + ",\n".join(
        f"  {json.dumps(key, ensure_ascii=False)}: {json.dumps(value)}"
        for key, value in sorted(index.items())) + "\n}\n")


if __name__ == "__main__":
    build()
