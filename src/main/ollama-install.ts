import { execFile, spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { checkOllamaInstalled } from './system-checks';

const OLLAMA_SYSTEMD_SERVICE = '/etc/systemd/system/ollama.service';

const execFileAsync = promisify(execFile);

const LINUX_INSTALL_TIMEOUT_MS = 30 * 60 * 1000;

export type OllamaStatus = {
  state: 'progress' | 'done' | 'failed' | 'cancelled';
  message: string;
  progress?: number;
};

class PartialInstallCleanupError extends Error {}

async function downloadFile(url: string, destination: string, onStatus: (status: OllamaStatus) => void, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  
  if (!response.ok) {
    throw new Error(`Failed to download Ollama: ${response.status}`);
  }

  if (!response.body) {
    throw new Error('Download response has no body');
  }

  const totalSize = Number(response.headers.get('content-length') || 0);
  const reader = response.body.getReader();
  const file = await fs.open(destination, 'w');

  let downloadedSize = 0;
  let lastProgress = 0;

  try {
    let chunk = await reader.read();

    while (!chunk.done) {
      await file.write(chunk.value);
      downloadedSize += chunk.value.length;

      if (totalSize > 0) {
        const progress = Math.round(
          (downloadedSize / totalSize) * 100
        );

        if (progress !== lastProgress) {
          lastProgress = progress;
          onStatus({
            state: 'progress',
            message: 'Downloading Ollama...',
            progress,
          });
        }
      }

      chunk = await reader.read();
    }
  } finally {
    await file.close();
  }
}

async function installWindows(onStatus: (status: OllamaStatus) => void, signal: AbortSignal) {

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ollama-'));

  try {
    const installerPath = path.join(tempDir, 'OllamaSetup.exe');

    const downloadUrl = 'https://ollama.com/download/OllamaSetup.exe';

    onStatus({
      state: 'progress',
      message: 'Downloading Ollama...',
      progress: 0,
    });

    await downloadFile(downloadUrl, installerPath, onStatus, signal);

    onStatus({
      state: 'progress',
      message: 'Running Ollama installer...',
      progress: 100,
    });

    await execFileAsync(installerPath, [], { signal });
  } finally {
    await fs.rm(tempDir, {
      recursive: true,
      force: true,
    });
  }
}

async function installLinux(
  onStatus: (status: OllamaStatus) => void,
  signal: AbortSignal
) {
  onStatus({
    state: 'progress',
    message: 'Installing Ollama...',
    progress: 0,
  });

  const timeoutSignal = AbortSignal.timeout(LINUX_INSTALL_TIMEOUT_MS);

  try {
    await runLinuxInstallScript(onStatus, signal, timeoutSignal);
  } catch (error) {
    if (signal.aborted || timeoutSignal.aborted) {
      onStatus({
        state: 'progress',
        message: 'Removing partial installation...',
      });
      await removePartialLinuxInstall();
    }

    throw error;
  }

  onStatus({
    state: 'progress',
    message: 'Installing Ollama...',
    progress: 100,
  });
}

function runLinuxInstallScript(
  onStatus: (status: OllamaStatus) => void,
  signal: AbortSignal,
  timeoutSignal: AbortSignal
) {
  return new Promise<void>((resolve, reject) => {
    
    const child = spawn(
      'sh',
      ['-c', 'curl -fsSL https://ollama.com/install.sh | sh'],
      { detached: true }
    );

    const killProcessGroup = () => {
      if (child.pid !== undefined) {
        try {
          process.kill(-child.pid, 'SIGTERM');
        } catch {
          // Already exited.
        }
      }
    };
    signal.addEventListener('abort', killProcessGroup, { once: true });
    timeoutSignal.addEventListener('abort', killProcessGroup, { once: true });

    let lastProgress = 0;
    let stderrTail = '';
    let pendingSegment = '';

    child.stderr.on('data', (data: Buffer) => {
      const text = data.toString();
      stderrTail = (stderrTail + text).slice(-2000);

      const segments = (pendingSegment + text).split(/[\r\n]+/);
      pendingSegment = segments.pop() ?? '';

      for (const segment of segments) {
        const match = segment.match(/(\d+(?:\.\d+)?)%/);
        if (!match) {
          continue;
        }

        const progress = Math.min(100, Math.round(Number(match[1])));
        if (progress === lastProgress) {
          continue;
        }

        lastProgress = progress;
        onStatus({
          state: 'progress',
          message: 'Installing Ollama...',
          progress,
        });
      }
    });

    child.on('error', reject);
    child.on('close', (code, exitSignal) => {
      signal.removeEventListener('abort', killProcessGroup);
      timeoutSignal.removeEventListener('abort', killProcessGroup);

      if (signal.aborted) {
        reject(signal.reason);
        return;
      }

      if (timeoutSignal.aborted) {
        reject(new Error('Ollama installation timed out'));
        return;
      }

      if (code === 0) {
        resolve();
        return;
      }

      const reason = exitSignal ? `signal ${exitSignal}` : `exit code ${code}`;
      reject(new Error(`Ollama install script failed (${reason}): ${stderrTail.trim()}`));
    });
  });
}

function linuxInstallBinDir() {
  const pathDirs = (process.env.PATH ?? '').split(':');
  return ['/usr/local/bin', '/usr/bin', '/bin'].find((dir) => pathDirs.includes(dir)) ?? '/bin';
}


async function removePartialLinuxInstall() {
  const binDir = linuxInstallBinDir();
  const installDir = path.dirname(binDir);

  const cleanupScript = [
    `if [ -f "${OLLAMA_SYSTEMD_SERVICE}" ]; then`,
    '  systemctl disable --now ollama >/dev/null 2>&1',
    `  rm -f "${OLLAMA_SYSTEMD_SERVICE}"`,
    '  systemctl daemon-reload >/dev/null 2>&1',
    'fi',
    'rm -f "$1/ollama"',
    'rm -rf "$2/lib/ollama"',
  ].join('\n');

  const shellArgs = ['-c', cleanupScript, 'sh', binDir, installDir];
  const [command, args] =
    process.getuid?.() === 0
      ? ['sh', shellArgs]
      : ['sudo', ['-n', 'sh', ...shellArgs]];

  try {
    await execFileAsync(command, args, { timeout: 60 * 1000 });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new PartialInstallCleanupError(
      `Installation stopped, but the partial install could not be removed (${detail}). ` +
        `Remove ${binDir}/ollama and ${installDir}/lib/ollama manually.`
    );
  }
}

async function installOllama(onStatus: (status: OllamaStatus) => void, signal: AbortSignal) {
  switch (process.platform) {
    case 'win32':
      await installWindows(onStatus, signal);
      break;

    case 'linux':
      await installLinux(onStatus, signal);
      break;

    default:
      throw new Error(
        `Unsupported operating system: ${process.platform}`
      );
  }
}

export async function ensureOllamaInstalled(
  onStatus: (status: OllamaStatus) => void,
  signal: AbortSignal
) {
  try {
    const installed = await checkOllamaInstalled();

    if (installed) {
      onStatus({
        state: 'done', message: 'Ollama is already installed',
      });

      return;
    }

    signal.throwIfAborted();

    await installOllama(onStatus, signal);

    onStatus({
      state: 'progress',
      message: 'Verifying Ollama installation...',
    });

    const installedAfterSetup =
      await checkOllamaInstalled();

    if (!installedAfterSetup) {
      throw new Error(
        'Ollama installation could not be verified'
      );
    }

    onStatus({state: 'done', message: 'Ollama is ready to use',});
  } catch (error) {
    if (signal.aborted) {
      onStatus({
        state: 'cancelled',
        message:
          error instanceof PartialInstallCleanupError
            ? error.message
            : 'Installation cancelled',
      });
    } else {
      onStatus({
        state: 'failed',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to install Ollama',
      });
    }

    throw error;
  }
}
