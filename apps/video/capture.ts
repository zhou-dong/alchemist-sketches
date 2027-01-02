// Renders a scene page to an MP4 with narration: opens it in headless Chromium with ?capture=1,
// seeks the GSAP timeline frame by frame, screenshots each frame and pipes it to ffmpeg.
// See README.md in this folder.
//
// Usage: npm run capture -w @alchemist/video -- <scene-id> [--fps 30] [--width 1920] [--height 1080]
//                                                [--start N] [--max-seconds N] [--no-build] [--no-audio]

import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import ffmpegPath from 'ffmpeg-static';
import { STEP_GAP_SECONDS, buildNarrationTrack, synthesizeSteps, type StepAudio } from './audio.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}`;
// Interactive controls in the web app carry `data-capture-hide`; they cannot be clicked in a video.
const HIDE_CSS = '[data-capture-hide] { display: none !important; }';

/** `offsetY`: pixels to move the animation stage down in the video, to balance the empty space left by hidden controls. */
interface SceneEntry { id: string; path: string; offsetY?: number }
interface CaptureApi {
    duration: number;
    seek: (t: number) => void;
    narration?: Record<number, string>;
    narrationStarts?: Record<number, number>;
}

function parseArgs(argv: string[]) {
    const opts = { sceneId: '', fps: 30, width: 1920, height: 1080, startSeconds: 0, maxSeconds: Infinity, build: true, audio: true };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--fps') opts.fps = Number(argv[++i]);
        else if (a === '--width') opts.width = Number(argv[++i]);
        else if (a === '--height') opts.height = Number(argv[++i]);
        else if (a === '--start') opts.startSeconds = Number(argv[++i]);
        else if (a === '--max-seconds') opts.maxSeconds = Number(argv[++i]);
        else if (a === '--no-build') opts.build = false;
        else if (a === '--no-audio') opts.audio = false;
        else if (!a.startsWith('--')) opts.sceneId = a;
    }
    return opts;
}

