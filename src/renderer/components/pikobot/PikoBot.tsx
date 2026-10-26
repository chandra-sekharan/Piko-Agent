import { useEffect, useRef, useState } from 'react';
import { chatWithPiko } from '../../lib/ollama-chat';
import { usePikoVoice } from '../../hooks/usePikoVoice';
import { activityForTools, pickAnimation, type Activity } from './animations';
import { createReplySpeaker, type ReplySpeaker } from '../../lib/voice-audio';
import type { Reminder } from '../../piko';
import reminderSound from '../../assets/sounds/reminder.mp3';
import HoverMuteButton from './components/hoverMuteButton';
import PikoCharacter from './components/pikoCharacter';
import PikoChat, { type Turn } from './components/pikoChat';
import ReminderBubble from './components/reminderBubble';
import SpeechBubble from './components/speechBubble';

const LISTEN_AGAIN_DELAY_MS = 400;
const BUBBLE_LINGER_MS = 1000;
const ERROR_BUBBLE_MS = 5000;
const WALK_AFTER_MS = 10_000;
const RING_FOR_MS = 60_000;
const SNOOZE_MINUTES = 5;

/** The bubble text shown while the voice models download, or null when they're ready. */
function setupMessage(progress: number | null) {
  if (progress === null) return null;
  if (progress < 100) return `Setting up my voice so we can talk... ${progress}%`;
  return 'Almost ready - warming up my voice...';
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PikoBot = () => {
  const [chatOpen, setChatOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [activity, setActivity] = useState<Activity>(null);
  const [error, setError] = useState<string | null>(null);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [bored, setBored] = useState(false);
  const [ringing, setRinging] = useState<Reminder | null>(null);

  const busy = useRef(false);
  const bubbleTimer = useRef<number | undefined>(undefined);
  const speaker = useRef<ReplySpeaker | null>(null);

  const replying = activity !== null;

  const voice = usePikoVoice({
    paused: replying || ringing !== null,
    onTranscript: (text) => ask(text, true),
  });
  const toggleListeningRef = useRef(voice.toggleListening);
  toggleListeningRef.current = voice.toggleListening;

  useEffect(() => {
    for (const element of [document.documentElement, document.body]) {
      element.style.background = 'transparent';
      element.style.overflow = 'hidden';
      element.style.minWidth = '0';
    }
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(bubbleTimer.current);
      speaker.current?.stop();
    },
    []
  );

  useEffect(() => window.piko.piko.onToggleListening(() => toggleListeningRef.current()), []);

  /* ---- Reminders ---- */

  // A reminder can open Piko before he's listening, so also ask for one that's already ringing.
  useEffect(() => {
    window.piko.reminders.getRinging().then((reminder) => reminder && setRinging(reminder));
    return window.piko.reminders.onRing(setRinging);
  }, []);

  const stopRinging = () => {
    setRinging(null);
    window.piko.reminders.stopRinging();
  };

  const snoozeRinging = () => {
    if (ringing) window.piko.reminders.snooze(ringing.title, SNOOZE_MINUTES);
    stopRinging();
  };

  // Loop the sound until Stop or Snooze, or for a minute at most.
  useEffect(() => {
    if (!ringing) return;

    const sound = new Audio(reminderSound);
    sound.loop = true;
    // If the sound can't play, the bubble still shows the reminder.
    sound.play().catch(() => undefined);
    const timeout = window.setTimeout(stopRinging, RING_FOR_MS);

    return () => {
      sound.pause();
      window.clearTimeout(timeout);
    };
  }, [ringing]);

  /* ---- Speech bubble ---- */

  const showBubble = (text: string) => {
    window.clearTimeout(bubbleTimer.current);
    setBubbleText(text);
  };

  const hideBubbleAfter = (ms: number) => {
    window.clearTimeout(bubbleTimer.current);
    // Still showing only the typing dots? Nothing worth lingering on.
    setBubbleText((text) => text || null);
    bubbleTimer.current = window.setTimeout(() => setBubbleText(null), ms);
  };

  const showError = (message: string, inBubble: boolean) => {
    setError(message);
    if (inBubble) {
      showBubble(message);
      hideBubbleAfter(ERROR_BUBBLE_MS);
    }
  };

  useEffect(() => {
    if (voice.error) showError(voice.error, true);
  }, [voice.error]);

  /* ---- Thinking + speaking ---- */

  const addToReply = (text: string) => {
    setTurns((current) => {
      const last = current[current.length - 1];
      if (!last || last.role !== 'assistant') return current;
      return [...current.slice(0, -1), { ...last, content: last.content + text }];
    });
  };

  const ask = async (content: string, spoken: boolean) => {
    if (busy.current) return;
    busy.current = true;

    const history: Turn[] = [...turns, { role: 'user', content, spoken }];
    setTurns([...history, { role: 'assistant', content: '' }]);
    setError(null);
    setActivity('thinking');
    // "done" plays once, when a task that used tools gets its answer (not after every tool step); then idle.
    let usedTools = false;
    const answering = () => {
      setActivity(usedTools ? 'done' : 'replying');
      usedTools = false;
    };

    // Spoken questions get a spoken answer, one sentence at a time in the bubble.
    const voiceReply = spoken
      ? createReplySpeaker((sentence) => {
          answering();
          showBubble(sentence);
        })
      : null;
    speaker.current = voiceReply;
    if (spoken) showBubble('');

    try {
      await chatWithPiko(content, {
        onText: (text) => {
          addToReply(text);
          // A spoken reply keeps thinking until the voice starts (see voiceReply above).
          if (voiceReply) voiceReply.add(text);
          else answering();
        },
        onToolsStart: (toolNames) => {
          usedTools = true;
          setActivity(activityForTools(toolNames));
        },
        // Still working through the task until the answer comes.
        onToolsDone: () => setActivity('working'),
      });

      if (voiceReply) {
        await voiceReply.finish();
        hideBubbleAfter(BUBBLE_LINGER_MS);
        // A short pause so the mic doesn't catch the end of Piko's own voice.
        await wait(LISTEN_AGAIN_DELAY_MS);
      }
    } catch (caught) {
      voiceReply?.stop();
      setTurns(history);
      showError(caught instanceof Error ? caught.message : 'Piko could not reply', spoken);
    } finally {
      setActivity(null);
      busy.current = false;
    }
  };

  // Walk around after a while with nothing going on; anything new settles him again.
  useEffect(() => {
    setBored(false);
    if (activity) return;
    const timer = window.setTimeout(() => setBored(true), WALK_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [activity, turns, chatOpen, ringing]);

  /* ---- Layout ---- */

  const setupBubble = setupMessage(voice.setupProgress);
  const visibleBubble = setupBubble ?? bubbleText;

  let layout: 'chat' | 'bubble' | 'compact' = 'compact';
  if (ringing) layout = 'bubble';
  else if (chatOpen) layout = 'chat';
  else if (visibleBubble !== null) layout = 'bubble';

  useEffect(() => {
    window.piko.piko.setLayout(layout);
  }, [layout]);

  // null while voice is still starting up.
  let listening: boolean | null = null;
  if (voice.status === 'listening') listening = true;
  else if (voice.status === 'off' || voice.status === 'error') listening = false;

  return (
    <div className="flex h-screen w-screen select-none flex-col overflow-hidden">
      {/* A ringing reminder takes the space above Piko; the chat comes back once it's stopped. */}
      {ringing && (
        <ReminderBubble
          title={ringing.title}
          snoozeMinutes={SNOOZE_MINUTES}
          onStop={stopRinging}
          onSnooze={snoozeRinging}
        />
      )}


      {!ringing && chatOpen && (
        <PikoChat
          turns={turns}
          replying={replying}
          error={error ?? voice.error}
          setupMessage={setupBubble}
          listening={listening}
          onToggleListening={voice.toggleListening}
          onSend={(text) => ask(text, false)}
          onClose={() => setChatOpen(false)}
        />
      )}

      {!ringing && !chatOpen && visibleBubble !== null && <SpeechBubble text={visibleBubble} />}

      <div className={`flex justify-end ${layout === 'compact' ? 'mt-auto' : '-mt-9'}`}>
        <div className="group relative">
          <PikoCharacter
            animation={pickAnimation({ ringing: ringing !== null, activity, muted: voice.status === 'off', bored })}
            onClick={() => setChatOpen((open) => !open)}
            onMenu={() => window.piko.piko.showMenu(listening)}
          />
          {listening !== null && (
            <HoverMuteButton listening={listening} onToggle={voice.toggleListening} />
          )}
        </div>
      </div>
    </div>
  );
};

export default PikoBot;
