import type { Subprocess } from 'bun';
import { logger } from './logger.js';
import { configManager } from './config.js';
import { processTracker } from './process.js';

interface SpawnResult {
  proc: Subprocess;
  pid: number;
  url: Promise<string>;
}

export async function findCloudflaredPath(customPath?: string): Promise<string | null> {
  if (customPath) {
    try {
      const file = Bun.file(customPath);
      const exists = await file.exists();
      if (exists) {
        return customPath;
      }
    } catch {
      return null;
    }
  }

  const config = configManager.configValue;
  if (config.cloudflared_path) {
    try {
      const file = Bun.file(config.cloudflared_path);
      const exists = await file.exists();
      if (exists) {
        return config.cloudflared_path;
      }
    } catch {
    }
  }

  try {
    const cloudflaredPath = Bun.which('cloudflared');
    return cloudflaredPath;
  } catch {
    return null;
  }
}

export function showInstallInstructions(): void {
  logger.error('Cloudflared binary not found');
  console.log('');
  logger.info('Install cloudflared:');
  console.log('');
  console.log('  curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o /tmp/cloudflared');
  console.log('  sudo mv /tmp/cloudflared /usr/local/bin/cloudflared');
  console.log('  sudo chmod +x /usr/local/bin/cloudflared');
  console.log('');
  console.log('Or visit: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/');
  console.log('');
}

export async function spawnCloudflared(port: number, hostname?: string, _background = false): Promise<SpawnResult> {
  const cloudflaredPath = await findCloudflaredPath();

  if (!cloudflaredPath) {
    showInstallInstructions();
    throw new Error('cloudflared not found');
  }

  const args = ['tunnel', '--url', `http://localhost:${port}`];

  if (hostname) {
    args.unshift('--hostname', hostname);
  }

  const proc = Bun.spawn([cloudflaredPath, ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
    onExit(_proc, _code, _signal) {
      processTracker.removeProcess(_proc.pid);
    }
  });

  processTracker.addProcess(proc.pid, [cloudflaredPath, ...args]);

  const urlResolve = new Promise<string>((resolve, reject) => {
    let url = '';

    const reader = proc.stderr.getReader();

    async function readOutput() {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = new TextDecoder().decode(value);
          const lines = text.split('\n');

          for (const line of lines) {
            if (line.includes('https://') && line.includes('trycloudflare.com')) {
              const match = line.match(/(https:\/\/[^ ]+\.trycloudflare\.com)/);
              if (match) {
                url = match[1];
                resolve(url);
              }
            }
          }
        }
      } catch (error) {
        reject(error);
      }
    }

    readOutput().catch(reject);

    setTimeout(() => {
      if (!url) {
        reject(new Error('Failed to get tunnel URL from cloudflared'));
      }
    }, 30000);
  });

  return {
    proc,
    pid: proc.pid,
    url: urlResolve
  };
}

export async function killCloudflared(pid: number): Promise<boolean> {
  return await processTracker.killProcess(pid);
}

export async function killAllCloudflared(): Promise<void> {
  await processTracker.killAll();
}
