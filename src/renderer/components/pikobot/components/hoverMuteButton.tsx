import { Mic, MicOff } from 'lucide-react';

/** Mute/unmute button that fades in beside Piko on hover. */
function HoverMuteButton({ listening, onToggle }: { listening: boolean; onToggle: () => void }) {
  const label = listening ? 'Stop listening' : 'Start listening';

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={listening}
      // Keep presses on the button from starting a drag or toggling the chat.
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onClick={onToggle}
      // Left of Piko, below the area the chat/bubble overlaps.
      className={`absolute top-1/2 left-3 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border bg-white/95 opacity-0 shadow-[0_1px_4px_rgba(45,38,70,0.18)] transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 ${
        listening ? 'border-[#DDD5FB] text-[#6342ED]' : 'border-[#E4E0EA] text-[#9B96A3]'
      }`}
    >
      {listening ? <Mic size={12} strokeWidth={2.3} /> : <MicOff size={12} strokeWidth={2.3} />}
    </button>
  );
}

export default HoverMuteButton;
