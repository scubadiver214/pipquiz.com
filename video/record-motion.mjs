// Run with pnpm demo:motion already listening on loopback. Only the synthetic
// page and its media elements are recorded. No microphone or desktop capture.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

process.chdir(import.meta.dirname);
const { chromium } = createRequire(resolve("../src/web/package.json"))("@playwright/test");
const browser = await chromium.launch({ channel: "chrome" });

async function record(name, width, height) {
  const size = { width, height };
  const page = await browser.newPage({ viewport: size, recordVideo: { dir: "work", size } });
  const video = page.video();
  page.on("pageerror", e => console.error(e));
  await page.goto("http://127.0.0.1:5188/");
  await page.locator("[data-motion=peek]").waitFor();
  await page.evaluate(async () => {
    const context = new AudioContext();
    await context.resume();
    const bus = context.createMediaStreamDestination();
    const recorder = new MediaRecorder(bus.stream);
    const buffers = [];
    recorder.ondataavailable = e => buffers.push(e.data);
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      context.createMediaElementSource(this).connect(bus);
      return play.call(this);
    };
    recorder.start();
    window.finishAudio = () => new Promise(resolve => {
      recorder.onstop = () => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.readAsDataURL(new Blob(buffers));
      };
      recorder.stop();
    });
  });
  const click = text => page.getByRole("button", { name: text, exact: true }).click();
  await page.waitForTimeout(1000);
  await click("A");
  await page.locator("[data-motion=predict]").waitFor();
  await page.waitForTimeout(1400);
  await click("No");
  await page.locator("[data-motion=peek]").waitFor();
  await page.waitForTimeout(1000);
  await click("B");
  await page.locator("[data-motion=peek]").waitFor();
  await page.waitForTimeout(700);
  const audio = await page.evaluate(() => window.finishAudio());
  await page.close();
  const path = "work/motion-" + name;
  writeFileSync(path + ".audio.webm", Buffer.from(audio, "base64"));
  await video.saveAs(path + ".webm");
  await video.delete();
  execFileSync(".venv/bin/python", ["-c", `
import av, imageio_ffmpeg, subprocess, sys
path = sys.argv[1]
def duration(file):
    with av.open(file) as source:
        return max(float(p.pts * p.time_base) for p in source.demux() if p.pts is not None)
video, audio = path + ".webm", path + ".audio.webm"
delay = duration(video) - duration(audio)
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-y", "-i", video,
                "-itsoffset", str(delay), "-i", audio, "-c:v", "libx264", "-crf", "17",
                "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", path + ".mp4"], check=True)
`, path], { stdio: "inherit" });
  console.log(path + ".mp4");
}

try {
  await Promise.all([record("phone", 390, 844), record("desktop", 1280, 800)]);
} finally {
  await browser.close();
}
