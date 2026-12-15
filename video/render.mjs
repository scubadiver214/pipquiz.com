// Fixed-step, offline animation. Usage: node render.mjs welcome [other chapter IDs]
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";
import { pencil } from "./pip.mjs";

process.chdir(import.meta.dirname);
const json = (file) => JSON.parse(readFileSync(file));
const source = json("../docs/product-tour/chapter-manifest.json");
const { width: W, height: H, fps } = source;
const targets = json("work/screens.json");
const output = "../src/web/public/tour/" + source.version;
mkdirSync(output, { recursive: true });
const ffmpeg = execFileSync(".venv/bin/python", ["-c", "import imageio_ffmpeg as f;print(f.get_ffmpeg_exe())"]).toString().trim();
const canvas = createCanvas(W, H);
const g = canvas.getContext("2d");
const fonts = "../src/web/.next/static/media/";
const latin = readdirSync(fonts).find((s) => s.includes("-s.p.") && /^[0-9a-f]{16}-/.test(s));
if (!latin || !GlobalFonts.registerFromPath(fonts + latin, "Quicksand") ||
    !GlobalFonts.registerFromPath("../src/web/src/fonts/walsheim/GTWalsheimPro-Bold.woff2", "Walsheim")) {
  throw Error("Build the web app first to make the site fonts available.");
}
const logo = await loadImage("../src/web/public/brand/pipquiz-main.png");
const ink = "#282049", violet = "#5943CC", peach = "#F15F25", gold = "#FFC544";
const clamp = (n) => Math.min(1, Math.max(0, n));
function ease(n) {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
}
function rect(x, y, w, h, r, color) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = color;
  g.fill();
}
function circle(x, y, r, color) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
}
function text(line, x, y, size, color = ink, align = "center", family = "Quicksand") {
  g.font = "700 " + size + "px " + family;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = color;
  g.fillText(line, x, y);
}
function star(x, y, size, angle, color) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.52 : size;
    g.lineTo(r * Math.sin(i * Math.PI / 5), -r * Math.cos(i * Math.PI / 5));
  }
  g.closePath();
  g.lineWidth = size * 0.15;
  g.lineJoin = "round";
  g.strokeStyle = color;
  g.fillStyle = color;
  g.fill();
  g.stroke();
  g.restore();
}

function paper(t) {
  const wash = g.createLinearGradient(0, 0, W, H);
  wash.addColorStop(0, "#FFF8E9");
  wash.addColorStop(0.6, "#FCF8FF");
  wash.addColorStop(1, "#ECE7FF");
  rect(0, 0, W, H, 0, wash);
  circle(40, H + 160, 388, "#FFE7C8");
  circle(W + 95, -110, 380, "#DED7FF");
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 4; j++) circle(1722 + 29 * i, 34 + j * 29, 4, "#BFB0FC");
  star(71, 356 + 9 * Math.sin(t), 23, t / 7, "#FCA173");
  star(1820, 850 + 9 * Math.cos(t), 34, -t / 7, "#B7A5FA");
  for (let x = -40; x < W + 90; x += 144) circle(x, 1048, 113, "#FFFFFF");
  rect(0, 1048, W, 32, 0, "white");
}

function chapterLabel(index) {
  const title = source.chapters[index].title;
  g.font = "700 34px Walsheim";
  const w = g.measureText(title).width + 173;
  rect(84, 55, w, 74, 37, "#E8E1FF");
  rect(84, 55, 105, 74, 37, violet);
  text("0" + (index + 1), 136, 92, 35, "white", "center", "Walsheim");
  text(title, 218, 92, 34, "#483598", "left", "Walsheim");
}

