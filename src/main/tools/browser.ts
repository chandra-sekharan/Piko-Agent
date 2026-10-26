import { promises as fs } from 'node:fs';
import path from 'node:path';
import { chromium, type BrowserContext, type Locator, type Page } from 'playwright-core';
import { z } from 'zod';
import { inHome, text } from './files';
import { pikoProfileDir, rememberProfile } from './chrome';

const MAX_PAGE = 12000;
const element = text(200, 'The element: a ref from browser_inspect like "e12", or its label or text, like "Send"');

let context: BrowserContext | null = null;
let profileDir = '';
let page: Page | null = null;

async function currentPage() {
  if (!context) throw new Error('No browser is open. Use browser_connect first.');
  if (!page || page.isClosed()) page = context.pages().at(-1) ?? (await context.newPage());
  return page;
}

async function describe(current: Page) {
  return `Page: "${await current.title().catch(() => '')}" (${current.url()}).`;
}

/** A ref from browser_inspect ("e12"), or a button, link, field or text with that name. */
async function locate(target: string): Promise<Locator> {
  const current = await currentPage();
  if (/^e\d+$/i.test(target.trim())) {
    const element = current.getByRef(target.trim().toLowerCase());
    if ((await element.count()) === 1) return element;
    throw new Error(`${target} isn't on the page any more. Use browser_inspect again.`);
  }

  // Exact names first, then names that only contain the target.
  for (const exact of [true, false]) {
    const candidates = [
      current.getByRole('button', { name: target, exact }),
      current.getByRole('link', { name: target, exact }),
      current.getByLabel(target, { exact }),
      current.getByPlaceholder(target, { exact }),
      current.getByText(target, { exact }),
    ];
    for (const candidate of candidates) {
      const visible = candidate.filter({ visible: true });
      const count = await visible.count();
      if (count === 1) return visible;
      if (count > 1) throw new Error(`${count} elements match "${target}". Use browser_inspect and the element's ref, like "e12".`);
    }
  }
  throw new Error(`Couldn't find "${target}". Use browser_inspect to see what's on the page.`);
}

const connectInput = z.object({ profile: text(50, 'Profile name') });

async function connect({ profile }: z.infer<typeof connectInput>) {
  const dir = pikoProfileDir(profile);
  if (context && profileDir === dir) return `The "${profile}" profile is already open.`;
  await closeBrowser();

  await fs.mkdir(dir, { recursive: true });
  const opened = await chromium
    .launchPersistentContext(dir, { channel: 'chrome', headless: false, viewport: null })
    .catch((error) => {
      if (String(error).includes('ProcessSingleton')) throw new Error(`"${profile}" is already open in another Chrome window.`);
      throw error;
    });
  opened.setDefaultTimeout(10000);
  opened.setDefaultNavigationTimeout(30000);
  // A link that opens a new tab: keep working in that tab.
  opened.on('page', (newPage) => (page = newPage));
  // The user closed the browser window.
  opened.on('close', () => {
    if (context === opened) context = page = null;
  });

  context = opened;
  profileDir = dir;
  page = null;
  return `Opened Piko's "${profile}" browser profile.`;
}

export async function closeBrowser() {
  const open = context;
  context = page = null;
  await open?.close().catch(() => undefined);
}

const openUrlInput = z.object({ url: text(2000, 'Web address, like "web.whatsapp.com"') });

