import type { LogLevel } from "../config/env.js";

const ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export interface Logger {
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
}

export function createLogger(level: LogLevel = "info"): Logger {
  const enabled = (target: LogLevel) => ORDER[target] >= ORDER[level];
  return {
    debug: (...args) => {
      if (enabled("debug")) console.debug(...args);
    },
    info: (...args) => {
      if (enabled("info")) console.log(...args);
    },
    warn: (...args) => {
      if (enabled("warn")) console.warn(...args);
    },
    error: (...args) => {
      if (enabled("error")) console.error(...args);
    },
  };
}
