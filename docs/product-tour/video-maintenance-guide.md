# Rebuilding the PipQuiz tour

[Watch the v3 film](../../src/web/public/tour/v3/tour.mp4) · [Read the transcript](../../src/web/public/tour/v3/transcript.txt) · [Review the evidence](feature-inventory.md)

The shipped web app already contains the player and delivery files. Authoring is a separate local job. Run commands below from the repository root. Use a clean build directory and avoid rebuilding the web app underneath a running standalone server.

## Workstation

Tested with macOS arm64, Node 26, pnpm 11.18.0, npm 11, Python 3.13, .NET 10, Docker, Chrome and the repo’s Playwright. The authoring runner needs Python wheels for the packages in video/requirements.txt, native canvas support, shasum, curl and a working H.264 encoder. Use a few GB of free workspace for Python, browser, captures, models, renders and build tools, plus the Docker images. The CPU renderer limits the encoder to four threads. First setup downloads approximately 337 MiB of model data. No voice API, paid render service, mail provider or production access is needed.

~~~sh
(cd src/web && pnpm install --frozen-lockfile && pnpm build)
./video/setup.sh
./video/capture.sh
~~~

The web build supplies Quicksand. setup.sh installs isolated Python and npm tools and verifies the model and voice pack hashes. capture.sh runs the TourTests fixture in a disposable PostgreSQL database with a recording email sender. It writes video/work/fixture.json. Playwright drives the production Next build via two temporary loopback servers with fictional cookies and recorded responses. A Next standalone warning can appear when starting the programmatic capture server. Use the actual standalone image for delivery tests. A real browser profile, email address or session must never be supplied. Playwright uses the Chrome channel by default. Set PIPQUIZ_BROWSER to another installed Chromium channel if needed.

## Edit and render

Edit [chapter-manifest.json](chapter-manifest.json). Each cue contains a scene key, a short visual direction and the words Pip speaks. A screen key resolves to a screenshot and optional element bounds in capture.mjs. Multi-step transitions, the pencil rig, numerical diagrams and the end cards live in render.mjs and pip.mjs. Rerun capture after a UI change. Review the synthetic outputs under video/work/screens and confirm every line of the script against [the inventory](feature-inventory.md). Never substitute a real child’s activity.

~~~sh
cd video
.venv/bin/python narration.py
node render.mjs --proof
node render.mjs
.venv/bin/python assemble.py
.venv/bin/python verify.py
cd ..
shasum -a 256 -c docs/product-tour/checksums.sha256
(cd src/web && pnpm typecheck && pnpm lint && pnpm test && pnpm build)
~~~

Proof mode writes one sample per scene to work. Rendering welcome also creates the poster. Narration uses Kokoro af_heart at speed 0.88 and generates an original two-note cue with a three-note ending. Each spoken line has measured sample boundaries and a short pause. Captions longer than two lines get a proportional split. Check split points by ear. For a new voice or updated model, start with an empty authoring cache. Render on a consistent platform to minimize font and codec differences.

To refresh the Shape Shop and Pirate Math teaching screenshots from a previously generated synthetic fixture, run `node video/capture.mjs --teaching-only` from the repository root.

To rebuild a single chapter after a previous full render, keep the other chapter WAV, JSON and MP4 files in video/work. For example, after a change to the matching activity, run the following commands from video.

~~~sh
.venv/bin/python narration.py gameplay
node render.mjs --proof gameplay
node render.mjs gameplay
.venv/bin/python assemble.py
.venv/bin/python verify.py
~~~

Rebuild all affected chapters after common style, font, voice or fixture changes. The chapter IDs are welcome, games, gameplay, pip, rewards, progress, parents and closing. Changing the release version also requires rendering welcome to generate the new poster. Assembly uses the chapter frame counts to regenerate the public manifest, chapter markers, transcript, captions and lazy player metadata. It remuxes the encoded video, encodes the continuous voice track once, embeds chapters and optional English subtitles, enables fast start and updates checksums. Verification decodes the master and checks the cue text, timings, audio level, duration and delivery hashes.

## Acceptance and delivery

With a local stack as described in [src/README.md](../../src/README.md), run the following from src/web. Adjust the two local URLs to the values reported by Aspire. The standalone tour suite uses no API writes. The full family suite creates disposable local households and uses Mailpit. Allow time for the shared authentication quota to reset.

~~~sh
PIPQUIZ_WEB_URL=http://localhost:65117 pnpm exec playwright test --config e2e/playwright.config.ts tour.e2e.ts
PIPQUIZ_WEB_URL=http://localhost:65117 PIPQUIZ_MAIL_URL=http://localhost:65118 pnpm exec playwright test --config e2e/playwright.config.ts --timeout=200000
curl -fsS -D - -o /dev/null -H 'Range: bytes=0-255' http://localhost:65117/tour/v3/tour.mp4
~~~

Expect HTTP 206, video/mp4 and the first 256 bytes. Verify both menus, focus, playback with and without sound, transcript, captions over game turns, family links, phone rotation, Safari, screen reader navigation and a throttled network. Review the script, pronunciations, images and music before publishing. Confirm product and asset rights. [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) lists Apache 2.0 for the weights. [The ONNX distribution](https://github.com/thewh1teagle/kokoro-onnx) and [FFmpeg](https://www.ffmpeg.org/legal.html) are authoring tools only. The existing Pip artwork, Kidza theme and site fonts appear in rendered frames.

Always increment version before changing a published movie. The server caches /tour/{version}/{asset} for a year. Retain the previous web image and its matching assets. Archive intermediates privately if desired. Only the delivery directory and generated chapters.json belong in the web service. One complete v1 stream transfers about 23.8 MB before cache savings. A thousand complete uncached views would transfer roughly 24 GB.

After owner review, follow the [Railway web runbook](../../deploy/railway.md) and [release checks](../../src/RELEASE.md). Build src/web with its Dockerfile. Stage the web image with the complete directory, verify byte ranges and both user journeys on staging, then promote that same image after signoff. Record the exact commit, delivery hashes and reviewer. If playback or links fail, restore the previous web image and assets together. No database migration is involved.
