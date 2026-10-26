import { useCallback, useEffect, useState } from 'react';
import { Loader2, NotepadText, Plus } from 'lucide-react';
import type { Note, NoteChanges } from '../../../piko';
import Card from '../components/card';
import PageHeader from '../components/pageHeader';
import StickyNote from '../components/stickyNote';

function NotesPage() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadNotes = useCallback(() => {
    window.piko.notes
      .list()
      .then(setNotes)
      .catch(() => setError("Couldn't load your notes."));
  }, []);

  // Piko can change notes from its own window, so reload when the dashboard regains focus.
  useEffect(() => {
    loadNotes();
    window.addEventListener('focus', loadNotes);
    return () => window.removeEventListener('focus', loadNotes);
  }, [loadNotes]);

  const run = async (action: () => Promise<void>, message: string) => {
    setError(null);
    try {
      await action();
    } catch {
      setError(message);
    }
  };

  const addNote = () =>
    run(async () => {
      const note = await window.piko.notes.create('Untitled');
      setNotes((current) => [note, ...(current ?? [])]);
      setEditingId(note.id);
    }, "Couldn't create the note.");

  const saveNote = (id: string, changes: NoteChanges) =>
    run(async () => {
      const updated = await window.piko.notes.update(id, changes);
      setNotes((current) => [updated, ...(current ?? []).filter((note) => note.id !== id)]);
      setEditingId(null);
    }, "Couldn't save the note.");

  const deleteNote = (id: string) =>
    run(async () => {
      await window.piko.notes.delete(id);
      setNotes((current) => (current ?? []).filter((note) => note.id !== id));
    }, "Couldn't delete the note.");

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <PageHeader title="Notes" description="Jot things down, or ask Piko to take notes for you." />
        <button
          type="button"
          onClick={addNote}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] bg-[#6342ED] px-3.5 text-[11px] font-medium text-white transition hover:bg-[#5635DF]"
        >
          <Plus size={13} strokeWidth={2.4} />
          New note
        </button>
      </div>

      {error && <p className="mb-3 text-[11px] text-red-600">{error}</p>}

      {notes === null && !error && (
        <div className="flex h-[200px] items-center justify-center">
          <Loader2 size={16} strokeWidth={2.4} className="animate-spin text-[#9B96A3]" />
        </div>
      )}

      {notes?.length === 0 && (
        <Card className="flex h-[260px] flex-col items-center justify-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#E9E5F5]">
            <NotepadText size={20} strokeWidth={2} className="text-[#6342ED]" />
          </div>
          <p className="text-[12px] font-semibold text-[#302C39]">No notes yet</p>
          <p className="mt-1 text-[10px] text-[#716C79]">Create one here, or ask Piko to note something down.</p>
        </Card>
      )}

      {notes && notes.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-5">
          {notes.map((note) => (
            <StickyNote
              key={note.id}
              note={note}
              editing={editingId === note.id}
              onEdit={() => setEditingId(note.id)}
              onCancel={() => setEditingId(null)}
              onSave={(changes) => saveNote(note.id, changes)}
              onDelete={() => deleteNote(note.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default NotesPage;
