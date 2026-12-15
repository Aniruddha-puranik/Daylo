/**
 * Generates the meditation narration with Kokoro, an open-source neural voice (Apache-2.0) that runs on this machine.
 *
 *   cd scripts/voice && npm install && npm run generate            # all lines, default voice
 *   npm run generate -- --voice bf_emma --speed 0.88               # a different voice (regenerates everything)
 *   npm run generate -- --samples ../../voice-samples              # one line in several voices, to compare
 *
 * Writes public/voice/<clip>.mp3 and src/lib/voice-manifest.json. Needs ffmpeg on PATH. Lines whose audio already
 * exists for the same voice and speed are skipped, so editing one script line only renders that line.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KokoroTTS } from 'kokoro-js';
import { clipId } from '../../src/lib/clip-id.ts';
import { MEDITATIONS } from '../../src/lib/meditation.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'public/voice');
const MANIFEST = join(ROOT, 'src/lib/voice-manifest.json');

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};
const voice = option('voice', 'af_heart');
const speed = Number(option('speed', '0.88'));
const samplesDir = option('samples', null);

// Gentle clean-up: trim rumble, soften the very start and end of each clip, and even out loudness.
const FILTERS = [
  'highpass=f=60',
  'afade=t=in:d=0.02',
  'areverse',
  'afade=t=in:d=0.12',
  'areverse',
  'loudnorm=I=-19:TP=-2:LRA=7',
].join(',');

function encode(wavPath, mp3Path) {
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    wavPath,
    '-af',
    FILTERS,
    '-ac',
    '1',
    '-ar',
    '24000',
    '-b:a',
    '64k',
    mp3Path,
  ]);
}

function duration(mp3Path) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3Path]);
  return Math.round(Number(out.toString().trim()) * 100) / 100;
}

console.log('Loading Kokoro (first run downloads the model, about 90 MB)…');
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
const work = join(tmpdir(), 'daylo-voice');
mkdirSync(work, { recursive: true });

if (samplesDir) {
  const dir = resolve(samplesDir);
  mkdirSync(dir, { recursive: true });
  const line = "Take a deep breath in. And slowly let it go. There's nothing you need to do right now.";
  for (const name of ['af_heart', 'af_bella', 'af_nicole', 'bf_emma', 'am_michael', 'bm_george']) {
    const wav = join(work, `${name}.wav`);
    await (await tts.generate(line, { voice: name, speed })).save(wav);
    encode(wav, join(dir, `${name}.mp3`));
    console.log(`  ${name}.mp3`);
  }
  console.log(`Samples written to ${dir}`);
  process.exit(0);
}

const lines = [...new Set(MEDITATIONS.flatMap((m) => m.steps.filter((s) => s.kind === 'say').map((s) => s.text)))];
const previous = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
const reuse = previous && previous.voice === voice && previous.speed === speed;
const clips = {};
mkdirSync(OUT, { recursive: true });

let made = 0;
for (const [index, text] of lines.entries()) {
  const id = clipId(text);
  const mp3 = join(OUT, `${id}.mp3`);
  if (reuse && previous.clips[id] && existsSync(mp3)) {
    clips[id] = previous.clips[id];
    continue;
  }
  const wav = join(work, `${id}.wav`);
  await (await tts.generate(text, { voice, speed })).save(wav);
  encode(wav, mp3);
  clips[id] = duration(mp3);
  made += 1;
  console.log(`[${index + 1}/${lines.length}] ${clips[id].toFixed(1)}s  ${text.slice(0, 70)}`);
}

// Remove audio for lines that no longer exist.
for (const file of readdirSync(OUT)) {
  if (file.endsWith('.mp3') && !clips[file.slice(0, -4)]) rmSync(join(OUT, file));
}
const sorted = Object.fromEntries(Object.entries(clips).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(MANIFEST, `${JSON.stringify({ voice, speed, clips: sorted }, null, 2)}\n`);
rmSync(work, { recursive: true, force: true });
const total = Object.values(clips).reduce((sum, s) => sum + s, 0);
console.log(`Done: ${made} rendered, ${lines.length - made} reused, ${(total / 60).toFixed(1)} minutes of narration.`);
