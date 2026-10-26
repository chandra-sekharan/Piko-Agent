import { useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import type { Note, NoteChanges } from '../../../piko';

const PAPER_COLORS = ['#FFF3B0', '#FFDDE6', '#D8F3E3', '#E5DEFF', '#D9ECFF'];
const TILTS = ['-1.2deg', '0.8deg', '-0.4deg', '1.3deg', '-0.9deg'];

// Derived from the id so a note keeps its look when the list reorders.
function paperStyle(id: string) {
  const hash = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return {
    backgroundColor: PAPER_COLORS[hash % PAPER_COLORS.length],
    '--note-tilt': TILTS[hash % TILTS.length],
  } as React.CSSProperties;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function StickyNote({
  note,
  editing,
  onEdit,
  onCancel,
  onSave,
  onDelete,
}: {
  note: Note;
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (changes: NoteChanges) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const startEditing = () => {
    setTitle(note.title);
    setContent(note.content);
    onEdit();
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ title: title.trim() || 'Untitled', content });
    } finally {
      setSaving(false);
    }
  };

  const iconButton =
    'flex h-6 w-6 items-center justify-center rounded-[5px] text-[#5A5466] transition hover:bg-black/[0.07] hover:text-[#292531]';

  return (
    <div
      className="sticky-note group relative flex min-h-[220px] flex-col rounded-[3px] px-4 pt-2 pb-3 shadow-[0_1px_2px_rgba(45,38,70,0.08),0_6px_14px_rgba(45,38,70,0.08)]"
      style={paperStyle(note.id)}
    >
      <div className="sticky-note-punches -mx-2 mb-3" />

      {editing ? (
        <>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            autoFocus
            className="w-full bg-transparent text-[13px] font-semibold text-[#292531] outline-none placeholder:text-[#292531]/35"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
              if (e.key === 'Escape') onCancel();
            }}
            placeholder="Write something..."
            className="mt-1.5 w-full flex-1 resize-none bg-transparent text-[11px] leading-[22px] text-[#3A3545] outline-none placeholder:text-[#3A3545]/35"
          />
          <div className="mt-2 flex justify-end gap-1">
            <button type="button" title="Cancel" aria-label="Cancel" onClick={onCancel} className={iconButton}>
              <X size={13} strokeWidth={2.3} />
            </button>
            <button
              type="button"
              title="Save"
              aria-label="Save"
              disabled={saving}
              onClick={save}
              className={`${iconButton} text-[#6342ED] hover:text-[#5635DF]`}
            >
              <Check size={13} strokeWidth={2.5} />
            </button>
          </div>
        </>
      ) : (
        <>
          <h3 className="truncate text-[13px] font-semibold text-[#292531]">{note.title}</h3>
          <p className="mt-1.5 flex-1 overflow-hidden text-[11px] leading-[22px] whitespace-pre-wrap text-[#3A3545] line-clamp-6">
            {note.content || <span className="text-[#3A3545]/40">Empty note</span>}
          </p>

          <div className="mt-2 flex items-center justify-between">
            <span className="text-[9px] text-[#5A5466]/70">{formatDate(note.updatedAt)}</span>

            {confirmingDelete ? (
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-medium text-red-600">Delete?</span>
                <button
                  type="button"
                  title="Keep note"
                  aria-label="Keep note"
                  onClick={() => setConfirmingDelete(false)}
                  className={iconButton}
                >
                  <X size={13} strokeWidth={2.3} />
                </button>
                <button
                  type="button"
                  title="Delete note"
                  aria-label="Delete note"
                  onClick={onDelete}
                  className={`${iconButton} text-red-600 hover:text-red-700`}
                >
                  <Check size={13} strokeWidth={2.5} />
                </button>
              </div>
            ) : (
              <div className="flex gap-1 opacity-60 transition group-hover:opacity-100">
                <button type="button" title="Edit" aria-label="Edit note" onClick={startEditing} className={iconButton}>
                  <Pencil size={12} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  title="Delete"
                  aria-label="Delete note"
                  onClick={() => setConfirmingDelete(true)}
                  className={`${iconButton} hover:text-red-600`}
                >
                  <Trash2 size={12} strokeWidth={2.2} />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default StickyNote;
