import { kill } from 'node:process';
import type { ProcessInfo } from '../types/index.js';

class ProcessTracker {
  private processes: Map<number, ProcessInfo> = new Map();

  addProcess(pid: number, command: string[]): void {
    this.processes.set(pid, {
      pid,
      command,
      startedAt: new Date()
    });
  }

  removeProcess(pid: number): void {
    this.processes.delete(pid);
  }

  hasProcess(pid: number): boolean {
    return this.processes.has(pid);
  }

  getProcess(pid: number): ProcessInfo | undefined {
    return this.processes.get(pid);
  }

  getAllProcesses(): ProcessInfo[] {
    return Array.from(this.processes.values());
  }

  async killProcess(pid: number, signal: NodeJS.Signals = 'SIGTERM'): Promise<boolean> {
    try {
      kill(pid, signal);
      this.removeProcess(pid);
      return true;
    } catch (error) {
      return false;
    }
  }

  async killAll(signal: NodeJS.Signals = 'SIGTERM'): Promise<void> {
    const promises = Array.from(this.processes.keys()).map((pid) => this.killProcess(pid, signal));
    await Promise.all(promises);
  }

  clear(): void {
    this.processes.clear();
  }
}

export const processTracker = new ProcessTracker();
