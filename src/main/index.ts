import { app, BrowserWindow, ipcMain } from 'electron';
import started from 'electron-squirrel-startup';
import path from 'node:path';
import { checkOllamaInstalled, getHardwareStatus } from './system-checks';
import { ensureOllamaInstalled , OllamaStatus } from './ollama-install';
import { AVAILABLE_MODELS, listInstalledModels, pullModel, ModelPullStatus } from './ollama-models';
import { loadSettings, updateSettings } from './app-settings';
import { getApiKey, saveApiKey } from './api-keys';
import { createNote, deleteNote, getNote, listNotes, updateNote, type NoteChanges } from './notepad';
import { captureScreen } from './screenshot';
import { z } from 'zod';
import { listTools, runTool } from './tools';
import { closeBrowser } from './tools/browser';
import {
  cancelReminder,
  createReminder,
  listReminders,
  snoozeReminder,
  startReminderClock,
  type Reminder,
  type Repeat,
} from './reminders';
import {
  closePiko,
  isPikoOpen,
  launchPiko,
  loadRenderer,
  sendToPiko,
  movePiko,
  setPikoLayout,
  showPikoMenu,
  type PikoLayout,
} from './piko-window';
import { areVoiceModelsReady } from './voice/voice-models';
import { acceptAudio, prepareVoice, resetListening, speak, unloadVoice } from './voice/voice-engine';

if (started) {
  app.quit();
}

ipcMain.handle('settings:get', () => loadSettings());
ipcMain.handle('settings:complete-setup', (_event, activeModel: string, provider: unknown) =>
  updateSettings({ setupComplete: true, activeModel, provider: typeof provider === 'string' ? provider : 'ollama' })
);

const apiProvider = z.enum(['openai', 'anthropic', 'google', 'openrouter']);
ipcMain.handle('settings:save-api-key', (_event, provider: unknown, key: unknown) =>
  saveApiKey(apiProvider.parse(provider), z.string().trim().min(1).max(500).parse(key))
);
ipcMain.handle('settings:get-api-key', (_event, provider: unknown) => getApiKey(apiProvider.parse(provider)));
ipcMain.handle('settings:reset-setup', () =>
  updateSettings({ setupComplete: false })
);

ipcMain.handle('notes:list', () => listNotes());
ipcMain.handle('notes:get', (_event, id: string) => getNote(id));
ipcMain.handle('notes:create', (_event, title: string, content?: string) => createNote(title, content));
ipcMain.handle('notes:update', (_event, id: string, changes: NoteChanges) => updateNote(id, changes));
ipcMain.handle('notes:delete', (_event, id: string) => deleteNote(id));

ipcMain.handle('screenshot:capture', () => captureScreen());

// Every agent tool (main/tools/) goes through these channels; main/tools checks the name and input.
ipcMain.handle('tools:list', () => listTools());
ipcMain.handle('tools:run', (_event, name: unknown, args: unknown) => runTool(name, args));

ipcMain.handle('system:get-info', () => ({
  os: { linux: 'Linux', darwin: 'macOS', win32: 'Windows' }[process.platform as string] ?? process.platform,
  home: app.getPath('home'),
}));

// The reminder that is ringing right now. Piko asks for it when his window opens,
// because a reminder can open Piko before he's ready to hear the 'reminders:ring' message.
let ringing: Reminder | null = null;

ipcMain.handle('reminders:list', () => listReminders());
ipcMain.handle('reminders:create', (_event, title: string, dueAt: string, repeat?: Repeat) =>
  createReminder(title, dueAt, repeat)
);
ipcMain.handle('reminders:cancel', (_event, id: string) => cancelReminder(id));
ipcMain.handle('reminders:snooze', (_event, title: string, minutes: number) => snoozeReminder(title, minutes));
ipcMain.handle('reminders:get-ringing', () => ringing);
ipcMain.handle('reminders:stop-ringing', () => {
  ringing = null;
});

