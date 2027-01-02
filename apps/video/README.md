# @alchemist/video

Renders a lesson page of the web app to an MP4 with narration. The pages are Three.js + GSAP
animations, so the tool drives the real page in headless Chromium (Playwright) one frame at a time
instead of recording it in real time.

```
web page (?capture=1)  ──seek(t)──▶  screenshot  ──▶  ffmpeg  ──▶  out/<scene>.mp4
        ▲                                                ▲
        └── narration text ──▶ speech clips ──▶ one mixed audio track
```

## Quick start

One-time setup (from the repo root):

```bash
npm install
npx playwright install chromium
```

Render a scene:

```bash
npm run capture -w @alchemist/video -- kmv-union
```

The result is `apps/video/out/kmv-union.mp4`. A full scene takes a few minutes: frames are
captured with software WebGL, and the web app is rebuilt first.

## Requirements

- **Node** as for the rest of the repo, plus `npm install`.
- **Chromium for Playwright** (`npx playwright install chromium`, about 100 MB, stored outside the repo).
- **ffmpeg** comes from the `ffmpeg-static` npm package. Nothing needs to be installed system-wide.
- **Narration needs macOS.** Speech is generated with the built-in `say` command. Use `--no-audio`
  on other systems to render silent video.

## Options

| Option | Default | Meaning |
|---|---|---|
| `<scene-id>` | required | A scene `id` from [scenes.json](scenes.json) |
| `--fps N` | 30 | Frames per second |
| `--width N` / `--height N` | 1920 / 1080 | Browser viewport and video size |
| `--start N` | 0 | Start at N seconds of the timeline (for previewing part of a scene) |
| `--max-seconds N` | whole scene | Render at most N seconds |
| `--no-build` | build first | Skip `npm run build`; use the existing `apps/web/dist` |
| `--no-audio` | audio on | Skip speech synthesis and render silent video |

Environment variable: `VIDEO_TTS_VOICE` picks a macOS voice, for example
`VIDEO_TTS_VOICE="Daniel" npm run capture -w @alchemist/video -- kmv-union`.
List installed voices with `say -v '?'`. Downloading an Enhanced or Premium voice in
System Settings, then Accessibility, then Spoken Content sounds noticeably better.

Quick preview of a short section without audio:

```bash
npm run capture -w @alchemist/video -- kmv-union --no-build --no-audio --fps 10 --start 20 --max-seconds 5
```

> Every render writes to `out/<scene-id>.mp4`, including partial test renders. A short preview
> overwrites your last full render of the same scene.

## Combining scenes into one video

Once the scenes you want are rendered, join them:

```bash
npm run combine -w @alchemist/video
```

This writes `out/full.mp4`. The order is the order of the entries in [scenes.json](scenes.json), so
reorder that file to reorder the video. An optional argument sets the output name
(`-- my-cut` writes `out/my-cut.mp4`). The command stops and lists any scene that has not been
rendered yet. The video is copied without re-encoding, so it is fast and lossless, but it needs every scene
rendered with the same options (resolution, fps). The audio is re-encoded so that the silence at the end
of each scene becomes real silence; copying it instead leaves stretched audio packets at the joins, and some
players then cut the audio out until you seek. Re-run it after re-rendering any scene.

## Output

Everything is in `apps/video/out/` (git-ignored):

- `<scene-id>.mp4`: the finished video.
- `full.mp4`: all scenes joined (from `npm run combine`).
- `<scene-id>.narration.wav`: the mixed narration track (also muxed into the MP4).
- `audio-cache/`: one WAV per narration step, keyed by a hash of the text and voice. Unchanged
  steps are not regenerated. Delete the folder to force new speech.

## How it works

1. **Capture mode.** The page is opened with `?capture=1`. The scene page calls
   `registerCapture(timeline, renderOnce, { narration, narrationStarts })`
   ([theta-sketch/src/utils/capture.ts](../../packages/theta-sketch/src/utils/capture.ts)), which publishes
   `window.__capture = { duration, seek(t), narration, narrationStarts }`. Without `?capture=1`
   that call does nothing.
