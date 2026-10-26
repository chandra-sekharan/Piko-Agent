import { app } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';


export interface AppSettings {
  setupComplete: boolean;
  activeModel: string | null;
  provider: string;
}

const DEFAULT_SETTINGS: AppSettings = {
  setupComplete: false,
  activeModel: null,
  provider: 'ollama',
};

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

export async function loadSettings() {
  try {
    const raw = await fs.readFile(settingsPath(), 'utf8');
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function updateSettings(changes: Partial<AppSettings>) {
  const settings = { ...(await loadSettings()), ...changes };
  const target = settingsPath();


  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(`${target}.tmp`, JSON.stringify(settings, null, 2));
  await fs.rename(`${target}.tmp`, target);

  return settings;
}
