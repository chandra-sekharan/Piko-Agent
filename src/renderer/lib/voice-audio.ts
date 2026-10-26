/*
 * The renderer half of Piko's voice: the microphone in, and spoken replies out.
 * Turning audio into text and text into audio happens in the main process (main/voice/voice-engine.ts).
 */

// Whisper and the VAD want mono 16 kHz audio, so the browser records it that way.
const MIC_SAMPLE_RATE = 16000;
// Sent to the main process in pieces of 2048 samples (0.128 s): 4 of the VAD's 512-sample windows.
const MIC_CHUNK_SAMPLES = 2048;
const SENTENCE_END = /[.!?]+["')\]]?\s+|\n+/g;

/** Starts the microphone and passes its audio to `onAudio`. Resolves with a function that stops it. */
export async function startMicrophone(onAudio: (samples: Float32Array) => void) {
  const stream = await navigator.mediaDevices
    .getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    .catch((error: Error) => {
      if (error.name === 'NotAllowedError') throw new Error('microphone access was blocked');
      if (error.name === 'NotFoundError') throw new Error('no microphone was found');
      throw error;
    });

  const context = new AudioContext({ sampleRate: MIC_SAMPLE_RATE });
  const source = context.createMediaStreamSource(stream);
  // Deprecated, but AudioWorklet needs a separate module file that the CSP blocks.
  const processor = context.createScriptProcessor(MIC_CHUNK_SAMPLES, 1, 1);

  processor.onaudioprocess = (event) => onAudio(new Float32Array(event.inputBuffer.getChannelData(0)));
  source.connect(processor);
  processor.connect(context.destination);
  console.log('Voice: microphone started');

  return () => {
    processor.onaudioprocess = null;
    processor.disconnect();
    source.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
    console.log('Voice: microphone stopped');
  };
}

/**
 * Speaks a reply while it streams in: each sentence is turned into audio as soon as it's complete,
 * and played in order. `onSentence` fires when a sentence starts playing.
 */
export function createReplySpeaker(onSentence: (text: string) => void) {
  const context = new AudioContext();
  let unspoken = '';
  let queue = Promise.resolve();
  let playing: AudioBufferSourceNode | null = null;
  let stopped = false;
  const close = () => {
    if (context.state !== 'closed') void context.close();
  };

  const play = (samples: Float32Array, sampleRate: number) =>
    new Promise<void>((resolve) => {
      const buffer = context.createBuffer(1, samples.length, sampleRate);
      buffer.copyToChannel(new Float32Array(samples), 0);
      playing = context.createBufferSource();
      playing.buffer = buffer;
      playing.connect(context.destination);
      playing.onended = () => resolve();
      playing.start();
    });

  const speak = (sentence: string) => {
    const text = sentence.replace(/[*_#`>~]/g, '').replace(/\s+/g, ' ').trim();
    if (!text) return;

    // Start making the audio now, so it's ready by the time the sentence before it finishes.
    const audio = window.piko.voice.speak(text).catch((error) => {
      console.error('Voice: speech failed:', error);
      return null;
    });
    queue = queue.then(async () => {
      const speech = await audio;
      if (!speech || stopped || speech.samples.length === 0) return;
      onSentence(text);
      await play(speech.samples, speech.sampleRate);
    });
  };

  return {
    /** Add the next streamed piece of the reply. */
    add(chunk: string) {
      unspoken += chunk;
      let start = 0;
      for (const match of unspoken.matchAll(SENTENCE_END)) {
        const end = (match.index ?? 0) + match[0].length;
        speak(unspoken.slice(start, end));
        start = end;
      }
      unspoken = unspoken.slice(start);
    },
    /** Speak whatever is left, and wait until everything has been said. */
    async finish() {
      speak(unspoken);
      unspoken = '';
      await queue;
      close();
    },
    stop() {
      stopped = true;
      playing?.stop();
      close();
    },
  };
}

export type ReplySpeaker = ReturnType<typeof createReplySpeaker>;
