import { app } from 'electron';
import { spawn } from 'node:child_process';
import { existsSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { home, text } from './files';

/*
 * The user's own Chrome profiles (to open a site where they're already signed in), and which
 * profile goes with which site. Only profile names, folder names and dates are ever read:
 * never cookies, passwords or other site data.
 */

type ProfileChoice = { kind: 'piko' | 'chrome'; profile: string };

const PIKO_PROFILE_NAME = /^[\w -]{1,50}$/;

const pikoProfilesDir = () => path.join(app.getPath('userData'), 'browser-profiles');
const profileMapFile = () => path.join(app.getPath('userData'), 'profile-map.json');

/** Where Chrome keeps the user's profiles. */
function chromeDataDir() {
  if (process.platform === 'win32') return path.join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/User Data');
  if (process.platform === 'darwin') return path.join(home(), 'Library/Application Support/Google/Chrome');
  return path.join(home(), '.config/google-chrome');
}

/** The folder for one of Piko's own profiles. Names are checked so they can't point outside it. */
export function pikoProfileDir(name: string) {
  if (!PIKO_PROFILE_NAME.test(name.trim())) throw new Error('Profile names can use letters, numbers, spaces, - and _.');
  return path.join(pikoProfilesDir(), name.trim());
}

/** The user's Chrome profiles from Chrome's "Local State" file: folder, name and email. */
async function readChromeProfiles() {
  const state = await fs.readFile(path.join(chromeDataDir(), 'Local State'), 'utf8').catch(() => null);
  if (!state) return [];
  const profiles: Record<string, { name?: string; user_name?: string }> = JSON.parse(state).profile?.info_cache ?? {};
  return Object.entries(profiles).map(([folder, info]) => ({ folder, name: info.name ?? '', email: info.user_name ?? '' }));
}

async function readProfileMap(): Promise<Record<string, ProfileChoice>> {
  return JSON.parse(await fs.readFile(profileMapFile(), 'utf8').catch(() => '{}'));
}

/** Remembers which profile was used for a site (by its address, like "web.whatsapp.com"). */
export async function rememberProfile(host: string, choice: ProfileChoice) {
  const map = await readProfileMap();
  map[host.replace(/^www\./, '')] = choice;
  await fs.writeFile(profileMapFile(), JSON.stringify(map, null, 2));
}

const describeChoice = (choice: ProfileChoice) =>
  choice.kind === 'piko'
    ? `Piko's profile "${choice.profile}" (use browser_connect).`
    : `the user's Chrome profile "${choice.profile}" (use chrome_open).`;

async function chromeProfiles() {
  const profiles = await readChromeProfiles();
  if (profiles.length === 0) return "Couldn't find any Chrome profiles on this computer.";
  return profiles.map((each) => `${each.folder}: ${each.name}${each.email ? ` (${each.email})` : ''}`).join('\n');
}

/** Decides, in order: a saved answer, a Piko profile named after the site, site data in a Chrome profile, or ask. */
const findProfileForInput = z.object({ site: text(100, 'The site, like "whatsapp"') });

async function findProfileFor({ site }: z.infer<typeof findProfileForInput>) {
  const wanted = site.toLowerCase().replace(/^www\./, '').replace(/\.com$/, '');

  // 1. Used before.
  const saved = Object.entries(await readProfileMap()).find(([host]) => host.includes(wanted));
  if (saved) return `Use ${describeChoice(saved[1])}`;

  // 2. One of Piko's profiles is named after it.
  const pikoProfiles = await fs.readdir(pikoProfilesDir()).catch(() => []);
  const named = pikoProfiles.find((name) => name.toLowerCase().includes(wanted));
  if (named) return `Use ${describeChoice({ kind: 'piko', profile: named })}`;

  // 3. A Chrome profile has stored data for the site: only folder names and dates are looked at.
  let newest: { folder: string; changed: number } | null = null;
  for (const { folder } of await readChromeProfiles()) {
    const dataDir = path.join(chromeDataDir(), folder, 'IndexedDB');
    for (const entry of await fs.readdir(dataDir).catch(() => [])) {
      if (!entry.toLowerCase().includes(wanted)) continue;
      const changed = (await fs.stat(path.join(dataDir, entry))).mtimeMs;
      if (!newest || changed > newest.changed) newest = { folder, changed };
    }
  }
  if (newest) return `Probably ${describeChoice({ kind: 'chrome', profile: newest.folder })}`;

  // 4. Ask.
  return `Not sure. Ask the user which profile they use for ${site}. Piko's profiles: ${pikoProfiles.join(', ') || 'none'}. Chrome profiles:\n${await chromeProfiles()}`;
}

/** The installed Chrome program. */
function findChrome() {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Google/Chrome/Application/chrome.exe'),
          path.join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Google/Chrome/Application/chrome.exe'),
          path.join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe'),
        ]
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("Couldn't find Chrome on this computer.");
  return found;
}

const chromeOpenInput = z.object({
  profile: text(100, 'Profile folder from chrome_profiles, like "Profile 6"'),
  url: text(2000, 'Web address'),
});

async function chromeOpen({ profile, url }: z.infer<typeof chromeOpenInput>) {
  const address = new URL(/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`);
  if (address.protocol !== 'http:' && address.protocol !== 'https:') throw new Error('Only web pages (http or https) can be opened.');
  const match = (await readChromeProfiles()).find(
    (each) => each.folder.toLowerCase() === profile.toLowerCase() || each.name.toLowerCase() === profile.toLowerCase()
  );
  if (!match) throw new Error(`No Chrome profile "${profile}". The profiles are:\n${await chromeProfiles()}`);

  // If Chrome is already running, this opens a new window in that profile.
  spawn(findChrome(), [`--profile-directory=${match.folder}`, address.href], { detached: true, stdio: 'ignore' }).unref();
  await rememberProfile(address.hostname, { kind: 'chrome', profile: match.folder });
  return `Opened ${address.hostname} in Chrome profile "${match.name}". Use see_screen to look at it.`;
}

export const chromeTools = {
  chrome_profiles: {
    description: "List the user's own Chrome profiles: folder, name and email.",
    schema: z.object({}),
    run: chromeProfiles,
  },
  find_profile_for: {
    description: 'Work out which browser profile the user uses for a site, like "whatsapp" or "instagram".',
    schema: findProfileForInput,
    run: findProfileFor,
  },
  chrome_open: {
    description: "Open a web address in one of the user's own Chrome profiles. Then use see_screen, mouse and keyboard.",
    schema: chromeOpenInput,
    run: chromeOpen,
  },
};
