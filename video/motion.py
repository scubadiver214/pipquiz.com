"""Regenerate the local lesson takes. Review cue offsets after any script change."""
import json
import numpy as np
import soundfile as sf
import speak

lines = {
    "angle": {
        "notice": "Those lines are long! Let’s look closer.",
        "imagine": "Imagine a pair of scissors.",
        "opening": "See this little opening? That’s the angle.",
        "stretch": "Let’s stretch the blades. Did the angle change?",
        "same": "The blades got longer. The opening stayed the same.",
        "open": "Now watch it open wider.",
        "return": "Your turn. Which angle opens wider?",
        "found": "You found it!",
        "A": "You found it! A opens wider.",
        "B": "You found it! B opens wider.",
    },
    "makeTen": {
        "look": "Eight fills the frame up to here.",
        "fill": "Two more finish the ten.",
        "left": "Three are still outside.",
        "ask": "Your turn. How many coins?",
    },
}


def build():
    speak.CACHE.mkdir(exist_ok=True)
    model = speak.Kokoro(str(speak.WORK / "kokoro-v1.0.onnx"), str(speak.WORK / "voices-v1.0.bin"))
    for take, speed in [("A", 0.88), ("B", 0.94), ("C", 0.81)]:
        speak.SPEED = speed
        audition = []
        for name, script in lines.items():
            parts = []
            offset = 0
            cues = {}
            for key, text in script.items():
                audio = speak.clip(model, speak.script(text))
                # Leave space for thought and guard against codec boundary noise.
                pause = 0.6 if key in ("stretch", "same", "open") else 0.35
                part = np.pad(audio, (0, round(pause * speak.RATE)))
                cues[key] = dict(text=text, start=round(offset / speak.RATE, 4),
                                 speech=round(len(audio) / speak.RATE, 4),
                                 duration=round(len(part) / speak.RATE, 4))
                offset += len(part)
                parts.append(part)
            audition.extend(parts)
            if take == "A":
                filename = speak.encode("motion-" + name, parts, 1)
                path = speak.WEB / f"src/features/pip/lessons/{name}Cue.json"
                old = json.loads(path.read_text())["clips"] if path.exists() else {}
                for key in cues:
                    cues[key] = {**old.get(key, {}), **cues[key]}
                data = dict(locale="en-US", audio="/speak/" + filename, clips=cues)
                path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        sf.write(speak.WORK / f"motion-{take}.wav", np.concatenate(audition), speak.RATE)


if __name__ == "__main__":
    build()
