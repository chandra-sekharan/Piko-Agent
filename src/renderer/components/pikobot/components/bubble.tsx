import type { Turn } from './pikoChat';

/** One chat message: purple on the right for the user, white on the left for Piko. */
function Bubble({ role, children }: { role: Turn['role']; children: React.ReactNode }) {
  return (
    <div
      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-[12px] leading-[1.45] shadow-[0_2px_8px_rgba(45,38,70,0.12)] ${
        role === 'user'
          ? 'self-end rounded-br-md bg-[#6342ED] text-white'
          : 'self-start rounded-bl-md border border-[#E4E0EA] bg-white text-[#302C39]'
      }`}
    >
      {children}
    </div>
  );
}

export default Bubble;