2. **Seeking, not playing.** `seek(t)` pauses the GSAP timeline, sets it to exactly `t` seconds
   with callbacks suppressed (no speech, no React state updates), pins the CSS keyframe animations
   (background orbs and particles) to the same time, and draws one Three.js frame. Because frames
   come from a time value, not a clock, output does not depend on machine speed.
3. **Two passes for audio** ([capture.ts](capture.ts), [audio.ts](audio.ts)):
   - Pass 1 loads the page, reads `__capture.narration`, synthesizes each step with `say`,
     and measures each clip's real length.
   - Pass 2 reloads the page with `window.__narrationDurations` injected, so the timeline is built
     from real speech lengths (plus a 0.6 s gap per step). It reads `narrationStarts`, places each
     clip at its start time, mixes one WAV, and encodes it with the frames.
4. **Frames to video.** Each screenshot is piped straight into ffmpeg (`image2pipe`); no frame files
   are written.
5. **Hiding controls and balancing the frame.** Elements tagged `data-capture-hide` are hidden by one
   CSS rule that the video tool injects ([capture.ts](capture.ts), `HIDE_CSS`). The element tagged
   `data-capture-stage` (the page header and the div that holds the Three.js canvases) are moved down
   together by the scene's `offsetY` pixels, using the CSS `translate` property so the header's own
   `transform` is not overridden. The title and animation end up centered once the player is gone. The web app has no
   capture-specific rendering logic; it only carries these two labels.

## Files

| File | Role |
|---|---|
| [capture.ts](capture.ts) | CLI: build and serve the web app, drive Playwright, run ffmpeg |
| [audio.ts](audio.ts) | Speech (`say`), clip durations, mixing into one track |
| [combine.ts](combine.ts) | CLI: join the rendered scenes, in `scenes.json` order, into one MP4 |
| [scenes.json](scenes.json) | Scenes that can be rendered: `id`, page `path`, optional `offsetY` |

## Adding another scene

1. **Register the page's timeline.** In the scene's component, after the timeline is built, call
   `registerCapture` and call its cleanup in the effect's cleanup. See
   [KmvUnion.tsx](../../packages/theta-sketch/src/pages/kmv-set-operations/KmvUnion.tsx) for the pattern:

   ```ts
   const unregisterCapture = registerCapture(nextTimeline, animationController.renderAnimationOnce, {
       narration: NARRATION,          // step index -> spoken text
       narrationStarts: NARRATION_START, // from calculateStepTimings(NARRATION)
   });
   // ...and inside the effect cleanup: unregisterCapture();
   ```

   The narration timings must come from `calculateStepTimings`, which uses the real speech lengths
   the video tool injects.
2. **Tag controls that should not appear** (buttons, players) with `data-capture-hide`, and the
   page header and the div that holds the canvases with `data-capture-stage`.
3. **Add the scene** to [scenes.json](scenes.json): `{ "id": "...", "path": "/route/of/the/page", "offsetY": 170 }`.
4. **Render it** and check a few frames with `--start`, including one from the end of the scene where
   everything is on screen. Adjust `offsetY` until the animation has about equal space above and below it
   (170 works for `kmv-union`, with the header included; other layouts need their own value).

## Known limits

- Narration uses macOS `say`, which sounds robotic and can mispronounce math terms. The speech
  function in [audio.ts](audio.ts) (`synthesize`) is the single place to swap in another voice service.
- The left step menu, the progress badge and the page title are part of the page and appear in the video.
- The particle layout is random per page load, so two renders of the same scene differ slightly there.
- Older pages (`kmv`, `kse`, `OrderStatistics`) build their timeline at import time and need a
  different hook-up than the set-operation pages.
- Rendering uses software WebGL (SwiftShader), which is slow compared with a real GPU.

## Troubleshooting

- **`Unknown scene`**: the id is not in [scenes.json](scenes.json).
- **Timeout waiting for `__capture`**: the page never called `registerCapture`, or the route in
  `scenes.json` is wrong. Open `<path>?capture=1` in a browser and run `window.__capture` in the console.
- **Port 4173 in use**: the tool serves the build with `vite preview --strictPort`. Stop the other process.
- **Blank or black frames**: rebuild (omit `--no-build`); the tool serves `apps/web/dist`.
- **To inspect a moment by hand**: open a scene page with `?capture=1`, then run
  `__capture.seek(40)` in the browser console.
