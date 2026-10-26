import { app } from 'electron';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export type NoteChanges = Partial<Pick<Note, 'title' | 'content'>>;

const NOTE_ID = /^[0-9a-f-]{36}$/;

function notesDir() {
  return path.join(app.getPath('userData'), 'notes');
}

function notePath(id: string) {
  if (!NOTE_ID.test(id)) {
    throw new Error(`Invalid note id: ${id}`);
  }
  return path.join(notesDir(), `${id}.json`);
}

async function writeNote(note: Note) {
  const target = notePath(note.id);
  await fs.mkdir(notesDir(), { recursive: true });
  await fs.writeFile(`${target}.tmp`, JSON.stringify(note, null, 2));
  await fs.rename(`${target}.tmp`, target);

  return note;
}

export async function listNotes() {
  await fs.mkdir(notesDir(), { recursive: true });
  const files = (await fs.readdir(notesDir())).filter((file) => file.endsWith('.json'));

  const notes = await Promise.all(
    files.map((file) => getNote(path.basename(file, '.json')).catch(() => null))
  );

  return notes.filter((note): note is Note => note !== null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getNote(id: string) {
  const raw = await fs.readFile(notePath(id), 'utf8');
  return JSON.parse(raw) as Note;
}

export async function createNote(title: string, content = '') {
  const now = new Date().toISOString();

  return writeNote({
    id: randomUUID(),
    title,
    content,
    createdAt: now,
    updatedAt: now,
  });
}

export async function updateNote(id: string, changes: NoteChanges) {
  const note = await getNote(id);

  return writeNote({
    ...note,
    ...(changes.title !== undefined && { title: changes.title }),
    ...(changes.content !== undefined && { content: changes.content }),
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteNote(id: string) {
  await fs.rm(notePath(id), { force: true });
}
