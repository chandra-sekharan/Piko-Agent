import { shell } from 'electron';
import { execFile, spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { isPikoFocused, letClicksThrough, pikoBounds } from '../piko-window';
import { grabScreen } from '../screenshot';
import { exists, fromHome, home, text } from './files';

/*
 * The desktop: finding and opening things, windows, the screen, the mouse and the keyboard.
 * Linux (X11) uses wmctrl, xdotool and gtk-launch; Windows uses PowerShell.
 */

const exec = promisify(execFile);
const isWindows = process.platform === 'win32';

const MAX_RESULTS = 20;
const MAX_DEPTH = 6;
const MAX_FOLDERS = 5000; // keeps a search for something that doesn't exist from walking the whole disk
const SKIPPED_FOLDERS = new Set(['node_modules', 'snap']);
const SCREEN_WIDTH = 1280; // see_screen pictures are scaled down to this width
const windowName = text(200, 'Part of the window title, like "Firefox" or "audit.xlsx"');

const powershell = (script: string) => exec('powershell.exe', ['-NoProfile', '-Command', script], { windowsHide: true });
// Single quotes inside a PowerShell '...' string are written twice.
const psText = (value: string) => `'${value.replace(/'/g, "''")}'`;

/* ---- Finding things ---- */

const FILLER_WORDS = new Set(['a', 'the', 'my', 'from', 'in', 'of', 'file', 'folder', 'sheet', 'document']);


async function findFiles(query: string) {
  const allWords = query.toLowerCase().split(/[\s_.\-/\\]+/).filter(Boolean);
  const words = allWords.filter((word) => !FILLER_WORDS.has(word));
  if (words.length === 0) words.push(...allWords);

  const found: string[] = [];
  let folders = [home()];
  let scanned = 0;

  for (let depth = 0; depth < MAX_DEPTH && folders.length > 0 && found.length < MAX_RESULTS; depth++) {
    const next: string[] = [];
    for (const folder of folders) {
      if (++scanned > MAX_FOLDERS) return found;
      for (const entry of await fs.readdir(folder, { withFileTypes: true }).catch(() => [])) {
        if (entry.name.startsWith('.') || SKIPPED_FOLDERS.has(entry.name)) continue;
        const full = path.join(folder, entry.name);
        const pathText = fromHome(full).toLowerCase();
        const name = entry.name.toLowerCase();
        if (found.length < MAX_RESULTS && words.every((word) => pathText.includes(word)) && words.some((word) => name.includes(word))) {
          found.push(fromHome(full) + (entry.isDirectory() ? '/' : ''));
        }
        if (entry.isDirectory()) next.push(full);
      }
    }
    folders = next;
  }
  return found;
}

/** Installed apps: name and the file that starts it (.desktop on Linux, a Start Menu shortcut on Windows). */
async function listApps() {
  const apps: { name: string; file: string }[] = [];

  if (isWindows) {
    const menus = [
      path.join(process.env.ProgramData ?? 'C:\\ProgramData', 'Microsoft/Windows/Start Menu/Programs'),
      path.join(process.env.APPDATA ?? '', 'Microsoft/Windows/Start Menu/Programs'),
    ];
    for (const menu of menus) {
      for (const file of await fs.readdir(menu, { recursive: true }).catch(() => [])) {
        if (file.endsWith('.lnk')) apps.push({ name: path.basename(file, '.lnk'), file: path.join(menu, file) });
      }
    }
    return apps;
  }

  const folders = [
    '/usr/share/applications',
    path.join(home(), '.local/share/applications'),
    '/var/lib/flatpak/exports/share/applications',
    '/var/lib/snapd/desktop/applications',
  ];
  for (const folder of folders) {
    for (const file of await fs.readdir(folder).catch(() => [])) {
      if (!file.endsWith('.desktop')) continue;
      const entry = await fs.readFile(path.join(folder, file), 'utf8').catch(() => '');
      const name = entry.match(/^Name=(.+)$/m)?.[1];
      if (name && !/^NoDisplay=true$/m.test(entry)) apps.push({ name, file: path.join(folder, file) });
    }
  }
  return apps;
}

async function findApps(query: string) {
  const wanted = query.toLowerCase();
  return (await listApps()).filter((app) => app.name.toLowerCase().includes(wanted));
}

const findInput = z.object({
  query: text(200, 'Words from the name and its folders, like "audit", or an app name like "spotify"'),
  kind: z.enum(['file', 'app']).optional().describe('"app" for installed apps; files and folders if not said'),
});

async function find({ query, kind }: z.infer<typeof findInput>) {
  if (kind === 'app') {
    const apps = (await findApps(query)).slice(0, MAX_RESULTS).map((app) => app.name);
    return apps.length > 0 ? `Apps: ${apps.join(', ')}.` : `No installed app matches "${query}".`;
  }
  const files = await findFiles(query);
  return files.length > 0 ? `Found (paths from home): ${files.join(', ')}` : `Nothing in the home folder matches "${query}".`;
}

/* ---- Opening things ---- */

/**
 * Starts a program and doesn't wait for it. On Linux, Electron's shell.openPath only returns once the
 * opened app is closed again, so opening a spreadsheet left the chat waiting forever.
 */
function launch(command: string, args: string[]) {
  const child = spawn(command, args, { detached: true, stdio: 'ignore' });
  child.on('error', () => undefined); // e.g. xdg-open missing: nothing to wait for either way
  child.unref();
}

const openInput = z.object({ target: text(1000, 'A file or folder path from find, an app name, or a web address') });

async function open({ target }: z.infer<typeof openInput>) {
  if (/^(https?:\/\/|www\.)/i.test(target)) {
    const url = target.startsWith('www.') ? `https://${target}` : target;
    if (isWindows) await shell.openExternal(url);
    else launch('xdg-open', [url]);
    return `Opened ${target}.`;
  }

  const file = path.resolve(home(), target);
  if (await exists(file)) {
    if (isWindows) {
      const problem = await shell.openPath(file);
      if (problem) throw new Error(problem);
    } else {
      launch('xdg-open', [file]);
    }
    return `Opened ${target}.`;
  }

  const apps = await findApps(target);
  const app = apps.find((each) => each.name.toLowerCase() === target.toLowerCase()) ?? (apps.length === 1 ? apps[0] : null);
  if (!app) {
    if (apps.length > 1) return `Which one? ${apps.slice(0, 10).map((each) => each.name).join(', ')}.`;
    throw new Error(`"${target}" isn't a file, folder, web address or installed app. Try find first.`);
  }

  if (isWindows) await shell.openPath(app.file);
  else launch('gtk-launch', [path.basename(app.file, '.desktop')]);
  return `Opened ${app.name}.`;
}

/* ---- Windows ---- */

async function listWindows() {
  if (isWindows) {
    const { stdout } = await powershell(
      'Get-Process | Where-Object MainWindowTitle | ForEach-Object { $_.ProcessName + ": " + $_.MainWindowTitle }'
    );
    return stdout.trim() || 'No open windows.';
  }
  // Each line: id, desktop, computer name, title.
  const { stdout } = await exec('wmctrl', ['-l']);
  const titles = stdout
    .split('\n')
    .map((line) => line.split(/\s+/).slice(3).join(' '))
    .filter(Boolean);
  return titles.length > 0 ? titles.join('\n') : 'No open windows.';
}

const windowInput = z.object({ window: windowName });

async function focusWindow({ window }: z.infer<typeof windowInput>) {
  if (isWindows) {
    const { stdout } = await powershell(`(New-Object -ComObject WScript.Shell).AppActivate(${psText(window)})`);
    if (stdout.trim() !== 'True') throw new Error(`No window called "${window}". List the windows to see their titles.`);
  } else {
    await exec('wmctrl', ['-a', window]).catch(() => {
      throw new Error(`No window called "${window}". List the windows to see their titles.`);
    });
  }
  return `"${window}" is in front.`;
}

async function closeWindow({ window }: z.infer<typeof windowInput>) {
  if (isWindows) {
    await powershell(
      `Get-Process | Where-Object { $_.MainWindowTitle -like ${psText(`*${window}*`)} } | ForEach-Object { [void]$_.CloseMainWindow() }`
    );
  } else {
    await exec('wmctrl', ['-c', window]).catch(() => {
      throw new Error(`No window called "${window}". List the windows to see their titles.`);
    });
  }
  return `Asked "${window}" to close.`;
}

/* ---- Screen ---- */

// Where the last see_screen picture was taken, so mouse positions in it can be turned into screen positions.
let lastScreen: { left: number; top: number; scale: number } | null = null;

async function seeScreen() {
  const { picture, display } = await grabScreen();
  const { bounds, scaleFactor } = display;

  const small = picture.resize({ width: Math.min(SCREEN_WIDTH, picture.getSize().width) });
  const { width, height } = small.getSize();
  // xdotool works in real pixels; PowerShell (not DPI-aware) in Windows' scaled ones.
  const pixels = isWindows ? 1 : scaleFactor;
  const scale = (bounds.width * pixels) / width;
  lastScreen = { left: bounds.x * pixels, top: bounds.y * pixels, scale };

  // Piko stays on screen (hiding him made the screen flicker), so the model is told which part is him.
  let text = `The screen, shown at ${width}x${height} pixels.`;
  const piko = pikoBounds();
  if (piko) {
    const x = (value: number) => Math.round((value * pixels - bounds.x * pixels) / scale);
    const y = (value: number) => Math.round((value * pixels - bounds.y * pixels) / scale);
    text += ` The penguin from ${x(piko.x)},${y(piko.y)} to ${x(piko.x + piko.width)},${y(piko.y + piko.height)} is you (Piko): ignore it.`;
  }
  return { text, image: small.toDataURL() };
}

/* ---- Mouse and keyboard ---- */

const MOUSE_LINUX = {
  click: ['click', '1'],
  double_click: ['click', '--repeat', '2', '1'],
  right_click: ['click', '3'],
  move: [],
  scroll_up: ['click', '--repeat', '5', '4'],
  scroll_down: ['click', '--repeat', '5', '5'],
};

// Windows mouse_event flags: [button down, button up, how many clicks] or a wheel turn.
const MOUSE_WINDOWS = {
  click: '[M]::mouse_event(2,0,0,0,0); [M]::mouse_event(4,0,0,0,0)',
  double_click: '1..2 | % { [M]::mouse_event(2,0,0,0,0); [M]::mouse_event(4,0,0,0,0) }',
  right_click: '[M]::mouse_event(8,0,0,0,0); [M]::mouse_event(16,0,0,0,0)',
  move: '',
  scroll_up: '[M]::mouse_event(2048,0,0,600,0)',
  scroll_down: '[M]::mouse_event(2048,0,0,-600,0)',
};

const mouseInput = z.object({
  action: z.enum(['click', 'double_click', 'right_click', 'move', 'scroll_up', 'scroll_down']),
  x: z.number().int().min(0).max(10000).describe('Pixels from the left of the see_screen picture'),
  y: z.number().int().min(0).max(10000).describe('Pixels from the top of the see_screen picture'),
  window: windowName.optional().describe('Window to bring to the front first'),
});

async function mouse({ action, x, y, window }: z.infer<typeof mouseInput>) {
  if (!lastScreen) throw new Error('Call see_screen first, then use positions from its picture.');
  const screenX = Math.round(lastScreen.left + x * lastScreen.scale);
  const screenY = Math.round(lastScreen.top + y * lastScreen.scale);

  // Clicks go through Piko, in case he's over the spot.
  letClicksThrough(true);
  try {
    if (window) await focusWindow({ window });
    if (isWindows) {
      await powershell(
        `Add-Type 'using System.Runtime.InteropServices; public class M { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(int f, int x, int y, int d, int e); }'; [M]::SetCursorPos(${screenX}, ${screenY}); ${MOUSE_WINDOWS[action]}`
      );
    } else {
      await exec('xdotool', ['mousemove', String(screenX), String(screenY), ...MOUSE_LINUX[action]]);
    }
  } finally {
    letClicksThrough(false);
  }
  return `Did ${action.replace('_', ' ')} at ${x},${y}. Use see_screen to check what happened.`;
}

// Key names people say, and what each one is called by xdotool (Linux) and by SendKeys (Windows).
const KEY_NAMES: Record<string, { linux: string; windows: string }> = {
  enter: { linux: 'Return', windows: '{ENTER}' },
  return: { linux: 'Return', windows: '{ENTER}' },
  esc: { linux: 'Escape', windows: '{ESC}' },
  escape: { linux: 'Escape', windows: '{ESC}' },
  tab: { linux: 'Tab', windows: '{TAB}' },
  backspace: { linux: 'BackSpace', windows: '{BACKSPACE}' },
  delete: { linux: 'Delete', windows: '{DELETE}' },
  space: { linux: 'space', windows: ' ' },
  up: { linux: 'Up', windows: '{UP}' },
  down: { linux: 'Down', windows: '{DOWN}' },
  left: { linux: 'Left', windows: '{LEFT}' },
  right: { linux: 'Right', windows: '{RIGHT}' },
  home: { linux: 'Home', windows: '{HOME}' },
  end: { linux: 'End', windows: '{END}' },
  pageup: { linux: 'Prior', windows: '{PGUP}' },
  pagedown: { linux: 'Next', windows: '{PGDN}' },
  // Modifiers: SendKeys writes them as symbols in front of the key.
  ctrl: { linux: 'ctrl', windows: '^' },
  control: { linux: 'ctrl', windows: '^' },
  alt: { linux: 'alt', windows: '%' },
  shift: { linux: 'shift', windows: '+' },
  super: { linux: 'super', windows: '^{ESC}' },
};

/** One key, like "enter", "f5" or "s", as xdotool or SendKeys calls it. */
function keyName(key: string) {
  const lower = key.toLowerCase();
  const named = KEY_NAMES[lower];
  if (named) return isWindows ? named.windows : named.linux;

  const isFunctionKey = /^f\d{1,2}$/.test(lower);
  if (isWindows) return isFunctionKey ? `{${lower.toUpperCase()}}` : lower;
  return isFunctionKey ? lower.toUpperCase() : key;
}

/** "ctrl+s" -> "ctrl+s" for xdotool, or "^s" for SendKeys. */
function keyCombo(keys: string) {
  const names = keys.split('+').map(keyName);
  return isWindows ? names.join('') : names.join('+');
}

const keyboardInput = z.object({
  text: z.string().max(5000).optional().describe('Text to type'),
  keys: z.string().regex(/^[A-Za-z0-9+_]{1,40}$/).optional().describe('Keys to press, like "Enter", "ctrl+s" or "alt+F4"'),
  window: windowName.optional().describe('Window to bring to the front first'),
});

async function keyboard({ text, keys, window }: z.infer<typeof keyboardInput>) {
  if (!text && !keys) throw new Error('Say the text to type or the keys to press.');

  if (window) await focusWindow({ window });
  else if (isPikoFocused()) throw new Error("The keys would go into Piko's chat. Say which window to type in (see list_windows).");

  if (isWindows) {
    // SendKeys treats + ^ % ~ ( ) { } [ ] as commands, so they're wrapped in braces to type them.
    const typed = text ? text.replace(/[+^%~(){}[\]]/g, '{$&}') : '';
    await powershell(
      `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait(${psText(typed + (keys ? keyCombo(keys) : ''))})`
    );
  } else {
    if (text) await exec('xdotool', ['type', '--delay', '15', '--', text]);
    if (keys) await exec('xdotool', ['key', keyCombo(keys)]);
  }
  const done = [text && 'typed the text', keys && `pressed ${keys}`].filter(Boolean).join(' and ');
  return `Done: ${done}. Use see_screen to check.`;
}

export const desktopTools = {
  find: { description: 'Find files, folders or installed apps on the computer by name.', schema: findInput, run: find },
  open: { description: 'Open a file, folder, app or web address on the computer.', schema: openInput, run: open },
  list_windows: { description: 'List the open windows and their titles.', schema: z.object({}), run: listWindows },
  focus_window: { description: 'Bring a window to the front.', schema: windowInput, run: focusWindow },
  close_window: { description: 'Close a window.', schema: windowInput, run: closeWindow },
  see_screen: {
    description: 'Look at the screen. Returns a picture of it; use its pixel positions for mouse.',
    schema: z.object({}),
    run: seeScreen,
  },
  mouse: {
    description: 'Click, double-click, right-click, move to or scroll at a position seen in see_screen.',
    schema: mouseInput,
    run: mouse,
  },
  keyboard: {
    description: 'Type text, or press keys like "Enter" or "ctrl+c", in the window in front.',
    schema: keyboardInput,
    run: keyboard,
  },
};
