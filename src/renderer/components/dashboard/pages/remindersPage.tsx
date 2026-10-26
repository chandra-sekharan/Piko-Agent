import { useCallback, useEffect, useState } from 'react';
import { AlarmClock, Loader2, Plus, Repeat as RepeatIcon, Trash2 } from 'lucide-react';
import type { Reminder, Repeat } from '../../../piko';
import Card from '../components/card';
import PageHeader from '../components/pageHeader';

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const inputClass =
  'h-8 rounded-[6px] border border-[#DED9E5] bg-white px-2.5 text-[11px] text-[#302C39] outline-none focus:border-[#6342ED]';

function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [repeat, setRepeat] = useState<Repeat>('once');

  const loadReminders = useCallback(() => {
    window.piko.reminders
      .list()
      .then(setReminders)
      .catch(() => setError("Couldn't load your reminders."));
  }, []);

  // Piko can add or ring reminders from his own window, so reload when the dashboard regains focus.
  useEffect(() => {
    loadReminders();
    window.addEventListener('focus', loadReminders);
    return () => window.removeEventListener('focus', loadReminders);
  }, [loadReminders]);

  const addReminder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !when) return;

    if (new Date(when).getTime() <= Date.now()) {
      setError('Pick a time in the future.');
      return;
    }

    setError(null);
    try {
      await window.piko.reminders.create(title.trim(), new Date(when).toISOString(), repeat);
      setTitle('');
      setWhen('');
      setRepeat('once');
      loadReminders();
    } catch {
      setError("Couldn't add the reminder.");
    }
  };

  const cancelReminder = async (id: string) => {
    setError(null);
    try {
      await window.piko.reminders.cancel(id);
      setReminders((current) => (current ?? []).filter((reminder) => reminder.id !== id));
    } catch {
      setError("Couldn't cancel the reminder.");
    }
  };

  return (
    <div>
      <PageHeader title="Reminders" description="Set reminders here, or just ask Piko to remind you." />

      <Card className="mb-3">
        <form onSubmit={addReminder} className="flex flex-wrap items-center gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Remind me to..."
            className={`${inputClass} min-w-[180px] flex-1`}
          />
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={inputClass} />
          <select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)} className={inputClass}>
            <option value="once">Once</option>
            <option value="daily">Every day</option>
            <option value="weekly">Every week</option>
          </select>
          <button
            type="submit"
            disabled={!title.trim() || !when}
            className="flex h-8 items-center gap-1.5 rounded-[6px] bg-[#6342ED] px-3.5 text-[11px] font-medium text-white transition hover:bg-[#5635DF] disabled:opacity-50"
          >
            <Plus size={13} strokeWidth={2.4} />
            Add
          </button>
        </form>
      </Card>

      {error && <p className="mb-3 text-[11px] text-red-600">{error}</p>}

      {reminders === null && !error && (
        <div className="flex h-[160px] items-center justify-center">
          <Loader2 size={16} strokeWidth={2.4} className="animate-spin text-[#9B96A3]" />
        </div>
      )}

      {reminders?.length === 0 && (
        <Card className="flex h-[200px] flex-col items-center justify-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#E9E5F5]">
            <AlarmClock size={20} strokeWidth={2} className="text-[#6342ED]" />
          </div>
          <p className="text-[12px] font-semibold text-[#302C39]">No reminders yet</p>
          <p className="mt-1 text-[10px] text-[#716C79]">Add one above, or ask Piko to remind you.</p>
        </Card>
      )}

      {reminders && reminders.length > 0 && (
        <Card className="p-0">
          {reminders.map((reminder, index) => (
            <div
              key={reminder.id}
              className={`group flex items-center gap-3 px-4 py-3 ${index > 0 ? 'border-t border-[#EEEAF2]' : ''}`}
            >
              <AlarmClock size={15} strokeWidth={2.2} className="shrink-0 text-[#6342ED]" />

              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-[#302C39]">{reminder.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#716C79]">
                  {formatWhen(reminder.dueAt)}
                  {reminder.repeat !== 'once' && (
                    <span className="flex items-center gap-0.5 rounded-full bg-[#F3F0FF] px-1.5 py-px text-[9px] font-medium text-[#6342ED]">
                      <RepeatIcon size={9} strokeWidth={2.4} />
                      {reminder.repeat === 'daily' ? 'Every day' : 'Every week'}
                    </span>
                  )}
                </p>
              </div>

              <button
                type="button"
                title="Cancel reminder"
                aria-label="Cancel reminder"
                onClick={() => cancelReminder(reminder.id)}
                className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[#9B96A3] opacity-60 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
              >
                <Trash2 size={13} strokeWidth={2.2} />
              </button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

export default RemindersPage;
