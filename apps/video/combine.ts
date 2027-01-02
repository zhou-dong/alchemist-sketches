// Joins the rendered scene videos into one file, in the order the scenes appear in scenes.json.
//
// Usage: npm run combine -w @alchemist/video [-- <output-name>]   (default output: out/full.mp4)
//
// Uses ffmpeg's concat demuxer. The video is copied (fast, lossless), which needs every scene rendered with the
// same settings (resolution, fps, codecs), which `npm run capture` does by default.
//
// The audio is re-encoded, not copied. Each scene's narration ends before its last frame, and a straight copy
// leaves those gaps as a single audio packet stretched over the whole gap, which breaks audio in some players
// (it cuts out until you seek). `aresample=async=1` fills each gap with real silence instead.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegPath from 'ffmpeg-static';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, 'out');

function main() {
    if (!ffmpegPath) throw new Error('ffmpeg-static did not provide a binary for this platform');

    const scenes: { id: string }[] = JSON.parse(readFileSync(join(HERE, 'scenes.json'), 'utf8'));
    const files = scenes.map((scene) => join(OUT_DIR, `${scene.id}.mp4`));

    const missing = files.filter((file) => !existsSync(file));
    if (missing.length > 0) {
        throw new Error(
            `Render these scenes first (npm run capture -w @alchemist/video -- <scene-id>):\n${missing.map((f) => `  ${f}`).join('\n')}`,
        );
    }

    const name = (process.argv[2] ?? 'full').replace(/\.mp4$/, '');
    const listFile = join(OUT_DIR, `${name}.concat.txt`);
    const outFile = join(OUT_DIR, `${name}.mp4`);

    // One `file '<path>'` line per video; single quotes inside a path are escaped for ffmpeg.
    writeFileSync(listFile, files.map((file) => `file '${file.replace(/'/g, `'\\''`)}'`).join('\n') + '\n');

    console.log(`Combining ${files.length} scenes:`);
    scenes.forEach((scene, i) => console.log(`  ${i + 1}. ${scene.id}`));

    const result = spawnSync(
        ffmpegPath,
        ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-c:v', 'copy', '-af', 'aresample=async=1:first_pts=0', '-c:a', 'aac', '-b:a', '192k', outFile],
        { stdio: 'inherit' },
    );
    if (result.status !== 0) throw new Error(`ffmpeg exited with code ${result.status}`);

    console.log(`Wrote ${outFile}`);
}

try {
    main();
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
}
