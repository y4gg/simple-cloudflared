export interface Config {
  default_ports?: string;
  hostname?: string;
  log_level?: 'debug' | 'info' | 'warn' | 'error';
  cloudflared_path?: string;
}

export interface TunnelInfo {
  pid: number;
  port: number;
  url: string;
  startedAt: Date;
  status: 'running' | 'stopped' | 'error';
}

export interface ProcessInfo {
  pid: number;
  command: string[];
  startedAt: Date;
}

export interface ExposeOptions {
  ports: string;
  background: boolean;
  hostname?: string;
  logLevel?: string;
  cloudflaredPath?: string;
}
