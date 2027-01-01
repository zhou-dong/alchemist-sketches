// Narration audio for apps/video: text -> speech clips (macOS `say`), measured durations,
// and one mixed narration track with each clip placed at its step's start time.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import ffmpegPath from 'ffmpeg-static';

/** Silence added after each spoken step so narration does not run straight into the next one. */
export const STEP_GAP_SECONDS = 0.6;

export interface StepAudio {
    step: number;
    file: string;
    /** Spoken length in seconds. */
    duration: number;
}

function ffmpeg(args: string[], input?: string): string {
    if (!ffmpegPath) throw new Error('ffmpeg-static did not provide a binary for this platform');
    const result = spawnSync(ffmpegPath, args, { encoding: 'utf8', input });
    // `ffmpeg -i file` with no output exits non-zero but prints stream info on stderr; callers that need
    // success check the file themselves.
    return result.stderr;
}

function audioDuration(file: string): number {
    const info = ffmpeg(['-i', file]);
    const m = /Duration:\s*(\d+):(\d+):(\d+\.\d+)/.exec(info);
    if (!m) throw new Error(`Could not read duration of ${file}`);
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/** One text -> one 44.1 kHz mono WAV, cached by text + voice so unchanged steps are not regenerated. */
function synthesize(text: string, cacheDir: string, voice: string | undefined): string {
    const key = createHash('md5').update(`${voice ?? 'default'}\n${text}`).digest('hex');
    const wav = join(cacheDir, `${key}.wav`);
    if (existsSync(wav)) return wav;

    if (process.platform !== 'darwin') {
        throw new Error('Speech synthesis currently uses macOS `say`. Add another provider in apps/video/audio.ts to run elsewhere.');
    }
    const aiff = join(cacheDir, `${key}.aiff`);
    const sayArgs = ['-o', aiff, '-f', '-', ...(voice ? ['-v', voice] : [])];
    const said = spawnSync('say', sayArgs, { input: text, encoding: 'utf8' });
    if (said.status !== 0) throw new Error(`say failed: ${said.stderr}`);

    const tmp = `${wav}.tmp.wav`;
    ffmpeg(['-y', '-loglevel', 'error', '-i', aiff, '-ar', '44100', '-ac', '1', tmp]);
    renameSync(tmp, wav);
    rmSync(aiff, { force: true });
    return wav;
}

export function synthesizeSteps(narration: Record<number, string>, cacheDir: string, voice = process.env.VIDEO_TTS_VOICE): StepAudio[] {
    mkdirSync(cacheDir, { recursive: true });
    return Object.entries(narration)
        .map(([key, text]) => ({ step: Number(key), text }))
        .sort((a, b) => a.step - b.step)
        .map(({ step, text }) => {
            const file = synthesize(text, cacheDir, voice);
            return { step, file, duration: audioDuration(file) };
        });
}

/** Places each clip at `starts[step]` seconds and mixes them into a single WAV. */
export function buildNarrationTrack(steps: StepAudio[], starts: Record<number, number>, outFile: string): void {
    const inputs = steps.flatMap((s) => ['-i', s.file]);
    const delays = steps.map((s, i) => {
        const ms = Math.round((starts[s.step] ?? 0) * 1000);
        return `[${i}:a]adelay=${ms}:all=1[a${i}]`;
    });
    const mix = `${steps.map((_, i) => `[a${i}]`).join('')}amix=inputs=${steps.length}:normalize=0:duration=longest[out]`;
    ffmpeg(['-y', '-loglevel', 'error', ...inputs, '-filter_complex', [...delays, mix].join(';'), '-map', '[out]', outFile]);
    if (!existsSync(outFile)) throw new Error('Failed to build the narration track');
}
