import TypingDots from './typingDots';

/** Piko's spoken reply, shown above him while the chat is closed. */
function SpeechBubble({ text }: { text: string }) {
  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-end px-2 pt-2">
      {/* Re-keyed per sentence so each new sentence pops in. */}
      <div
        key={text}
        className="piko-bubble-pop relative mr-12 max-w-[250px] self-end rounded-2xl rounded-br-md border border-[#E4E0EA] bg-white px-3 py-2 text-[12px] leading-[1.45] text-[#302C39] shadow-[0_2px_10px_rgba(45,38,70,0.14)]"
      >
        <span className="line-clamp-5">{text || <TypingDots />}</span>
      </div>
    </div>
  );
}

export default SpeechBubble;
