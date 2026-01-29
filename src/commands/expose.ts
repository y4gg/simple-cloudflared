import { Command } from 'commander';
import qrcode from 'qrcode-terminal';
import { configManager } from '../lib/config.js';
import { spawnCloudflared } from '../lib/cloudflared.js';
import { logger } from '../lib/logger.js';
import type { TunnelInfo } from '../types/index.js';

function validatePort(port: string): number {
  const num = parseInt(port, 10);
  if (isNaN(num) || num < 1 || num > 65535) {
    logger.error(`Invalid port: ${port}. Port must be between 1 and 65535.`);
    process.exit(1);
  }
  return num;
}

async function exposeService(ports: string | undefined, background: boolean): Promise<void> {
  const config = configManager.configValue;
  
  const actualPorts = ports || config.default_ports || '8080';

  const portList = actualPorts.split(',').map((p) => p.trim());
  const validPorts = portList.map(validatePort);

  if (validPorts.length > 1 && !background) {
    logger.error('Multiple ports require background mode. Use -b flag.');
    process.exit(1);
  }

  logger.info(`Exposing port(s): ${validPorts.join(', ')}`);

  const tunnels: TunnelInfo[] = [];

  for (const port of validPorts) {
    const existingTunnel = configManager.getTunnelByPort(port);
    if (existingTunnel) {
      logger.warn(`Port ${port} is already exposed via tunnel: ${existingTunnel.url}`);
      continue;
    }

    try {
      const { pid, url } = await spawnCloudflared(port, config.hostname, background);

      const tunnelUrl = await url;
      const tunnelInfo: TunnelInfo = {
        pid,
        port,
        url: tunnelUrl,
        startedAt: new Date(),
        status: 'running'
      };

      tunnels.push(tunnelInfo);

      logger.success(`Port ${port} exposed at:`, tunnelUrl);
      qrcode.generate(tunnelUrl, { small: true });

      if (background) {
        configManager.addTunnel(tunnelInfo);
        await configManager.saveTunnels();
      }
    } catch (error) {
      if (error instanceof Error) {
        logger.error(`Failed to expose port ${port}:`, error.message);
      } else {
        logger.error(`Failed to expose port ${port}`);
      }
      process.exit(1);
    }
  }

  if (background) {
    logger.info(`Tunnels running in background. Use PID to stop: ${tunnels.map((t) => t.pid).join(', ')}`);
  } else {
    logger.dim('Press Ctrl+C to stop the tunnel...');
    await new Promise(() => {});
  }
}

export default new Command('expose')
  .description('Expose local service via Cloudflare tunnel')
  .option('-p, --port <ports>', 'Port(s) to expose (comma-separated)')
  .option('-b, --background', 'Run tunnel in background', false)
  .action(async (options) => {
    await exposeService(options.port, options.background);
  });
