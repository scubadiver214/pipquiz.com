"""Derive playback data from measured chapter frames and assemble one gapless master."""
import hashlib
import json
import subprocess

import av
import imageio_ffmpeg
import numpy as np
import soundfile as sf

from narration import BASE, WORK, SOURCE, RATE

SPEC = json.loads(SOURCE.read_text())
FPS = SPEC["fps"]
WEB = BASE.parent / "src/web"
PUBLIC = WEB / "public/tour" / SPEC["version"]
PLAYER = WEB / "src/features/tour/chapters.json"
CHECKS = SOURCE.parent / "checksums.sha256"


def seconds(frame):
    return round(frame / FPS, 6)


def stamp(frame):
    whole, ms = divmod(round(frame * 1000 / FPS), 1000)
    minutes, sec = divmod(whole, 60)
    return f"00:{minutes:02d}:{sec:02d}.{ms:03d}"


def cue(start, end, text):
    return f"{stamp(start)} --> {stamp(end)}\n{text}\n\n"


def split(line):
    # Prefer a full sentence break, otherwise balance two lines at a word boundary.
    options = [(abs(i-len(line)/2) - (8 if line[i-1] in '.?!' else 0), i)
               for i, ch in enumerate(line) if ch == " "]
    _, index = min(options)
    return line[:index], line[index+1:]


def captions(start, end, line):
    if len(line) <= 42:
        return cue(start, end, line)
    a, b = split(line)
    if max(len(a), len(b)) > 42:
        mid = start + round((end-start) * len(a) / len(line))
        return captions(start, mid, a) + captions(mid, end, b)
    return cue(start, end, a + "\n" + b)


def write_json(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


def assemble():
    offset = 0
    playlist = []
    audio = []
    chapters = []
    subs = "WEBVTT\n\n"
    track = "WEBVTT\n\n"
    metadata = ";FFMETADATA1\ntitle=PipQuiz tour\n"
    transcript = "PipQuiz tour\n"
    for chapter in SPEC["chapters"]:
        name = chapter["id"]
        title = chapter["title"]
        timeline = json.loads((WORK / f"{name}.json").read_text())
        assert [[b["scene"], b["heading"], b["line"]] for b in timeline] == chapter["cues"], name
        with av.open(str(WORK / f"{name}.mp4")) as part:
            count = part.streams.video[0].frames
        voice, rate = sf.read(WORK / f"{name}.wav")
        assert rate == RATE and len(voice) * FPS == count * RATE, name
        audio.append(voice)
        playlist.append(f"file '{name}.mp4'\nduration {count / FPS:.9f}\n")
        end = offset + count
        metadata += f"[CHAPTER]\nTIMEBASE=1/{FPS}\nSTART={offset}\nEND={end}\ntitle={title}\n"
        track += cue(offset, end, title)
        elapsed = 0
        for beat in timeline:
            assert beat["frame"] == elapsed
            elapsed += beat["frames"]
            assert beat["frame"] <= beat["start"] < beat["end"] <= elapsed
            subs += captions(offset + beat["start"], offset + beat["end"], beat["line"])
        assert elapsed == count
        text = " ".join(b["line"] for b in timeline)
        chapters.append(dict(id=name, title=title, description=chapter["description"],
                             startFrame=offset, durationFrames=count, start=seconds(offset),
                             end=seconds(end), transcript=text))
        transcript += f"\n{stamp(offset)[3:8]}  {title}\n{text}\n"
        offset = end

    public = dict(version=SPEC["version"], fps=FPS, duration=seconds(offset), chapters=chapters)
    write_json(PLAYER, public)
    write_json(PUBLIC / "manifest.json", public)
    (PUBLIC / "transcript.txt").write_text(transcript)
    (PUBLIC / "captions.vtt").write_text(subs)
    (PUBLIC / "chapters.vtt").write_text(track)
    (WORK / "list.txt").write_text("".join(playlist))
    (WORK / "tags.txt").write_text(metadata)
    sf.write(WORK / "master.wav", np.concatenate(audio), RATE, subtype="PCM_24")
    # One AAC stream across all chapters avoids encoder padding at edit points.
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-v", "error",
                    "-f", "concat", "-safe", "1", "-i", "list.txt", "-i", "master.wav",
                    "-i", "tags.txt", "-i", str(PUBLIC / "captions.vtt"), "-map", "0:v",
                    "-map", "1:a", "-map", "3:s", "-map_metadata", "2", "-map_chapters", "2",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "96k", "-c:s", "mov_text",
                    "-metadata:s:s:0", "language=eng", "-movflags", "+faststart",
                    str(PUBLIC / "tour.mp4")], cwd=WORK, check=True)
    inputs = [SOURCE, PLAYER, *sorted(PUBLIC.glob("*"))]
    CHECKS.write_text("".join(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.relative_to(BASE.parent)}\n"
                               for p in inputs if not p.name.startswith(".")))
    print(f"Produced {offset} frames, {seconds(offset)} seconds.")


if __name__ == "__main__":
    assemble()
