import { execFile } from 'node:child_process';
import os from 'node:os';

export interface HardwareStatus {
  totalMemGB: number;
  cpuCores: number;
  meetsRequirements: boolean;
}

const MIN_RAM_BYTES = 4 * 1024 ** 3;
const MIN_CPU_CORES = 4;
const OLLAMA_BINARY = process.platform === 'win32' ? 'ollama.exe' : 'ollama';

function ollamaBinaryRuns() {
  return new Promise((resolve) => {
    execFile(OLLAMA_BINARY, ['--version'], { timeout: 5000 }, (error) => {
      resolve(!error);
    });
  });
}


export async function checkOllamaInstalled() {
  if (!(await ollamaBinaryRuns())) {
    return false;
  }

  return true;
}

export function getHardwareStatus() {
  const totalMemBytes = os.totalmem();
  const cpuCores = os.cpus().length;

  return {
    totalMemGB: Math.round((totalMemBytes / 1024 ** 3) * 10) / 10,
    cpuCores,
    meetsRequirements: totalMemBytes >= MIN_RAM_BYTES && cpuCores >= MIN_CPU_CORES,
  };
}
