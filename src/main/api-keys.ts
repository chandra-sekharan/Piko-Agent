import { app, safeStorage } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';


const keysPath = () => path.join(app.getPath('userData'), 'api-keys.json');

async function loadKeys() {
  try {
    return JSON.parse(await fs.readFile(keysPath(), 'utf8')) as Record<string, string>;
  } catch {
    return {};
  }
}

export async function saveApiKey(provider: string, key: string) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("This computer has no keychain to keep the API key safe, so it wasn't saved.");
  }
  const keys = await loadKeys();
  keys[provider] = safeStorage.encryptString(key).toString('base64');

  const target = keysPath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(`${target}.tmp`, JSON.stringify(keys, null, 2), { mode: 0o600 });
  await fs.rename(`${target}.tmp`, target);
}

export async function getApiKey(provider: string) {
  const encrypted = (await loadKeys())[provider];
  return encrypted ? safeStorage.decryptString(Buffer.from(encrypted, 'base64')) : null;
}
