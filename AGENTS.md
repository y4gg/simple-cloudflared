# AGENTS.md

Guidelines for agentic coding assistants working on simple-cloudflared (scf).

## Build, Lint, and Test Commands

```bash
bun run dev              # Run CLI in development mode
bun run build           # Build TypeScript to dist/
bun run build:all       # Build cross-platform binaries
bun run test            # Run all tests
bun test path/to/test.ts # Run single test file
bunx tsc --noEmit     # TypeScript type checking
```

**Tech Stack**: Bun runtime, TypeScript 5, Commander.js 14, Chalk 5

## Project Architecture

```
src/
├── cli.ts              # Main entry point with Commander.js setup
├── commands/
│   └── expose.ts       # scf -p command implementation
├── lib/
│   ├── cloudflared.ts   # Cloudflared process spawning/wrapping
│   ├── config.ts        # Config file manager (~/.config/scf/config.toml)
│   ├── logger.ts       # Colored console output via Chalk
│   └── process.ts      # Process/PID management
└── types/
    └── index.ts         # TypeScript type definitions
```

## Code Style Guidelines

### Import Order
1. Node.js/Bun built-in imports
2. Third-party library imports (alphabetical)
3. Local imports using relative paths (alphabetical)
4. Type imports if separated

```typescript
import { spawn } from 'node:child_process';
import { Command } from 'commander';
import chalk from 'chalk';
import { logger } from '../lib/logger';
```

### CLI Commands (Commander.js)
- Export default `Command` object
- Use `.option()` for flags with descriptions
- Use `.action()` for command handlers
- Parse arguments from Commander's `opts()` method
- Use `process.exit(0)` for success, `process.exit(1)` for errors

```typescript
export default new Command('expose')
  .description('Expose local service via Cloudflare tunnel')
  .option('-p, --port <ports>', 'Port(s) to expose (comma-separated)')
  .option('-b, --background', 'Run tunnel in background')
  .action(async (options) => {
    await exposeService(options);
  });
```

### Process Spawning (Bun.spawn)
- Use `Bun.spawn()` for subprocess management
- Capture stdout/stderr with `"pipe"` option
- Set `onExit` callback for cleanup
- Use `proc.kill()` for graceful shutdown
- Track PIDs for background mode

```typescript
const proc = Bun.spawn(['cloudflared', 'tunnel', '--url', url], {
  stdout: 'pipe',
  stderr: 'pipe',
  onExit(proc, code, signal) {
    cleanupTunnel(proc.pid);
  }
});
```

### Config Management (~/.config/scf/config.toml)
- Use TOML or JSON format (TOML preferred for readability)
- Config path: `~/.config/scf/config.toml` for config, `tunnels.json` for state
- Default to sensible values if config missing
- Validate config values on load
- Use type-safe getters/setters

```typescript
interface Config {
  default_ports?: string;
  hostname?: string;
  log_level?: 'debug' | 'info' | 'warn' | 'error';
  cloudflared_path?: string;
}
```

### Error Handling
- Wrap cloudflared calls in try-catch
- Use `logger.error()` for user-facing errors with chalk
- Use `console.error()` for debug/logging
- Graceful handling of missing cloudflared (provide install instructions)
- Handle signal interrupts (SIGINT, SIGTERM) for cleanup

```typescript
try {
  await spawnCloudflared(options);
} catch (error) {
  logger.error(chalk.red('Failed to create tunnel:'), error.message);
  process.exit(1);
}
```

## Naming Conventions
- **Commands**: kebab-case (`expose`, `list-tunnels`)
- **Files**: kebab-case (`cloudflared.ts`, `config.ts`)
- **Functions/Variables**: camelCase (`spawnCloudflared`, `tunnelPid`)
- **Classes**: PascalCase (`ConfigManager`, `ProcessTracker`)
- **Interfaces**: PascalCase (`TunnelInfo`, `Config`)
- **Constants**: UPPER_SNAKE_CASE (`DEFAULT_CONFIG_PATH`, `TUNNELS_FILE`)

## TypeScript
- Strict mode enabled (`strict: true`)
- Explicit types for parameters and returns
- Prefer `interface` for object shapes, `type` for unions
- Use `unknown` instead of `any` with proper type guards
- Target: ES2022, Module: ESNext, ModuleResolution: bundler

```typescript
interface TunnelInfo {
  pid: number;
  port: number;
  url: string;
  startedAt: Date;
  status: 'running' | 'stopped' | 'error';
}

function createTunnel(port: number): Promise<TunnelInfo> {
  // Implementation
}
```

## Output/Logging (Chalk)
- Success: `chalk.green('✓')`
- Error: `chalk.red('✗')`
- Warning: `chalk.yellow('⚠')`
- Info: `chalk.blue('ℹ')`
- Dim for metadata: `chalk.dim('...')`

```typescript
logger.success(chalk.green('✓ Tunnel created successfully'));
logger.error(chalk.red('✗ Port already in use'));
logger.info(chalk.blue('ℹ Starting cloudflared...'));
```

## File I/O
- Use `Bun.file()` for reading files
- Use `Bun.write()` for writing files
- Check file existence before reading
- Ensure `~/.config/scf/` directory exists with proper permissions (700)
- Use atomic writes for PID files

## Signal Handling
- Listen for SIGINT (Ctrl+C) and SIGTERM
- Cleanup spawned processes before exit
- Remove PID files on shutdown
- Graceful shutdown of all running tunnels

```typescript
process.on('SIGINT', () => {
  logger.info(chalk.yellow('\nStopping tunnels...'));
  cleanupAll();
  process.exit(0);
});
```

## Important Constraints
- **No comments**: Don't add comments unless requested
- **No console.log**: Use logger functions for consistency
- **Type safety**: Run `bunx tsc --noEmit` before committing
- **Foreground by default**: Background mode requires explicit `-b` flag
- **TryCloudflare only**: No account management or named tunnels
- **Cloudflared detection**: Check binary exists, provide clear install instructions if missing
- **Config precedence**: CLI flags > config file > defaults

## Security
- Config directory: `~/.config/scf/` with restricted permissions (700)
- Never log or expose tunnel tokens/secrets
- Validate port numbers (1-65535)
- Sanitize file paths before use
- Don't execute arbitrary commands

## Testing
- Unit tests: Config parsing, port validation, error handling
- Integration tests: Cloudflared spawning (mock if unavailable)
- Manual testing: Real cloudflared, multiple ports, signal handling
- Test single file: `bun test path/to/test.ts`

## Build/Compilation
- Build script: `bun run build` compiles TypeScript to `dist/`
- Binary creation: `bun build --compile --target=bun-linux-x64 src/cli.ts --outfile dist/scf`
- Cross-platform: Build for Linux x64, macOS ARM64, Windows x64
- No external dependencies in binary (Bun bundles everything)

## Dependencies
- Minimal: Only commander.js and chalk
- Bun's `node:child_process` for process spawning
- No Node.js polyfills (Bun provides native support)
- Keep dev deps minimal: @types/bun, typescript, eslint (if needed)
