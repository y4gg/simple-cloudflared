#!/usr/bin/env bun
import { Command } from 'commander';
import { configManager } from './lib/config.js';
import { killAllCloudflared } from './lib/cloudflared.js';
import { logger } from './lib/logger.js';
import exposeCommand from './commands/expose.js';

const program = new Command();

program.name('scf').description('Simple Cloudflared - Expose local services via Cloudflare tunnels').version('1.0.0');

async function main(): Promise<void> {
  await configManager.init();
  program.addCommand(exposeCommand);
  program.parse(process.argv);
}

main();

async function cleanup(): Promise<void> {
  try {
    logger.info('Stopping all tunnels...');
    await killAllCloudflared();
    process.exit(0);
  } catch (error) {
    process.exit(1);
  }
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
