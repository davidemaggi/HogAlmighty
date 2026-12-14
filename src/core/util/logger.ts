export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

export interface LogSink {
  (level: Exclude<LogLevel, 'silent'>, scope: string, message: string, data?: unknown): void;
}

const consoleSink: LogSink = (level, scope, message, data) => {
  const line = `[${scope}] ${message}`;
  const fn =
    level === 'debug'
      ? console.debug
      : level === 'info'
        ? console.info
        : level === 'warn'
          ? console.warn
          : console.error;
  if (data === undefined) fn(line);
  else fn(line, data);
};

let globalLevel: LogLevel = 'info';
let sink: LogSink = consoleSink;

export function setLogLevel(level: LogLevel): void {
  globalLevel = level;
}

export function getLogLevel(): LogLevel {
  return globalLevel;
}

/** Replace the output sink (tests use this to capture or silence logs). */
export function setLogSink(next: LogSink | null): void {
  sink = next ?? consoleSink;
}

export interface Logger {
  debug(message: string, data?: unknown): void;
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
  child(scope: string): Logger;
}

export function createLogger(scope: string): Logger {
  const emit = (level: Exclude<LogLevel, 'silent'>, message: string, data?: unknown): void => {
    if (ORDER[level] < ORDER[globalLevel]) return;
    sink(level, scope, message, data);
  };
  return {
    debug: (m, d) => emit('debug', m, d),
    info: (m, d) => emit('info', m, d),
    warn: (m, d) => emit('warn', m, d),
    error: (m, d) => emit('error', m, d),
    child: (sub) => createLogger(`${scope}:${sub}`),
  };
}
