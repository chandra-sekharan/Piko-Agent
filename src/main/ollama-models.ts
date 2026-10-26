import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const OLLAMA_BINARY = process.platform === 'win32' ? 'ollama.exe' : 'ollama';

export interface ModelOption {
  name: string;
  label: string;
  size: string;
  description: string;
}

// All can see pictures and call tools (checked on ollama.com). Bigger ones handle multi-step tasks
// (find the chat, type, send) better; on a slow laptop a cloud model is better still.
export const AVAILABLE_MODELS: ModelOption[] = [
  {
    name: 'qwen3.5:4b-q4_K_M',
    label: 'Qwen3.5 4B',
    size: '3.3 GB',
    description: 'Best local choice: sees the screen, uses tools and follows multi-step tasks well. Needs 8 GB RAM.',
  },
  {
    name: 'gemma4:e2b',
    label: 'Gemma 4 E2B',
    size: '4.6 GB',
    description: "Google's small vision model: good at reading screens and following instructions. Needs 8 GB RAM.",
  },
  {
    name: 'qwen3.5:2b-q4_K_M',
    label: 'Qwen3.5 2B',
    size: '1.9 GB',
    description: 'Lighter and faster: fine for notes, reminders and opening things; weaker on long tasks.',
  },
  {
    name: 'bonsai-2:4b',
    label: 'Bonsai 2 4B',
    size: '1.6 GB',
    description: 'Smallest download for slow or low-memory laptops: simple tasks only.',
  },
];

export type ModelPullStatus = {
  state: 'progress' | 'done' | 'failed';
  message: string;
  progress?: number;
};


export async function listInstalledModels() {
  try {
    const { stdout } = await execFileAsync(OLLAMA_BINARY, ['list'], { timeout: 10000 });

    return stdout.trim().split('\n').slice(1).map((line) => line.trim().split(/\s+/)[0]).filter(Boolean);
  } catch {
    return [];
  }
}

const OLLAMA_API_URL = 'http://127.0.0.1:11434';

type PullStreamLine = {
  status?: string;
  digest?: string;
  total?: number;
  completed?: number;
  error?: string;
};

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) {
    return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  }
  return `${Math.round(bytes / 1024 ** 2)} MB`;
}


export async function pullModel(modelName: string, onStatus: (status: ModelPullStatus) => void) {
  try {
    const response = await fetch(`${OLLAMA_API_URL}/api/pull`, {
      method: 'POST',
      body: JSON.stringify({ model: modelName, stream: true }),
    });

    if (!response.ok || !response.body) {
      throw new Error(`Ollama returned ${response.status} ${response.statusText}`);
    }

    const layers = new Map<string, { total: number; completed: number }>();
    let lastMessage = '';
    let lastProgress: number | undefined;

    const handleLine = (line: PullStreamLine) => {
      if (line.error) {
        throw new Error(line.error);
      }

      let message: string;
      let progress: number | undefined;

      if (line.digest && line.total) {
        layers.set(line.digest, { total: line.total, completed: line.completed ?? 0 });

        let total = 0;
        let completed = 0;
        for (const layer of layers.values()) {
          total += layer.total;
          completed += layer.completed;
        }

        progress = Math.round((completed / total) * 100);
        message = `Downloading ${modelName}... ${formatBytes(completed)} / ${formatBytes(total)}`;
      } else if (line.status === 'pulling manifest') {
        message = 'Preparing download...';
      } else if (line.status === 'verifying sha256 digest') {
        message = 'Verifying download...';
        progress = 100;
      } else if (line.status === 'writing manifest' || line.status === 'removing unused layers') {
        message = 'Finishing up...';
        progress = 100;
      } else {
        return;
      }

      if (message !== lastMessage || progress !== lastProgress) {
        lastMessage = message;
        lastProgress = progress;
        onStatus({ state: 'progress', message, progress });
      }
    };

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffered = '';
    let succeeded = false;

    for (;;) {
      const { done, value } = await reader.read();
      buffered += decoder.decode(value, { stream: !done });

      const lines = buffered.split('\n');
      buffered = done ? '' : lines.pop() ?? '';

      for (const raw of lines) {
        if (!raw.trim()) {
          continue;
        }

        const line = JSON.parse(raw) as PullStreamLine;
        if (line.status === 'success') {
          succeeded = true;
        }
        handleLine(line);
      }

      if (done) {
        break;
      }
    }

    if (!succeeded) {
      throw new Error('Download ended before Ollama reported success');
    }

    onStatus({ state: 'done', message: `${modelName} is ready to use` });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    onStatus({ state: 'failed', message: `Failed to download ${modelName}: ${reason}` });
    throw error;
  }
}
