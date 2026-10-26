import { app } from 'electron';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export type Repeat = 'once' | 'daily' | 'weekly';

export interface Reminder {
  id: string;
  title: string;
  dueAt: string;
  repeat: Repeat;
}

const CHECK_EVERY_MS = 10000;
const DAY_MS = 24 * 60 * 60 * 1000;
const REPEAT_STEP_MS: Record<Repeat, number> = { once: 0, daily: DAY_MS, weekly: 7 * DAY_MS };

function remindersPath() {
  return path.join(app.getPath('userData'), 'reminders.json');
}

export async function listReminders() {
  try {
    const reminders = JSON.parse(await fs.readFile(remindersPath(), 'utf8')) as Reminder[];
    return reminders.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  } catch {
    return [];
  }
}

async function saveReminders(reminders: Reminder[]) {
  const target = remindersPath();

  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(`${target}.tmp`, JSON.stringify(reminders, null, 2));
  await fs.rename(`${target}.tmp`, target);
}

export async function createReminder(title: string, dueAt: string, repeat: Repeat = 'once') {
  const reminder: Reminder = { id: randomUUID(), title, dueAt, repeat };
  await saveReminders([...(await listReminders()), reminder]);
  return reminder;
}

export async function cancelReminder(id: string) {
  await saveReminders((await listReminders()).filter((reminder) => reminder.id !== id));
}

export function snoozeReminder(title: string, minutes: number) {
  return createReminder(title, new Date(Date.now() + minutes * 60_000).toISOString());
}

export function startReminderClock(onDue: (reminder: Reminder) => void) {
  // A slow disk could make one check overlap the next, and then a reminder would ring twice.
  let checking = false;

  const check = async () => {
    if (checking) return;
    checking = true;
    try {
      await ringDueReminders(onDue);
    } catch (error) {
      console.error('Reminders: check failed:', error);
    } finally {
      checking = false;
    }
  };

  check();
  setInterval(check, CHECK_EVERY_MS);
}

/** Rings every reminder whose time has come, then saves the rest (repeating ones move to their next time). */
async function ringDueReminders(onDue: (reminder: Reminder) => void) {
  const now = Date.now();
  const reminders = await listReminders();
  const due = reminders.filter((reminder) => Date.parse(reminder.dueAt) <= now);
  if (due.length === 0) return;

  const remaining: Reminder[] = [];
  for (const reminder of reminders) {
    if (!due.includes(reminder)) {
      remaining.push(reminder);
    } else if (reminder.repeat !== 'once') {
      // Skip ahead to the next time that's still in the future (the app may have been closed for days).
      let next = Date.parse(reminder.dueAt);
      while (next <= now) next += REPEAT_STEP_MS[reminder.repeat];
      remaining.push({ ...reminder, dueAt: new Date(next).toISOString() });
    }
  }

  await saveReminders(remaining);
  due.forEach(onDue);
}