ipcMain.handle('piko:is-open', () => isPikoOpen());
// Piko can be opened from the dashboard or by a reminder, so tell every window when he shows or hides.
function openPiko() {
  launchPiko((open) => {
    if (!open) {
      unloadVoice();
      // Hiding Piko silences a ringing reminder, so it doesn't ring again when he comes back.
      ringing = null;
    }
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) window.webContents.send('piko:visibility-changed', open);
    }
  });
}

ipcMain.handle('piko:launch', () => openPiko());
ipcMain.handle('piko:close', () => closePiko());
ipcMain.on('piko:show-menu', (event, listening: boolean | null) => {
  showPikoMenu(listening, () => {
    if (!event.sender.isDestroyed()) event.sender.send('piko:toggle-listening');
  });
});
ipcMain.on('piko:move', (_event, x: number, y: number) => movePiko(x, y));
ipcMain.on('piko:set-layout', (_event, layout: PikoLayout) => setPikoLayout(layout));

ipcMain.handle('voice:models-ready', () => areVoiceModelsReady());
ipcMain.handle('voice:prepare', (event) =>
  prepareVoice((percent) => {
    if (!event.sender.isDestroyed()) event.sender.send('voice:setup-progress', percent);
  })
);
ipcMain.on('voice:audio', (event, samples: unknown) => {
  if (!(samples instanceof Float32Array)) return;
  acceptAudio(samples, (text) => {
    if (!event.sender.isDestroyed()) event.sender.send('voice:transcript', text);
  });
});
ipcMain.on('voice:reset', () => resetListening());
ipcMain.handle('voice:speak', (_event, text: unknown) => speak(z.string().min(1).max(2000).parse(text)));

ipcMain.handle('system:check-ollama', () => checkOllamaInstalled());
ipcMain.handle('system:get-hardware', () => getHardwareStatus());

let ollamaInstallController: AbortController | null = null;

ipcMain.handle('system:install-ollama', async (event) => {
  if (ollamaInstallController) {
    throw new Error('Ollama installation is already in progress');
  }

  const controller = new AbortController();
  ollamaInstallController = controller;

  try {
    await new Promise<void>((resolve, reject) => {
      ensureOllamaInstalled((status: OllamaStatus) => {
        event.sender.send('system:install-ollama-status', status);

        if (status.state === 'done') {
          resolve();
        } else if (status.state === 'failed' || status.state === 'cancelled') {
          reject(new Error(status.message));
        }
      }, controller.signal).catch((error) => {
        reject(error);
      });
    });
  } finally {
    ollamaInstallController = null;
  }
});

ipcMain.handle('system:cancel-install-ollama', () => {
  ollamaInstallController?.abort();
});

ipcMain.handle('system:list-model-options', () => AVAILABLE_MODELS);
ipcMain.handle('system:list-installed-models', () => listInstalledModels());

ipcMain.handle('system:pull-model', async (event, modelName: string) => {
  return new Promise<void>((resolve, reject) => {
    pullModel(modelName, (status: ModelPullStatus) => {
      event.sender.send('system:pull-model-status', status);

      if (status.state === 'done') {
        resolve();
      } else if (status.state === 'failed') {
        reject(new Error(status.message));
      }
    }).catch((error) => {
      reject(error);
    });
  });
});

app.disableHardwareAcceleration();

const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 960,
    height: 640,
    minWidth: 720,
    minHeight: 480,
    title: 'Piko',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.on('closed', () => closePiko());
  loadRenderer(mainWindow);
};

app.whenReady().then(() => {
  createWindow();

  startReminderClock((reminder) => {
    ringing = reminder;
    if (isPikoOpen()) sendToPiko('reminders:ring', reminder);
    else openPiko();
  });
});

// Close Piko's browser window when Piko quits.
app.on('before-quit', () => {
  void closeBrowser();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
