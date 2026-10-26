import type { PikoApi } from '../preload';

// Data types live in the main process; they're re-exported here so the renderer has one place to import from.
export type { AppSettings } from '../main/app-settings';
export type { Note, NoteChanges } from '../main/notepad';
export type { Reminder, Repeat } from '../main/reminders';
export type { ModelOption } from '../main/ollama-models';
export type { HardwareStatus } from '../main/system-checks';
export type { OllamaStatus as InstallStatus } from '../main/ollama-install';

declare global {
  interface Window {
    /** Everything the main process offers, exposed by the preload script. */
    piko: PikoApi;
  }
}
