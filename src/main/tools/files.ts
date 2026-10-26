import { app } from 'electron';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const COMMAND_TIMEOUT_MS = 60_000;
const MAX_OUTPUT = 4000;

export const home = () => app.getPath('home');

/** A required piece of text for a tool's input, with what the model is told about it. */
export const text = (max: number, about: string) => z.string().min(1).max(max).describe(about);

/** A path from home ("Documents/a.txt") or a full path, as a full path. Refuses anything outside home. */
export function inHome(file: string) {
  const full = path.resolve(home(), file);
  const fromHome = path.relative(home(), full);
  if (fromHome.startsWith('..') || path.isAbsolute(fromHome)) throw new Error('I can only use files in the home folder.');
  return full;
}

export const fromHome = (full: string) => path.relative(home(), full) || 'the home folder';
export const exists = (full: string) => fs.access(full).then(() => true, () => false);

async function mustExist(full: string) {
  if (!(await exists(full))) throw new Error(`There's no "${fromHome(full)}". Use find to get the right path.`);
}

async function mustBeFree(full: string) {
  if (await exists(full)) throw new Error(`"${fromHome(full)}" already exists.`);
}

const fileOpsInput = z.object({
  action: z.enum(['create_file', 'create_folder', 'move', 'copy', 'rename']),
  path: text(1000, 'The file or folder, as a path from home like "Documents/notes.txt"'),
  to: z.string().max(1000).optional().describe('For move and copy: the folder to put it in. For rename: the new name'),
  content: z.string().max(100000).optional().describe('For create_file: the text to put in it'),
});

async function fileOps({ action, path: file, to, content }: z.infer<typeof fileOpsInput>) {
  const source = inHome(file);

  if (action === 'create_file' || action === 'create_folder') {
    await mustBeFree(source);
    if (action === 'create_folder') await fs.mkdir(source, { recursive: true });
    else {
      await fs.mkdir(path.dirname(source), { recursive: true });
      await fs.writeFile(source, content ?? '');
    }
    return `Created ${fromHome(source)}.`;
  }

  await mustExist(source);
  if (!to) throw new Error(`Say where to ${action} it with "to".`);
  // rename: `to` is the new name; move and copy: `to` is the folder to put it in.
  const target = action === 'rename' ? path.join(path.dirname(source), path.basename(to)) : path.join(inHome(to), path.basename(source));
  await mustBeFree(target);
  await fs.mkdir(path.dirname(target), { recursive: true });

  if (action === 'copy') {
    await fs.cp(source, target, { recursive: true, errorOnExist: true, force: false });
  } else {
    await fs.rename(source, target).catch(async (error: NodeJS.ErrnoException) => {
      // rename can't cross drives, so copy and then remove the original.
      if (error.code !== 'EXDEV') throw error;
      await fs.cp(source, target, { recursive: true, errorOnExist: true, force: false });
      await fs.rm(source, { recursive: true });
    });
  }
  return `Done: ${fromHome(target)}.`;
}

const runCommandInput = z.object({
  command: text(2000, 'The command'),
  cwd: z.string().max(1000).optional().describe('Folder to run it in, as a full path; home if not said'),
});

async function runCommand({ command, cwd }: z.infer<typeof runCommandInput>) {
  const folder = cwd ? path.resolve(home(), cwd) : home();
  if (!(await fs.stat(folder).then((stat) => stat.isDirectory(), () => false))) throw new Error(`There's no folder "${cwd}".`);

  const [shell, args] =
    process.platform === 'win32' ? ['powershell.exe', ['-NoProfile', '-Command', command]] : ['/bin/bash', ['-c', command]];

  return new Promise<string>((resolve) => {
    execFile(shell, args, { cwd: folder, timeout: COMMAND_TIMEOUT_MS, windowsHide: true }, (error, stdout, stderr) => {
      let output = `${stdout}${stderr}`.trim() || '(no output)';
      if (output.length > MAX_OUTPUT) output = `${output.slice(0, MAX_OUTPUT)}\n... (cut off)`;

      if (error?.killed) resolve(`Stopped after ${COMMAND_TIMEOUT_MS / 1000} seconds.\n${output}`);
      else resolve(`Exit code ${typeof error?.code === 'number' ? error.code : 0}.\n${output}`);
    });
  });
}

export const fileTools = {
  file_ops: {
    description: 'Create, move, copy or rename a file or folder in the home folder. Never overwrites anything.',
    schema: fileOpsInput,
    run: fileOps,
  },
  run_command: {
    description: 'Run a terminal command, like "git status". It runs straight away, so never run one that deletes or overwrites anything unless the user asked for exactly that.',
    schema: runCommandInput,
    run: runCommand,
  },
};
