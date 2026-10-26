import { AlarmClock } from 'lucide-react';

/** A ringing reminder above Piko, with buttons to stop it or snooze it. */
function ReminderBubble({
  title,
  snoozeMinutes,
  onStop,
  onSnooze,
}: {
  title: string;
  snoozeMinutes: number;
  onStop: () => void;
  onSnooze: () => void;
}) {
  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-end px-2 pt-2">
      <div className="piko-bubble-pop relative mr-12 max-w-[250px] self-end rounded-2xl rounded-br-md border border-[#E4E0EA] bg-white px-3 py-2.5 shadow-[0_2px_10px_rgba(45,38,70,0.14)]">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#6342ED]">
          <AlarmClock size={12} strokeWidth={2.4} />
          Reminder
        </p>
        <p className="mt-1 line-clamp-3 text-[13px] font-medium leading-[1.4] text-[#302C39]">{title}</p>

        <div className="mt-2.5 flex gap-1.5">
          <button
            type="button"
            onClick={onStop}
            className="h-7 flex-1 rounded-[6px] p-2 bg-[#6342ED] text-[11px] font-medium text-white transition hover:bg-[#5635DF]"
          >
            Stop
          </button>
          <button
            type="button"
            onClick={onSnooze}
            className="h-7 flex-1 rounded-[6px] p-2 border border-[#DED9E5] text-[10px] font-medium text-[#45414E] transition hover:bg-[#F8F6FB]"
          >
            Snooze {snoozeMinutes} min
          </button>
        </div>
      </div>
    </div>
  );
}

export default ReminderBubble;
