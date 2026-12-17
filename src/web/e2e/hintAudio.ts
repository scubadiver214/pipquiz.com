import type { Page } from "@playwright/test";

export async function trackHintAudio(page: Page) {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    let count = 0;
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
