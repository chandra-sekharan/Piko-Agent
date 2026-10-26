import { BrowserWindow, Menu, screen } from 'electron';
import path from 'node:path';


const PIKO_SIZE = 260;
const SCREEN_MARGIN = 24;


export type PikoLayout = 'compact' | 'bubble' | 'chat';

const LAYOUT_SIZES: Record<PikoLayout, { width: number; height: number }> = {
  compact: { width: PIKO_SIZE, height: PIKO_SIZE },
  bubble: { width: 300, height: 300 },
  chat: { width: 360, height: 520 },
};

let pikoWindow: BrowserWindow | null = null;

export function loadRenderer(window: BrowserWindow, hash?: string) {
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    window.loadURL(hash ? `${MAIN_WINDOW_VITE_DEV_SERVER_URL}#${hash}` : MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    window.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
      hash ? { hash } : undefined,
    );
  }
}

export function isPikoOpen() {
  return pikoWindow !== null;
}


export function launchPiko(onVisibilityChange: (open: boolean) => void) {
  if (pikoWindow) {
    pikoWindow.show();
    return;
  }

  const { workArea } = screen.getPrimaryDisplay();

  pikoWindow = new BrowserWindow({
    width: PIKO_SIZE,
    height: PIKO_SIZE,
    x: workArea.x + workArea.width - PIKO_SIZE - SCREEN_MARGIN,
    y: workArea.y + workArea.height - PIKO_SIZE - SCREEN_MARGIN,
    transparent: true,
    frame: false,
    resizable: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    title: 'Piko',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  pikoWindow.setAlwaysOnTop(true, 'floating');
  pikoWindow.setVisibleOnAllWorkspaces(true);

  pikoWindow.on('closed', () => {
    pikoWindow = null;
    onVisibilityChange(false);
  });

  loadRenderer(pikoWindow, 'piko');
  onVisibilityChange(true);
}

export function closePiko() {
  pikoWindow?.close();
}

export function sendToPiko(channel: string, ...args: unknown[]) {
  pikoWindow?.webContents.send(channel, ...args);
}


let hiddenForWork = false;

export async function hidePiko() {
  if (!pikoWindow?.isVisible()) return;
  pikoWindow.hide();
  hiddenForWork = true;
  await new Promise((resolve) => setTimeout(resolve, 150));
}

/**
 * Brings Piko back, only if hidePiko hid him. show() rather than showInactive(): GNOME announces a window
 * that comes back without focus with a "Piko is ready" notification.
 */
export function showPiko() {
  if (!hiddenForWork || !pikoWindow || pikoWindow.isDestroyed()) return;
  hiddenForWork = false;
  pikoWindow.show();
  pikoWindow.setAlwaysOnTop(true, 'floating');
}

/** Where Piko is on the screen, if he's showing. */
export function pikoBounds() {
  return pikoWindow?.isVisible() ? pikoWindow.getBounds() : null;
}

/** True when the user is typing in Piko's chat: keys would go to him, not the app. */
export function isPikoFocused() {
  return pikoWindow?.isFocused() ?? false;
}

/** Lets mouse clicks go through Piko to the window under him (for the mouse tool), without hiding him. */
export function letClicksThrough(on: boolean) {
  pikoWindow?.setIgnoreMouseEvents(on);
}

export function setPikoLayout(layout: PikoLayout) {
  if (!pikoWindow) return;

  const bounds = pikoWindow.getBounds();
  const { width, height } = LAYOUT_SIZES[layout];

  const { workArea } = screen.getDisplayMatching(bounds);
  const right = Math.max(bounds.x + bounds.width, workArea.x + width);
  const bottom = Math.max(bounds.y + bounds.height, workArea.y + height);

  pikoWindow.setBounds({
    x: Math.min(right, workArea.x + workArea.width) - width,
    y: Math.min(bottom, workArea.y + workArea.height) - height,
    width,
    height,
  });
}

export function movePiko(x: number, y: number) {
  pikoWindow?.setPosition(Math.round(x), Math.round(y));
}

export function showPikoMenu(listening: boolean | null, onToggleListening: () => void) {
  if (!pikoWindow) return;

  Menu.buildFromTemplate([
    {
      label: listening === null ? 'Voice starting...' : listening ? 'Stop listening' : 'Start listening',
      enabled: listening !== null,
      click: onToggleListening,
    },
    { type: 'separator' },
    { label: 'Hide Piko', click: () => closePiko() },
  ]).popup({ window: pikoWindow });
}
