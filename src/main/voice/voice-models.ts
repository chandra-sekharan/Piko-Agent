import { app } from 'electron';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const WHISPER_BASE = 'https://huggingface.co/csukuangfj/sherpa-onnx-whisper-tiny.en/resolve/main';
const SHERPA_RELEASES = 'https://github.com/k2-fsa/sherpa-onnx/releases/download';
const PIPER_VOICE = 'vits-piper-en_US-lessac-medium';
const READY_MARKER = 'ready.json';

type Download = {
  url: string;
  file: string;
  extract?: boolean;
};

const DOWNLOADS: Download[] = [
  { url: `${WHISPER_BASE}/tiny.en-encoder.int8.onnx`, file: 'tiny.en-encoder.int8.onnx' },
  { url: `${WHISPER_BASE}/tiny.en-decoder.int8.onnx`, file: 'tiny.en-decoder.int8.onnx' },
  { url: `${WHISPER_BASE}/tiny.en-tokens.txt`, file: 'tiny.en-tokens.txt' },
  { url: `${SHERPA_RELEASES}/asr-models/silero_vad.onnx`, file: 'silero_vad.onnx' },
  { url: `${SHERPA_RELEASES}/tts-models/${PIPER_VOICE}.tar.bz2`, file: `${PIPER_VOICE}.tar.bz2`, extract: true },
];

export function voiceModelsDir() {
  return path.join(app.getPath('userData'), 'voice-models');
}

export function voiceModelPaths() {
  const dir = voiceModelsDir();
  const piper = path.join(dir, PIPER_VOICE);

  return {
    whisperEncoder: path.join(dir, 'tiny.en-encoder.int8.onnx'),
    whisperDecoder: path.join(dir, 'tiny.en-decoder.int8.onnx'),
    whisperTokens: path.join(dir, 'tiny.en-tokens.txt'),
    sileroVad: path.join(dir, 'silero_vad.onnx'),
    piperModel: path.join(piper, 'en_US-lessac-medium.onnx'),
    piperTokens: path.join(piper, 'tokens.txt'),
    piperData: path.join(piper, 'espeak-ng-data'),
  };
}

export async function areVoiceModelsReady() {
  try {
    await fs.access(path.join(voiceModelsDir(), READY_MARKER));
    return true;
  } catch {
    return false;
  }
}

async function fetchAll() {
  return Promise.all(
    DOWNLOADS.map(async (download) => {
      const response = await fetch(download.url);
      if (!response.ok || !response.body) {
        throw new Error(`Failed to download ${download.file}: ${response.status}`);
      }
      return response;
    }),
  );
}

function progressTracker(totalBytes: number, onProgress: (percent: number) => void) {
  let receivedBytes = 0;
  let lastPercent = -1;

  return (bytes: number) => {
    receivedBytes += bytes;
    const percent = totalBytes > 0 ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : 0;
    if (percent !== lastPercent) {
      lastPercent = percent;
      onProgress(percent);
    }
  };
}

async function saveToFile(response: Response, target: string, onBytes: (bytes: number) => void) {
  const partFile = `${target}.part`;
  const file = await fs.open(partFile, 'w');

  try {
    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      await file.write(value);
      onBytes(value.length);
    }
  } finally {
    await file.close();
  }

  await fs.rename(partFile, target);
}

export async function downloadVoiceModels(onProgress: (percent: number) => void) {
  const dir = voiceModelsDir();
  await fs.mkdir(dir, { recursive: true });

  const responses = await fetchAll();
  const totalBytes = responses.reduce(
    (sum, response) => sum + Number(response.headers.get('content-length') || 0),
    0,
  );
  const reportProgress = progressTracker(totalBytes, onProgress);

  await Promise.all(
    DOWNLOADS.map(async (download, index) => {
      const target = path.join(dir, download.file);
      await saveToFile(responses[index], target, reportProgress);

      if (download.extract) {
        await execFileAsync('tar', ['-xjf', target, '-C', dir]);
        await fs.rm(target, { force: true });
      }
    }),
  );

  // Written last so an interrupted download is never treated as complete.
  await fs.writeFile(path.join(dir, READY_MARKER), JSON.stringify({ downloadedAt: new Date().toISOString() }));
}