async function waitForServer(url: string, timeoutMs = 30000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            if ((await fetch(url)).ok) return;
        } catch { /* not up yet */ }
        await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`Preview server did not start at ${url}`);
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const scenes: SceneEntry[] = JSON.parse(readFileSync(join(HERE, 'scenes.json'), 'utf8'));
    const scene = scenes.find((s) => s.id === opts.sceneId);
    if (!scene) {
        console.error(`Unknown scene "${opts.sceneId}". Available: ${scenes.map((s) => s.id).join(', ')}`);
        process.exit(1);
    }
    if (!ffmpegPath) throw new Error('ffmpeg-static did not provide a binary for this platform');

    if (opts.build) {
        console.log('Building web app...');
        const built = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
        if (built.status !== 0) throw new Error('Web build failed');
    }

    const outDir = join(HERE, 'out');
    mkdirSync(outDir, { recursive: true });
    const outFile = join(outDir, `${scene.id}.mp4`);

    let server: ChildProcess | undefined;
    let ffmpeg: ChildProcess | undefined;
    const browser = await chromium.launch({
        // Software WebGL so headless Chromium can render the Three.js scene.
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });

    try {
        server = spawn('npm', ['run', 'preview', '-w', '@alchemist/web', '--', '--port', String(PORT), '--strictPort'], {
            cwd: ROOT,
            stdio: 'ignore',
        });
        await waitForServer(BASE_URL);

        const openScene = async (stepSlots?: Record<number, number>) => {
            const p = await browser.newPage({ viewport: { width: opts.width, height: opts.height } });
            p.on('pageerror', (e) => console.error('[page error]', e.message));
            // Real narration lengths (seconds per step), read by the page before its timeline is built.
            if (stepSlots) await p.addInitScript((slots) => { (window as unknown as { __narrationDurations: unknown }).__narrationDurations = slots; }, stepSlots);
            const url = new URL(scene.path, BASE_URL);
            url.searchParams.set('capture', '1');
            await p.goto(url.toString());
            await p.waitForFunction(() => Boolean((window as unknown as { __capture?: CaptureApi }).__capture), undefined, {
                timeout: 30000,
            });
            await p.addStyleTag({ content: HIDE_CSS });
            if (scene.offsetY) await p.addStyleTag({ content: `[data-capture-stage] { translate: 0 ${scene.offsetY}px; }` });
            return p;
        };

        // Pass 1 (audio only): read the narration text, synthesize it, and measure real durations.
        let stepAudio: StepAudio[] = [];
        let slots: Record<number, number> | undefined;
        if (opts.audio) {
            const probe = await openScene();
            const narration = await probe.evaluate(() => (window as unknown as { __capture: CaptureApi }).__capture.narration);
            await probe.close();
            if (narration) {
                console.log('Synthesizing narration...');
                stepAudio = synthesizeSteps(narration, join(outDir, 'audio-cache'));
                slots = Object.fromEntries(stepAudio.map((a) => [a.step, a.duration + STEP_GAP_SECONDS]));
            } else {
                console.warn('This page does not expose narration; rendering without audio.');
            }
        }

        // Pass 2: the page builds its timeline from the real narration lengths.
        const page = await openScene(slots);
        const info = await page.evaluate(() => {
            const c = (window as unknown as { __capture: CaptureApi }).__capture;
            return { duration: c.duration, starts: c.narrationStarts };
        });
        const duration = info.duration;
        const seconds = Math.min(duration - opts.startSeconds, opts.maxSeconds);
        const frames = Math.ceil(seconds * opts.fps);
        console.log(`Scene "${scene.id}": ${duration.toFixed(1)}s timeline, rendering ${frames} frames from ${opts.startSeconds}s at ${opts.fps} fps`);

        let audioArgs: string[] = [];
        if (stepAudio.length && info.starts) {
            const narrationFile = join(outDir, `${scene.id}.narration.wav`);
            buildNarrationTrack(stepAudio, info.starts, narrationFile);
            for (const a of stepAudio) console.log(`  step ${a.step}: starts ${info.starts[a.step].toFixed(2)}s, speech ${a.duration.toFixed(2)}s`);
            // -ss/-t keep the audio aligned when only part of the scene is rendered.
            audioArgs = ['-ss', String(opts.startSeconds), '-t', String(seconds), '-i', narrationFile, '-c:a', 'aac', '-b:a', '192k'];
        }

        ffmpeg = spawn(
            ffmpegPath,
            [
                '-y', '-loglevel', 'error',
                '-f', 'image2pipe', '-framerate', String(opts.fps), '-i', '-',
                ...audioArgs,
                '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                outFile,
            ],
            { stdio: ['pipe', 'inherit', 'inherit'] },
        );
        const ffmpegDone = new Promise<void>((res, rej) => {
            ffmpeg!.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited with code ${code}`))));
        });

        for (let i = 0; i < frames; i++) {
            // After seeking, let the page settle for a frame: React and MUI transitions (even with a 0 timeout)
            // finish on a timer, so a screenshot taken right away can still show the previous state.
            await page.evaluate(async (t) => {
                (window as unknown as { __capture: CaptureApi }).__capture.seek(t);
                await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
            }, opts.startSeconds + i / opts.fps);
            const png = await page.screenshot({ type: 'png' });
            if (!ffmpeg.stdin!.write(png)) await new Promise((r) => ffmpeg!.stdin!.once('drain', r));
            if (i % opts.fps === 0) process.stdout.write(`\r  frame ${i}/${frames}`);
        }
        process.stdout.write(`\r  frame ${frames}/${frames}\n`);

        ffmpeg.stdin!.end();
        await ffmpegDone;
        console.log(`Wrote ${outFile}`);
    } finally {
        await browser.close();
        server?.kill();
        if (ffmpeg && ffmpeg.exitCode === null) ffmpeg.kill();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
