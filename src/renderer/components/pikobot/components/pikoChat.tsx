import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';
import Bubble from './bubble';
import TypingDots from './typingDots';

/** A chat message. `spoken` marks messages the user said out loud. */
export type Turn = { role: 'user' | 'assistant'; content: string; spoken?: boolean };

/** The full chat (messages + text box), opened by clicking Piko. */
function PikoChat({
  turns,
  replying,
  error,
  setupMessage,
  listening,
  onToggleListening,
  onSend,
  onClose,
}: {
  turns: Turn[];
  replying: boolean;
  error: string | null;
  setupMessage: string | null;
  /** null while voice is still starting up. */
  listening: boolean | null;
  onToggleListening: () => void;
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [turns, error, setupMessage]);

  // Esc closes the chat.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const send = () => {
    const content = input.trim();
    if (!content || replying) return;
    setInput('');
    onSend(content);
  };

  let micTitle = listening ? 'Stop listening' : 'Start listening';
  if (listening === null) micTitle = 'Voice starting...';

  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col px-2 pt-2">
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pb-1 [scrollbar-width:none]">
        {/* Pushes the bubbles to the bottom, nearest Piko. */}
        <div className="flex-1" />

        {setupMessage !== null && <Bubble role="assistant">{setupMessage}</Bubble>}
        {setupMessage === null && turns.length === 0 && (
          <Bubble role="assistant">Hi! I'm Piko. Talk to me, or type below.</Bubble>
        )}

        {turns.map((turn, index) => (
          <Bubble key={index} role={turn.role}>
            {turn.spoken && (
              // Marks messages you said out loud, as opposed to typed.
              <Mic size={10} strokeWidth={2.4} className="mr-1 mb-px inline-block opacity-70" aria-label="Spoken" />
            )}
            {turn.content || <TypingDots />}
          </Bubble>
        ))}

        {error && (
          <div className="self-start rounded-2xl rounded-bl-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-600 shadow-sm">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        className="mt-1 flex items-center gap-1 rounded-full border border-[#E4E0EA] bg-white py-1 pr-1 pl-1 shadow-[0_2px_8px_rgba(45,38,70,0.12)]"
      >
        <button
          type="button"
          onClick={onToggleListening}
          disabled={listening === null}
          title={micTitle}
          aria-label={listening ? 'Stop listening' : 'Start listening'}
          aria-pressed={listening === true}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition disabled:opacity-40 ${
            listening ? 'text-[#6342ED] hover:bg-[#F3F0FF]' : 'text-[#9B96A3] hover:bg-[#F8F6FB]'
          }`}
        >
          {listening === false ? <MicOff size={13} strokeWidth={2.2} /> : <Mic size={13} strokeWidth={2.2} />}
        </button>
        <input
          ref={inputRef}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask Piko anything..."
          className="h-7 min-w-0 flex-1 bg-transparent text-[12px] text-[#302C39] outline-none placeholder:text-[#9B96A3]"
        />
        <button
          type="submit"
          disabled={replying || !input.trim()}
          aria-label="Send message"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#6342ED] text-white transition hover:bg-[#5635DF] disabled:opacity-50"
        >
          <Send size={12} strokeWidth={2.4} />
        </button>
      </form>
    </div>
  );
}

export default PikoChat;
