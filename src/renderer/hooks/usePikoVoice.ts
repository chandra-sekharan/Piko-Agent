import { useEffect, useRef, useState } from 'react';
import { startMicrophone } from '../lib/voice-audio';

export type VoiceStatus = 'setup' | 'loading' | 'listening' | 'off' | 'error';

interface UsePikoVoiceOptions {
  paused: boolean;
  onTranscript: (text: string) => void;
}

function errorMessage(prefix: string, caught: unknown) {
  return `${prefix}: ${caught instanceof Error ? caught.message : String(caught)}`;
}

export function usePikoVoice({ paused, onTranscript }: UsePikoVoiceOptions) {
  const [ready, setReady] = useState(false);
  const [setupProgress, setSetupProgress] = useState<number | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [setupAttempt, setSetupAttempt] = useState(0);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  useEffect(() => {
    let cancelled = false;
    const removeProgressListener = window.piko.voice.onSetupProgress((percent) => {
      if (!cancelled) setSetupProgress(percent);
    });

    window.piko.voice
      .modelsReady()
      .then((modelsReady) => {
        if (!modelsReady && !cancelled) setSetupProgress(0);
        return window.piko.voice.prepare();
      })
      .then(() => {
        if (cancelled) return;
        setSetupProgress(null);
        setReady(true);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setSetupProgress(null);
        setError(errorMessage("Couldn't set up my voice", caught));
      });

    return () => {
      cancelled = true;
      removeProgressListener();
    };
  }, [setupAttempt]);

  useEffect(() => {
    return window.piko.voice.onTranscript((text) => {
      // While Piko is busy replying, anything heard is ignored (it's often his own voice).
      if (pausedRef.current) return;
      console.log('Voice: sending text to agent');
      onTranscriptRef.current(text);
    });
  }, []);

  useEffect(() => {
    if (!ready || !enabled) return;

    let stopMicrophone: (() => void) | null = null;
    let cancelled = false;

    startMicrophone((samples) => {
      if (!pausedRef.current) window.piko.voice.sendAudio(samples);
    })
      .then((stop) => {
        if (cancelled) stop();
        else stopMicrophone = stop;
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(errorMessage("Couldn't use the microphone", caught));
      });

    return () => {
      cancelled = true;
      stopMicrophone?.();
      window.piko.voice.resetListening();
    };
  }, [ready, enabled]);

  useEffect(() => {
    if (!paused) window.piko.voice.resetListening();
  }, [paused]);

  const toggleListening = () => {
    setError(null);
    if (!ready) {
      setSetupAttempt((attempt) => attempt + 1);
      return;
    }
    setEnabled((current) => !current);
  };

  let status: VoiceStatus;
  if (error) status = 'error';
  else if (setupProgress !== null) status = 'setup';
  else if (!ready) status = 'loading';
  else status = enabled ? 'listening' : 'off';

  return { status, setupProgress, error, toggleListening };
}
