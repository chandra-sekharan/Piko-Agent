import type { OfflineRecognizer, OfflineTts, Vad } from 'sherpa-onnx-node';
import { areVoiceModelsReady, downloadVoiceModels, voiceModelPaths } from './voice-models';


export const VOICE_SAMPLE_RATE = 16000;
const VAD_WINDOW = 512;

const VAD_SETTINGS = {
  threshold: 0.5, // 0-1: how sure it must be that a sound is speech
  minSilenceDuration: 0.6, // this much silence ends a phrase
  minSpeechDuration: 0.25, // shorter sounds (clicks, coughs) are ignored
  maxSpeechDuration: 28, // longer phrases get split; Whisper reads at most 30 seconds at once
};


const PRE_ROLL_SAMPLES = 0.3 * VOICE_SAMPLE_RATE;

const NO_EXTERNAL_BUFFER = false;

const NOISE_TRANSCRIPT = /^[\s[(*]*(blank_audio|music|silence|noise|inaudible|applause|laughter|no audio)[\s\])*.]*$/i;

let vad: Vad | null = null;
let whisper: OfflineRecognizer | null = null;
let piper: OfflineTts | null = null;
let preparing: Promise<void> | null = null;
// Phrases are transcribed one at a time, in the order they were said.
let transcribing = Promise.resolve();
// Recent pieces of microphone audio (for PRE_ROLL_SAMPLES), and how many samples the VAD has been given.
let recentAudio: { start: number; samples: Float32Array }[] = [];
let samplesHeard = 0;

async function loadModels() {
  // Loaded on first use: it's a native addon, kept out of the bundle (see vite.main.config.ts).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const sherpa = require('sherpa-onnx-node') as typeof import('sherpa-onnx-node');
  const paths = voiceModelPaths();

  vad = new sherpa.Vad(
    { sileroVad: { model: paths.sileroVad, windowSize: VAD_WINDOW, ...VAD_SETTINGS }, sampleRate: VOICE_SAMPLE_RATE, numThreads: 1 },
    30 // seconds of audio the VAD can hold
  );
  [whisper, piper] = await Promise.all([
    sherpa.OfflineRecognizer.createAsync({
      featConfig: { sampleRate: VOICE_SAMPLE_RATE, featureDim: 80 },
      modelConfig: {
        whisper: { encoder: paths.whisperEncoder, decoder: paths.whisperDecoder },
        tokens: paths.whisperTokens,
        numThreads: 2,
        provider: 'cpu',
      },
    }),
    sherpa.OfflineTts.createAsync({
      model: {
        vits: { model: paths.piperModel, tokens: paths.piperTokens, dataDir: paths.piperData },
        numThreads: 2,
        provider: 'cpu',
      },
    }),
  ]);
  console.log('Voice: models loaded');
}

/** Downloads the models the first time, then loads them once. Safe to call again while it's running. */
export function prepareVoice(onDownloadProgress: (percent: number) => void) {
  if (piper) return Promise.resolve();

  preparing ??= (async () => {
    if (!(await areVoiceModelsReady())) await downloadVoiceModels(onDownloadProgress);
    await loadModels();
  })().finally(() => {
    preparing = null;
  });
  return preparing;
}

/** Frees the models (when Piko is hidden). */
export function unloadVoice() {
  vad = null;
  whisper = null;
  piper = null;
  console.log('Voice: stopped');
}

/** Forgets any half-heard phrase, e.g. after Piko finishes talking. */
export function resetListening() {
  vad?.reset();
  recentAudio = [];
  samplesHeard = 0;
}

/** Takes the next piece of microphone audio, and calls `onText` for each phrase the user finishes saying. */
export function acceptAudio(samples: Float32Array, onText: (text: string) => void) {
  if (!vad || !whisper) return;

  for (let offset = 0; offset + VAD_WINDOW <= samples.length; offset += VAD_WINDOW) {
    vad.acceptWaveform(samples.subarray(offset, offset + VAD_WINDOW));
  }
  rememberAudio(samples);

  // Each finished phrase comes out of the VAD once, whole.
  while (!vad.isEmpty()) {
    const { start, samples: speech } = vad.front(NO_EXTERNAL_BUFFER);
    vad.pop();
    console.log('Voice: speech detected');
    transcribe(whisper, withAudioBefore(start, speech), onText);
  }
}

/** Keeps the latest pieces of audio: enough to reach back past the longest phrase. */
function rememberAudio(samples: Float32Array) {
  recentAudio.push({ start: samplesHeard, samples });
  samplesHeard += samples.length;

  const oldestNeeded = samplesHeard - (VAD_SETTINGS.maxSpeechDuration + 1) * VOICE_SAMPLE_RATE - PRE_ROLL_SAMPLES;
  while (recentAudio.length > 0 && recentAudio[0].start + recentAudio[0].samples.length < oldestNeeded) {
    recentAudio.shift();
  }
}

/** The phrase with the audio from just before it put back on the front. `start` counts samples since listening began. */
function withAudioBefore(start: number, speech: Float32Array) {
  const from = start - PRE_ROLL_SAMPLES;
  const before: number[] = [];
  for (const piece of recentAudio) {
    piece.samples.forEach((sample, i) => {
      const at = piece.start + i;
      if (at >= from && at < start) before.push(sample);
    });
  }
  return Float32Array.from([...before, ...speech]);
}

function transcribe(recognizer: OfflineRecognizer, phrase: Float32Array, onText: (text: string) => void) {
  transcribing = transcribing.then(async () => {
    try {
      console.log('Voice: transcribing');
      const stream = recognizer.createStream();
      stream.acceptWaveform({ sampleRate: VOICE_SAMPLE_RATE, samples: phrase });
      await recognizer.decodeAsync(stream);

      const text = recognizer.getResult(stream).text.trim();
      console.log('Voice: transcription complete');
      if (text && !NOISE_TRANSCRIPT.test(text)) onText(text);
    } catch (error) {
      console.error('Voice: transcription failed:', error);
    }
  });
}

/** Turns text into speech with Piper. */
export async function speak(text: string) {
  if (!piper) throw new Error("My voice isn't ready yet.");
  console.log('Voice: speaking response');
  const audio = await piper.generateAsync({ text, sid: 0, speed: 1.0, enableExternalBuffer: NO_EXTERNAL_BUFFER });
  return { samples: audio.samples, sampleRate: audio.sampleRate };
}
