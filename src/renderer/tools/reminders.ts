import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import type { Reminder } from '../piko';
import { findByTitle } from './find-by-title';

/**
 * Finds when to ring in text like "in 10 minutes", "in 2 hours", "6pm", "6:30 pm" or "18:30".
 * A clock time means the next time it comes round, so today or tomorrow.
 */
function findDueTime(text: string) {
  const relative = text.match(/\bin\s+(\d+)\s*(minute|min|hour|hr)s?\b/i);
  if (relative) {
    const unitMs = relative[2].toLowerCase().startsWith('h') ? 60 * 60_000 : 60_000;
    return new Date(Date.now() + Number(relative[1]) * unitMs);
  }

  const clock = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ?? text.match(/\b(\d{1,2}):(\d{2})\b/);
  if (!clock) return null;

  const [, hourText, minuteText = '0', period] = clock;
  let hours = Number(hourText);
  const minutes = Number(minuteText);
  if (period) hours = (hours % 12) + (period.toLowerCase() === 'pm' ? 12 : 0);
  if (hours > 23 || minutes > 59) return null;

  const due = new Date();
  due.setHours(hours, minutes, 0, 0);
  if (due.getTime() <= Date.now()) due.setDate(due.getDate() + 1);
  return due;
}

/**
 * Repeats only when the words say so ("every day", "weekly"...). There's no separate repeat field:
 * small models filled it with "daily" even for "in 20 minutes".
 */
function findRepeat(text: string) {
  if (/\b(every ?day|daily)\b/i.test(text)) return 'daily';
  if (/\b(every ?week|weekly)\b/i.test(text)) return 'weekly';
  return 'once';
}

function describe(reminder: Reminder) {
  const when = new Date(reminder.dueAt).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' });
  const repeat = reminder.repeat === 'once' ? '' : `, ${reminder.repeat}`;
  return `"${reminder.title}" on ${when}${repeat}`;
}

export const createReminderTool = tool(
  async ({ title, when }, config) => {
    // The time comes from the user's own words first: small models sometimes make one up
    // ("in 10 minutes" became "at 10:00 AM"). Their `when` and title are only used if the user gave no time.
    const userMessage: string = config.configurable?.userMessage ?? '';
    const modelText = `${when ?? ''} ${title}`;
    const due = findDueTime(userMessage) ?? findDueTime(modelText);
    // Thrown, so the chat doesn't treat it as done (see FINISHING_TOOLS in ollama-chat.ts).
    if (!due) throw new Error('Ask the user when the reminder should ring.');

    const reminder = await window.piko.reminders.create(title, due.toISOString(), findRepeat(`${userMessage} ${modelText}`));
    return `Set a reminder for ${describe(reminder)}.`;
  },
  {
    name: 'create_reminder',
    description: 'Set a reminder for the user.',
    schema: z.object({
      title: z.string().describe('What to remind the user about'),
      when: z.string().optional().describe('When it rings, like "in 10 minutes", "6pm" or "every day at 9am"'),
    }),
  }
);

export const listRemindersTool = tool(
  async () => {
    const reminders = await window.piko.reminders.list();
    if (reminders.length === 0) return 'There are no reminders.';
    return `The reminders are: ${reminders.map(describe).join('; ')}.`;
  },
  {
    name: 'list_reminders',
    description: "List the user's reminders.",
    schema: z.object({}),
  }
);

export const cancelReminderTool = tool(
  async ({ title }) => {
    const found = findByTitle(await window.piko.reminders.list(), title, 'reminder');
    if ('problem' in found) return found.problem;

    await window.piko.reminders.cancel(found.item.id);
    return `Cancelled the reminder "${found.item.title}".`;
  },
  {
    name: 'cancel_reminder',
    description: 'Cancel or delete a reminder.',
    schema: z.object({
      title: z.string().describe('A few words from the reminder, like "water"'),
    }),
  }
);

// No snooze tool: with all of Piko's tools loaded, small models picked it for "remind me in 10 minutes".
// Snoozing happens with the button in the reminder bubble instead.
export const remindersTools = [createReminderTool, listRemindersTool, cancelReminderTool];