function caption(line, x, y, width, size) {
  g.font = "700 " + size + "px Quicksand";
  const lines = [""];
  for (const word of line.split(" ")) {
    const next = (lines.at(-1) + " " + word).trim();
    if (g.measureText(next).width > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  lines.forEach((s, i) => text(s, x, y + (i - (lines.length - 1) / 2) * size * 1.09, size));
}

function spotlight(bounds, x, y, w, h, u) {
  if (!bounds || u < 0.12) return;
  const [left, top, width, height] = bounds;
  const a = x + left * w, b = y + top * h, sw = width * w, sh = height * h;
  const arrival = ease((u - 0.12) * 3);
  const hit = ease((u - 0.53) * 6);
  const tx = a + sw * 0.82 + 70 * (1 - arrival);
  const ty = b + sh * 0.78 + 52 * (1 - arrival);
  g.save();
  g.globalAlpha = arrival;
  g.beginPath();
  g.roundRect(a - 7, b - 7, sw + 14, sh + 14, Math.min(sh * 0.5 + 7, 32));
  g.lineWidth = 6;
  g.strokeStyle = peach;
  g.stroke();
  if (hit > 0 && hit < 1) circle(tx, ty, 8 + hit * 43, "rgba(241,95,37,0.24)");
  g.translate(tx, ty);
  const press = 1 - 0.18 * Math.sin(hit * Math.PI);
  g.scale(press, press);
  g.beginPath();
  for (const [px, py] of [[0,0],[8,57],[22,43],[35,67],[48,60],[34,37],[54,34]]) g.lineTo(px,py);
  g.closePath();
  g.lineJoin = "round";
  g.strokeStyle = "white";
  g.lineWidth = 7;
  g.stroke();
  g.fillStyle = ink;
  g.fill();
  g.restore();
}

function diagram(t, kind) {
  const count = { two: 13, four: 16, five: 15 }[kind];
  if (count) {
    const start = 474 - 3 * 70;
    for (let i = 0; i < count; i++) {
      const x = start + 140 * (i % 4);
      const arrive = ease((t - 0.05 - 0.5 * i / count) * 6);
      const y = 330 + 134 * Math.floor(i / 4) - 30 * arrive;
      circle(x, y, 57, "#D88B26");
      circle(x, y, 51, gold);
      circle(x, y, 40, "#FFE585");
      if (arrive) text(String(i+1), x, y, 55 * arrive);
    }
  } else if (kind === "habits") {
    const fraction = ease((t - 0.3) * 2);
    g.lineWidth = 25;
    g.lineCap = "round";
    g.strokeStyle = "#EAE1FF";
    g.beginPath();
    g.arc(465,557,160,0,2*Math.PI);
    g.stroke();
    g.strokeStyle = violet;
    g.beginPath();
    g.arc(465,557,160,-Math.PI/2,-Math.PI/2+2*Math.PI*6/7*fraction);
    g.stroke();
    text(t < 0.64 ? "6 / 7" : "86%",465,557,92);
  } else if (kind === "corners") {
    const points = [[480,380],[322,655],[638,655]];
    g.beginPath();
    for (const [x,y] of points) g.lineTo(x,y);
    g.closePath();
    g.fillStyle = "#676F82";
    g.fill();
    for (let i = 0; i < 3; i++) {
      const r = ease((t - 0.44 - i * 0.107) * 18);
      if (r) {
        circle(...points[i], 40 * r, gold);
        text(String(i+1), ...points[i], 42 * r);
      }
    }
  } else {
    const count = 4;
    for (let i = 0; i < count; i++) {
      const e = ease((t - (i < 2 ? 0.07 : 0.37) - 0.08 * (i % 2)) * 5);
      const x = 1150 + (i % 2) * 280, y = 350 + Math.floor(i / 2) * 245;
      star(x,y + 38 * (1-e),86 * e + 0.001, (1-e) * 0.4, gold);
    }
    if (t > 0.7) text("2 + 2 = 4", 1290, 796, 87, ink);
  }
}

const sequences = {
  pattern: [["pattern", 0.45], ["placed", 1]],
  enable: [["off", 0.3], ["enable", 1]],
  save: [["profiles", 0.4], ["save", 1]],
  select: [["select", 0.58], ["selected", 1]],
  ask: [["ask", 0.49], ["offer", 1]],
  demo: [["demo", 0.3], ["step", 0.57], ["try", 1]],
  break: [["break", 0.42], ["paused", 1]],
};
function choose(scene, u) {
  let start = 0;
  for (const [name, end] of sequences[scene] || [[scene, 1]]) {
    if (u <= end) return [name, (u - start) / (end - start)];
    start = end;
  }
}
const pictures = new Map();
async function screen(name) {
  if (!pictures.has(name)) pictures.set(name, await loadImage("work/screens/" + name + ".png"));
  return pictures.get(name);
}
function mount(image, name, center, maxWidth, maxHeight, progress, top) {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  const w = image.width * scale, h = image.height * scale;
  const x = Math.round(center - w / 2), y = Math.round(top - h / 2);
  g.save();
  g.shadowColor = "#44398724";
  g.shadowBlur = 32;
  g.shadowOffsetY = 15;
  rect(x-24, y-24, w+48, h+48, 42, "#FFFFFF");
  g.restore();
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 20);
  g.clip();
  g.drawImage(image, x, y, w, h);
  g.restore();
  spotlight(targets[name], x, y, w, h, progress);
}

async function paint(index, cue, frame, level, poster = false) {
  const { heading, scene } = cue;
  const local = frame - cue.frame;
  const t = local / fps, time = frame / fps, u = local / cue.frames;
  paper(time);
  const bookend = scene === "hello" || scene === "bye";
  const action = bookend ? "wave" : local < 2 * fps && cue.frame === 0 ? "point" : "rest";
  const pip = await pencil(t, level, action);
  const bob = Math.sin(time * 2.4) * 7;
  if (bookend) {
    const intro = ease(t * 1.6);
    circle(510, 492, 333, "#E1D8FF");
    star(238, 216, 50, 0.25, gold);
    star(764, 677, 28, -0.4, violet);
    g.drawImage(pip, 130 - (1 - intro) * 500, 97 + bob, 755, 755);
    rect(858, 230, 884, 320, 80, "white");
    g.drawImage(logo, 908, 266 - 20 * (1 - intro), 784, 261);
    text(poster ? "Take a tour with Pip" : heading, 1300, 682 + 18 * (1-intro), 78);
    rect(1180, 763, 240, 12, 6, peach);
    return;
  }

  chapterLabel(index);
  if (scene === "total") {
    caption(heading, 492, 275, 720, 82);
    g.drawImage(pip, 220, 305 + bob, 530, 530);
    diagram(u, scene);
    return;
  }
  const [name, part] = choose(scene, u);
  const image = await screen(name);
  const wide = image.width / image.height > 1.4;
  const offset = 16 * (1 - ease(t * 2.7));
  if (wide) {
    text(heading, 960, 210 + offset, 66);
    g.drawImage(pip, 22, 414 + bob, 385, 385);
    mount(image, name, 1100, 1320, 556, part, 574);
    const info = {
      filters: "Alex  ·  Last 30 days", stats: "3 in Shape Shop  +  3 in Pirate Math",
      today: "Choose either one", studio: "24 stars  +  Math, Memory and Kindness",
      weekly: "Optional  ·  Off by default", badge: "2 stars for shapes  +  2 for math",
      enable: "Day   •   Time   •   Time zone", profiles: "Choose who to include",
    }[name];
    if (info && image.width / image.height > 3.6) {
      text(info, 1100, 804 + 12 * (1 - ease(t)), 46, violet);
    }
  } else {
    caption(heading, 469, 262 + offset, 705, 72);
    if (["corners", "two", "four", "five", "habits"].includes(scene)) diagram(u, scene);
    else g.drawImage(pip, 202, 324 + bob, 527, 527);
    mount(image, name, 1325, 895, 731, part, 468);
  }
}

async function render(index, proof) {
  const { id } = source.chapters[index];
  const cues = json("work/" + id + ".json");
  const speech = execFileSync(ffmpeg, ["-loglevel","error","-i","work/"+id+".wav","-ar","3000","-f","s16le","-"],
    { maxBuffer: 1024 * 1024 });
  if (id === "welcome") {
    await paint(index, cues[0], fps, 2, true);
    writeFileSync(output + "/poster.jpg", canvas.toBuffer("image/jpeg", 91));
  }
  let encoder;
  if (!proof) {
    encoder = spawn(ffmpeg, ["-hide_banner","-loglevel","error","-y","-f","rawvideo","-pix_fmt","rgba",
      "-s", W+"x"+H, "-r", String(fps),"-i","pipe:0","-an","-pix_fmt","yuv420p","-c:v","libx264",
      "-threads","4","-crf","19","-preset","veryfast","-g",String(fps*2),"-video_track_timescale","90000",
      "work/"+id+".mp4"], { stdio: ["pipe","ignore","inherit"] });
  }
  for (const cue of cues) {
    for (let i = 0; i < cue.frames; i++) {
      if (proof && i !== Math.floor(cue.frames * 0.65)) continue;
      const f = cue.frame + i;
      const perFrame = 3000 / fps;
      const samples = new Int16Array(speech.buffer, speech.byteOffset + f * perFrame * 2, perFrame);
      const energy = Math.sqrt(samples.reduce((sum, n) => sum + n*n, 0) / samples.length);
      await paint(index, cue, f, Math.min(3, Math.round(energy / 920)));
      if (proof) writeFileSync("work/" + cue.scene + ".jpg", canvas.toBuffer("image/jpeg", 90));
      else if (!encoder.stdin.write(canvas.data())) await once(encoder.stdin, "drain");
    }
  }
  if (encoder) {
    const done = once(encoder, "close");
    encoder.stdin.end();
    if ((await done)[0]) throw Error("Failed to encode " + id);
  }
  console.log(id, "ready");
  pictures.clear();
}
const args = process.argv.slice(2);
const ids = args.filter((a) => a !== "--proof");
for (const id of ids) {
  if (!source.chapters.some(c => c.id === id)) throw Error("Unknown chapter " + id);
}
for (const [index, chapter] of source.chapters.entries())
  if (!ids.length || ids.includes(chapter.id)) await render(index, args.includes("--proof"));