async function openUrl({ url }: z.infer<typeof openUrlInput>) {
  const address = new URL(/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`);
  if (address.protocol !== 'http:' && address.protocol !== 'https:') throw new Error('Only web pages (http or https) can be opened.');

  const current = await currentPage();
  await current.goto(address.href, { waitUntil: 'domcontentloaded' });
  await rememberProfile(address.hostname, { kind: 'piko', profile: path.basename(profileDir) });
  return describe(current);
}

// A snapshot line looks like: - button "Send" [ref=e12]   or   - textbox "Message" [ref=e40]: hello
// A line with a ref and some name or text (empty wrappers have neither).
const HAS_REF_AND_TEXT = /\[ref=\w+\].*(: \S|"[^"]+")|"[^"]+".*\[ref=/;
const IS_FIELD = /^- (textbox|searchbox|combobox) /;
// A field's name and ref, without what's typed in it after them.
const FIELD_WITHOUT_VALUE = /^(- (textbox|searchbox|combobox) .*?\[ref=\w+\]).*$/;

async function inspect() {
  const current = await currentPage();
  const snapshot = await current.ariaSnapshot({ mode: 'ai' });

  // Only parts with a name or text: big pages (WhatsApp) are mostly empty wrappers.
  const lines = snapshot.split('\n').filter((line) => HAS_REF_AND_TEXT.test(line));

  // Never pass on what's typed in fields (passwords, messages): keep only the field's name and ref.
  const cleaned = lines.map((line) => line.trim().replace(FIELD_WITHOUT_VALUE, '$1'));

  // Fields first, so a long page (a long chat list) can't push the message box past the cut-off.
  const fields = cleaned.filter((line) => IS_FIELD.test(line));
  const rest = cleaned.filter((line) => !IS_FIELD.test(line));
  const shown = [...fields, ...rest].join('\n').slice(0, MAX_PAGE);

  return `${await describe(current)}\n${shown}`;
}

const clickInput = z.object({ target: element });

async function click({ target }: z.infer<typeof clickInput>) {
  await (await locate(target)).click();
  return `Clicked "${target}". ${await describe(await currentPage())}`;
}

const typeInput = z.object({ target: element, text: z.string().max(5000).describe('Text to type') });

async function type({ target, text }: z.infer<typeof typeInput>) {
  await (await locate(target)).fill(text);
  return `Typed into "${target}".`;
}

const pressInput = z.object({ key: z.string().regex(/^[A-Za-z0-9+]{1,40}$/).describe('Key name') });

async function press({ key }: z.infer<typeof pressInput>) {
  await (await currentPage()).keyboard.press(key);
  return `Pressed ${key}.`;
}

const uploadInput = z.object({
  file: text(1000, 'The file, as a path from home like "Desktop/audit.xlsx"'),
  target: element.optional().describe('The button that opens the file picker, like "Document", if there is one'),
});

async function upload({ file, target }: z.infer<typeof uploadInput>) {
  const full = inHome(file);
  if (!(await fs.stat(full).then((stat) => stat.isFile(), () => false))) throw new Error(`There's no file "${file}". Use find to get its path.`);
  const current = await currentPage();

  if (target) {
    // Clicking it opens a file chooser; Playwright answers it instead of showing the system dialog.
    const element = await locate(target);
    const [chooser] = await Promise.all([current.waitForEvent('filechooser'), element.click()]);
    await chooser.setFiles(full);
  } else {
    const fields = current.locator('input[type=file]');
    if ((await fields.count()) === 0) throw new Error('No file field on this page. Give the attach button as the target.');
    await fields.last().setInputFiles(full);
  }
  return `Attached ${path.basename(full)}.`;
}

const verifyInput = z.object({
  urlContains: z.string().max(500).optional(),
  text: z.string().max(500).optional(),
  element: element.optional(),
});

async function verify({ urlContains, text, element }: z.infer<typeof verifyInput>) {
  const current = await currentPage();
  const results: string[] = [];
  if (urlContains) results.push(`Address contains "${urlContains}": ${current.url().includes(urlContains) ? 'yes' : `no (${current.url()})`}`);
  if (text) results.push(`Text "${text}" on the page: ${(await current.getByText(text).first().isVisible().catch(() => false)) ? 'yes' : 'no'}`);
  if (element) results.push(`Element "${element}": ${(await locate(element).then(() => true, () => false)) ? 'yes' : 'no'}`);
  return results.join('\n') || 'Say what to check: urlContains, text or element.';
}

export const browserTools = {
  browser_connect: {
    description: 'Open one of Piko\'s browser profiles, like "WhatsApp" or "Work". A new name makes a new profile.',
    schema: connectInput,
    run: connect,
  },
  browser_open: { description: 'Go to a web address in the connected browser.', schema: openUrlInput, run: openUrl },
  browser_inspect: {
    description: "See what's on the web page: its text and the buttons, links and fields, each with a ref like e12.",
    schema: z.object({}),
    run: inspect,
  },
  browser_click: { description: 'Click a button, link or other element on the web page.', schema: clickInput, run: click },
  browser_type: { description: 'Type text into a field or search box on the web page.', schema: typeInput, run: type },
  browser_press: { description: 'Press a key on the web page, like "Enter" or "Escape".', schema: pressInput, run: press },
  browser_upload: { description: 'Attach a file to the web page without a file dialog.', schema: uploadInput, run: upload },
  browser_verify: {
    description: 'Check the web page: that its address or text contains something, or an element is there.',
    schema: verifyInput,
    run: verify,
  },
};
