import chalk from 'chalk';

class Logger {
  success(message: string, ...args: unknown[]): void {
    console.log(chalk.green('✓'), message, ...args);
  }

  error(message: string, ...args: unknown[]): void {
    console.error(chalk.red('✗'), message, ...args);
  }

  warn(message: string, ...args: unknown[]): void {
    console.warn(chalk.yellow('⚠'), message, ...args);
  }

  info(message: string, ...args: unknown[]): void {
    console.log(chalk.blue('ℹ'), message, ...args);
  }

  debug(message: string, ...args: unknown[]): void {
    console.log(chalk.dim('┃'), message, ...args);
  }

  dim(message: string, ...args: unknown[]): void {
    console.log(chalk.dim(message), ...args);
  }
}

export const logger = new Logger();
