import { join } from 'node:path';
import { homedir } from 'node:os';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Config, TunnelInfo } from '../types/index.js';

const CONFIG_DIR = join(homedir(), '.config', 'scf');
const CONFIG_FILE = join(CONFIG_DIR, 'config.toml');
const TUNNELS_FILE = join(CONFIG_DIR, 'tunnels.json');

class ConfigManager {
  private config: Config = {};
  private tunnels: Map<number, TunnelInfo> = new Map();

  async init(): Promise<void> {
    try {
      await mkdir(CONFIG_DIR, { recursive: true, mode: 0o700 });
      await this.loadConfig();
      await this.loadTunnels();
    } catch (error) {
      console.error('Failed to initialize config:', error);
      throw error;
    }
  }

  private async loadConfig(): Promise<void> {
    try {
      const file = Bun.file(CONFIG_FILE);
      const exists = await file.exists();

      if (!exists) {
        this.config = {};
        return;
      }

      const content = await file.text();
      this.config = this.parseTOML(content);
      this.validateConfig();
    } catch (error) {
      this.config = {};
    }
  }

  private parseTOML(content: string): Config {
    const config: Config = {};
    const lines = content.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed === '' || trimmed.startsWith('#') || trimmed.startsWith('[')) {
        continue;
      }

      const match = trimmed.match(/^(\w+)\s*=\s*(.+)$/);
      if (match) {
        const [, key, value] = match;
        const cleanValue = value.trim().replace(/^["']|["']$/g, '');

        switch (key) {
          case 'default_ports':
            config.default_ports = cleanValue;
            break;
          case 'hostname':
            config.hostname = cleanValue;
            break;
          case 'log_level':
            if (['debug', 'info', 'warn', 'error'].includes(cleanValue)) {
              config.log_level = cleanValue as Config['log_level'];
            }
            break;
          case 'cloudflared_path':
            config.cloudflared_path = cleanValue;
            break;
        }
      }
    }

    return config;
  }

  private validateConfig(): void {
    if (this.config.log_level && !['debug', 'info', 'warn', 'error'].includes(this.config.log_level)) {
      this.config.log_level = undefined;
    }
  }

  private async loadTunnels(): Promise<void> {
    try {
      const file = Bun.file(TUNNELS_FILE);
      const exists = await file.exists();

      if (!exists) {
        this.tunnels = new Map();
        return;
      }

      const content = await file.text();
      const data = JSON.parse(content) as TunnelInfo[];
      this.tunnels = new Map(data.map((tunnel) => [tunnel.pid, tunnel]));
    } catch (error) {
      this.tunnels = new Map();
    }
  }

  async saveTunnels(): Promise<void> {
    try {
      const data = Array.from(this.tunnels.values());
      await writeFile(TUNNELS_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
    } catch (error) {
      console.error('Failed to save tunnels:', error);
      throw error;
    }
  }

  get configValue(): Config {
    return { ...this.config };
  }

  get tunnelsValue(): TunnelInfo[] {
    return Array.from(this.tunnels.values());
  }

  addTunnel(tunnel: TunnelInfo): void {
    this.tunnels.set(tunnel.pid, tunnel);
  }

  removeTunnel(pid: number): TunnelInfo | undefined {
    const tunnel = this.tunnels.get(pid);
    this.tunnels.delete(pid);
    return tunnel;
  }

  getTunnelByPid(pid: number): TunnelInfo | undefined {
    return this.tunnels.get(pid);
  }

  getTunnelByPort(port: number): TunnelInfo | undefined {
    return Array.from(this.tunnels.values()).find((tunnel) => tunnel.port === port);
  }
}

export const configManager = new ConfigManager();
