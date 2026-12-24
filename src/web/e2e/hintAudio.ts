import type { Page } from "@playwright/test";

export async function trackHintAudio(page: Page) {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    const play = HTMLMediaElement.prototype.play;
    let count = 0;
    HTMLMediaElement.prototype.play = function () {
      const cue = [this.src, this.currentTime].join("/");
      this.addEventListener("playing", () => {
        document.body.dataset.lastCue = cue;
        document.body.dataset.hintsPlayed = String(++count);
      }, { once: true });
      return play.call(this);
    };
    AudioBufferSourceNode.prototype.start = function (time, offset, duration) {
      start.call(this, time, offset, duration);
      if (duration && this.context.state === "running" && this.buffer) {
        const rate = this.buffer.sampleRate;
        const samples = this.buffer.getChannelData(0).subarray(
          Math.floor((offset ?? 0) * rate), Math.floor(((offset ?? 0) + duration) * rate),
        );
        if (samples.some(sample => Math.abs(sample) > 0.04)) {
          document.body.dataset.lastCue = [offset, duration, this.buffer.duration].join("/");
          document.body.dataset.hintsPlayed = String(++count);
        }
      }
    };
  });
}


export async function trackCelebrationAudio(page: Page) {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    let count = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      const clip = this.buffer;
      if (!clip || this.context.state !== "running" || args.length ||
          clip.duration < 0.6 || clip.duration > 1.6 ||
          !document.querySelector("dialog[data-correct-celebration][open]")) return;
      let peak = 0;
      let energy = 0;
      for (const sample of clip.getChannelData(0)) {
        peak = Math.max(peak, Math.abs(sample));
        energy += sample * sample;
      }
      if (peak > 0.035) {
        document.body.dataset.celebrationSounds = String(++count);
        document.body.dataset.celebrationPeak = String(peak);
        document.body.dataset.celebrationVariant = [clip.duration.toFixed(3), peak.toFixed(4), energy.toFixed(3)].join("/");
      }
    };
  });
}
