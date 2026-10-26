import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { findByTitle } from './find-by-title';

const titleField = z.string().describe('Title of the note, as the user said it');

async function findNote(title: string) {
  return findByTitle(await window.piko.notes.list(), title, 'note');
}

export const listNotesTool = tool(
  async () => {
    const notes = await window.piko.notes.list();
    if (notes.length === 0) return 'There are no notes yet.';
    return `The notes are: ${notes.map((note) => note.title).join(', ')}.`;
  },
  {
    name: 'list_notes',
    description: "List the titles of the user's notes.",
    schema: z.object({}),
  }
);

export const readNoteTool = tool(
  async ({ title }) => {
    const found = await findNote(title);
    if ('problem' in found) return found.problem;
    return `"${found.item.title}": ${found.item.content || '(empty)'}`;
  },
  {
    name: 'read_note',
    description: 'Read what a note says.',
    schema: z.object({ title: titleField }),
  }
);

export const createNoteTool = tool(
  async ({ title, content }) => {
    const note = await window.piko.notes.create(title, content);
    return `Saved the note "${note.title}".`;
  },
  {
    name: 'create_note',
    description: 'Save a new note.',
    schema: z.object({
      title: z.string().describe('Short title for the note'),
      content: z.string().optional().describe('What the note says'),
    }),
  }
);

export const addToNoteTool = tool(
  async ({ title, text }) => {
    const found = await findNote(title);
    if ('problem' in found) return found.problem;

    const note = found.item;
    const content = note.content ? `${note.content}\n${text}` : text;
    await window.piko.notes.update(note.id, { content });
    return `Added that to "${note.title}".`;
  },
  {
    name: 'add_to_note',
    description: 'Add text to the end of an existing note, keeping what it already says.',
    schema: z.object({
      title: titleField,
      text: z.string().describe('The text to add'),
    }),
  }
);

export const editNoteTool = tool(
  async ({ title, newTitle, newContent }) => {
    const found = await findNote(title);
    if ('problem' in found) return found.problem;

    const note = await window.piko.notes.update(found.item.id, { title: newTitle, content: newContent });
    return `Updated the note "${note.title}".`;
  },
  {
    name: 'edit_note',
    description: "Rename a note or replace everything it says.",
    schema: z.object({
      title: titleField,
      newTitle: z.string().optional().describe('New title, if renaming'),
      newContent: z.string().optional().describe('New text that replaces the old text'),
    }),
  }
);

export const deleteNoteTool = tool(
  async ({ title }) => {
    const found = await findNote(title);

    // Small models pick this tool for "delete the medicine reminder" too, so cancel that reminder instead.
    if ('problem' in found && /\breminder\b/i.test(title)) {
      const reminder = findByTitle(await window.piko.reminders.list(), title, 'reminder');
      if ('item' in reminder) {
        await window.piko.reminders.cancel(reminder.item.id);
        return `Cancelled the reminder "${reminder.item.title}".`;
      }
    }
    if ('problem' in found) return found.problem;

    await window.piko.notes.delete(found.item.id);
    return `Deleted the note "${found.item.title}".`;
  },
  {
    name: 'delete_note',
    description: 'Permanently delete a note. Only when the user asks to delete it.',
    schema: z.object({ title: titleField }),
  }
);

export const notesTools = [listNotesTool, readNoteTool, createNoteTool, addToNoteTool, editNoteTool, deleteNoteTool];
