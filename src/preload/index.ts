import { contextBridge, ipcRenderer } from 'electron';

// Types come from the main process, where the data lives. `import type` adds no code to the preload.
import type { AppSettings } from '../main/app-settings';
import type { Note, NoteChanges } from '../main/notepad';
import type { Reminder, Repeat } from '../main/reminders';
import type { OllamaStatus } from '../main/ollama-install';
import type { ModelOption, ModelPullStatus } from '../main/ollama-models';
import type { HardwareStatus } from '../main/system-checks';
import type { PikoLayout } from '../main/piko-window';
import type { listTools, ToolResult } from '../main/tools';

// Everything Piko's windows can ask the main process for, as `window.piko`.
const api = {
  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
    completeSetup: (activeModel: string, provider?: string): Promise<AppSettings> =>
      ipcRenderer.invoke('settings:complete-setup', activeModel, provider),
    saveApiKey: (provider: string, key: string): Promise<void> =>
      ipcRenderer.invoke('settings:save-api-key', provider, key),
    getApiKey: (provider: string): Promise<string | null> => ipcRenderer.invoke('settings:get-api-key', provider),
    resetSetup: (): Promise<AppSettings> => ipcRenderer.invoke('settings:reset-setup'),
  },
  notes: {
    list: (): Promise<Note[]> => ipcRenderer.invoke('notes:list'),
    get: (id: string): Promise<Note> => ipcRenderer.invoke('notes:get', id),
    create: (title: string, content?: string): Promise<Note> =>
      ipcRenderer.invoke('notes:create', title, content),
    update: (id: string, changes: NoteChanges): Promise<Note> =>
      ipcRenderer.invoke('notes:update', id, changes),
    delete: (id: string): Promise<void> => ipcRenderer.invoke('notes:delete', id),
  },
  reminders: {
    list: (): Promise<Reminder[]> => ipcRenderer.invoke('reminders:list'),
    create: (title: string, dueAt: string, repeat?: Repeat): Promise<Reminder> =>
      ipcRenderer.invoke('reminders:create', title, dueAt, repeat),
    cancel: (id: string): Promise<void> => ipcRenderer.invoke('reminders:cancel', id),
    snooze: (title: string, minutes: number): Promise<Reminder> =>
      ipcRenderer.invoke('reminders:snooze', title, minutes),
    getRinging: (): Promise<Reminder | null> => ipcRenderer.invoke('reminders:get-ringing'),
    stopRinging: (): Promise<void> => ipcRenderer.invoke('reminders:stop-ringing'),
    onRing: (callback: (reminder: Reminder) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, reminder: Reminder) => {
        callback(reminder);
      };
      ipcRenderer.on('reminders:ring', listener);
      return () => {
        ipcRenderer.removeListener('reminders:ring', listener);
      };
    },
  },
  screenshot: {
    capture: (): Promise<string> => ipcRenderer.invoke('screenshot:capture'),
  },
  tools: {
    list: (): Promise<ReturnType<typeof listTools>> => ipcRenderer.invoke('tools:list'),
    /** Runs one agent tool from main/tools/ in the main process. */
    run: (name: string, args: object): Promise<ToolResult> => ipcRenderer.invoke('tools:run', name, args),
  },
  piko: {
    isOpen: (): Promise<boolean> => ipcRenderer.invoke('piko:is-open'),
    launch: (): Promise<void> => ipcRenderer.invoke('piko:launch'),
    close: (): Promise<void> => ipcRenderer.invoke('piko:close'),
    showMenu: (listening: boolean | null): void => ipcRenderer.send('piko:show-menu', listening),
    onToggleListening: (callback: () => void) => {
      const listener = () => callback();
      ipcRenderer.on('piko:toggle-listening', listener);
      return () => {
        ipcRenderer.removeListener('piko:toggle-listening', listener);
      };
    },
    moveTo: (x: number, y: number): void => ipcRenderer.send('piko:move', x, y),
    setLayout: (layout: PikoLayout): void => ipcRenderer.send('piko:set-layout', layout),
    onVisibilityChange: (callback: (open: boolean) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, open: boolean) => {
        callback(open);
      };
      ipcRenderer.on('piko:visibility-changed', listener);
      return () => {
        ipcRenderer.removeListener('piko:visibility-changed', listener);
      };
    },
  },
  voice: {
    modelsReady: (): Promise<boolean> => ipcRenderer.invoke('voice:models-ready'),
    prepare: (): Promise<void> => ipcRenderer.invoke('voice:prepare'),
    onSetupProgress: (callback: (percent: number) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, percent: number) => {
        callback(percent);
      };
      ipcRenderer.on('voice:setup-progress', listener);
      return () => {
        ipcRenderer.removeListener('voice:setup-progress', listener);
      };
    },
    sendAudio: (samples: Float32Array): void => ipcRenderer.send('voice:audio', samples),
    resetListening: (): void => ipcRenderer.send('voice:reset'),
    onTranscript: (callback: (text: string) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, text: string) => {
        callback(text);
      };
      ipcRenderer.on('voice:transcript', listener);
      return () => {
        ipcRenderer.removeListener('voice:transcript', listener);
      };
    },
    speak: (text: string): Promise<{ samples: Float32Array; sampleRate: number }> =>
      ipcRenderer.invoke('voice:speak', text),
  },
  system: {
    getInfo: (): Promise<{ os: string; home: string }> => ipcRenderer.invoke('system:get-info'),
    checkOllama: (): Promise<boolean> => ipcRenderer.invoke('system:check-ollama'),
    getHardware: (): Promise<HardwareStatus> => ipcRenderer.invoke('system:get-hardware'),
    installOllama: (): Promise<void> => ipcRenderer.invoke('system:install-ollama'),
    cancelInstallOllama: (): Promise<void> => ipcRenderer.invoke('system:cancel-install-ollama'),
    onInstallOllamaStatus: (callback: (status: OllamaStatus) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, status: OllamaStatus) => {
        callback(status);
      };
      ipcRenderer.on('system:install-ollama-status', listener);
      return () => {
        ipcRenderer.removeListener('system:install-ollama-status', listener);
      };
    },

    listModelOptions: (): Promise<ModelOption[]> => ipcRenderer.invoke('system:list-model-options'),
    listInstalledModels: (): Promise<string[]> => ipcRenderer.invoke('system:list-installed-models'),
    pullModel: (modelName: string): Promise<void> => ipcRenderer.invoke('system:pull-model', modelName),
    onPullModelStatus: (callback: (status: ModelPullStatus) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, status: ModelPullStatus) => {
        callback(status);
      };
      ipcRenderer.on('system:pull-model-status', listener);
      return () => {
        ipcRenderer.removeListener('system:pull-model-status', listener);
      };
    },
  },
};

contextBridge.exposeInMainWorld('piko', api);

/** The type of `window.piko` (see renderer/piko.d.ts). */
export type PikoApi = typeof api;
