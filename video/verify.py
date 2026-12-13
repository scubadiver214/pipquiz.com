"""Verify the delivered release without needing a model, captures or a database."""
import hashlib
import json
import re

import av
import numpy as np

from assemble import BASE, CHECKS, FPS, PLAYER, PUBLIC, SPEC, stamp


def read_cues(filename):
    header, *blocks = (PUBLIC / filename).read_text().strip().split("\n\n")
    assert header == "WEBVTT" and blocks
    result = []
    previous = 0
    for block in blocks:
        timing, *lines = block.splitlines()
        assert lines and len(lines) <= 2 and max(map(len, lines)) <= 42
        start, end = timing.split(" --> ")
        def millis(s):
            assert re.fullmatch(r"00:[0-5]\d:[0-5]\d\.\d{3}", s)
            return int(s[3:5]) * 60000 + int(s[6:8]) * 1000 + int(s[9:])
        assert previous <= millis(start) < millis(end)
        previous = millis(end)
        result.append((start, end, " ".join(lines)))
    return result


def verify():
    for entry in CHECKS.read_text().splitlines():
        digest, name = entry.split("  ")
        assert hashlib.sha256((BASE.parent / name).read_bytes()).hexdigest() == digest, name
    assert (PUBLIC / "manifest.json").read_bytes() == PLAYER.read_bytes()
    data = json.loads(PLAYER.read_text())
    chapters = data["chapters"]
    assert data["version"] == SPEC["version"] and FPS == data["fps"]
    assert len(chapters) == len({c["id"] for c in chapters}) == 8
    track = read_cues("chapters.vtt")
    captions = read_cues("captions.vtt")
    assert len(track) == 8
    frame = 0
    transcript = (PUBLIC / "transcript.txt").read_text()
    for c, source, marker in zip(chapters, SPEC["chapters"], track, strict=True):
        assert all(c[k] == source[k] for k in ("id", "title", "description"))
        assert source["evidence"] and c["startFrame"] == frame and c["durationFrames"] > 0
        assert abs(c["start"] * FPS - frame) < 0.001
        frame += c["durationFrames"]
        assert abs(c["end"] * FPS - frame) < 0.001
        assert marker == (stamp(c["startFrame"]), stamp(frame), c["title"])
        lines = " ".join(text for start, end, text in captions if marker[0] <= start < end <= marker[1])
        assert c["transcript"] == lines == " ".join(beat[2] for beat in source["cues"])
        assert lines in transcript
    assert abs(data["duration"] - frame / FPS) < 0.001 and 180 <= data["duration"] <= 240
    assert not re.search(r"@|https?://|[0-9a-f]{8}-[0-9a-f]{4}-", transcript)
    assert (PUBLIC / "poster.jpg").read_bytes().startswith(b"\xff\xd8")
    path = PUBLIC / "tour.mp4"
    blob = path.read_bytes()
    assert 0 < blob.index(b"moov") < blob.index(b"mdat")
    with av.open(str(path)) as movie:
        v = movie.streams.video[0]
        assert (v.codec_context.width, v.codec_context.height) == (SPEC["width"], SPEC["height"])
        assert v.codec_context.name == "h264" and v.average_rate == FPS
        assert v.frames == frame and abs(movie.duration / av.time_base - frame/FPS) < 1/FPS
        assert movie.streams.audio[0].codec_context.name == "aac"
        assert len(movie.streams.subtitles) == 1
        count = 0
        for picture in movie.decode(video=0):
            assert abs(picture.time - count / FPS) < 1/FPS
            count += 1
        assert count == frame
    with av.open(str(path)) as movie:
        audio = np.concatenate([a.to_ndarray().ravel() for a in movie.decode(audio=0)])
        rate = movie.streams.audio[0].codec_context.sample_rate
        assert abs(len(audio)/rate - frame/FPS) < 1025/rate
        assert np.max(abs(audio)) < 1
        for c in chapters:
            clip = audio[round(c["start"]*rate):round(c["end"]*rate)]
            assert 0.005 < np.sqrt(np.mean(clip**2)) < 0.25
    print(f"{frame} frames, {len(captions)} caption cues, {len(chapters)} chapters, "
          f"peak {np.max(abs(audio)):.3f}, {path.stat().st_size} bytes")


if __name__ == "__main__":
    verify()
