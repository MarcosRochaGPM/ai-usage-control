import { homedir } from 'node:os';
import { createInterface } from 'node:readline';
import { spawn } from 'cross-spawn';
import { type Usage, usageWindow } from './usage';

interface CodexWindow {
  usedPercent?: unknown;
  windowDurationMins?: unknown;
  resetsAt?: unknown;
}

interface CodexBucket {
  limitId?: string;
  primary?: CodexWindow;
  secondary?: CodexWindow;
}

export function parseCodexRateLimits(input: unknown): Usage {
  const limits = input as {
    rateLimits?: CodexBucket;
    rateLimitsByLimitId?: Record<string, CodexBucket>;
  } | null;
  const fallback = limits?.rateLimits;
  const bucket = limits?.rateLimitsByLimitId?.codex
    ?? (fallback?.limitId === undefined || fallback.limitId === 'codex' ? fallback : undefined);
  const windows = [bucket?.primary, bucket?.secondary];
  const fiveHour = windows.find((window) => window?.windowDurationMins === 5 * 60);
  const weekly = windows.find((window) => window?.windowDurationMins === 7 * 24 * 60);

  return {
    fiveHour: usageWindow(fiveHour?.usedPercent, fiveHour?.resetsAt),
    weekly: usageWindow(weekly?.usedPercent, weekly?.resetsAt),
  };
}

interface CodexResponse {
  id?: number;
  result?: unknown;
  error?: unknown;
}

export async function readCodexUsage(signal: AbortSignal, version: string): Promise<Usage> {
  signal.throwIfAborted();

  return new Promise((resolve, reject) => {
    const child = spawn(process.env.AI_USAGE_BAR_CODEX || 'codex', ['app-server'], {
      cwd: homedir(),
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    const { stdin, stdout } = child;
    if (!stdin || !stdout) {
      child.kill();
      reject(new Error('The Codex App Server did not open a stdio connection.'));
      return;
    }

    const lines = createInterface({ input: stdout });
    let finished = false;
    let expectedId = 1;
    const timeout = setTimeout(() => finish(new Error('The Codex usage request timed out.')), 15_000);
    const abort = () => finish(new Error('The Codex usage request was canceled.'));
    signal.addEventListener('abort', abort, { once: true });

    function finish(error?: Error, usage?: Usage): void {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      lines.close();
      stdin?.end();

      if (child.pid && child.exitCode === null && child.signalCode === null) {
        const stop = setTimeout(() => child.kill(), 1000);
        stop.unref();
        child.once('exit', () => clearTimeout(stop));
      }

      if (error) reject(error);
      else resolve(usage ?? {});
    }

    function send(message: object): void {
      stdin?.write(`${JSON.stringify(message)}\n`);
    }

    child.once('error', finish);
    child.once('close', () => finish(new Error('The Codex App Server exited before responding.')));
    stdin.on('error', finish);
    lines.on('error', finish);
    lines.on('line', (line) => {
      let response: CodexResponse | null;
      try {
        response = JSON.parse(line);
      } catch {
        return;
      }

      if (finished || response?.id !== expectedId) return;
      if (response.error || response.result === undefined) {
        finish(new Error('The Codex App Server did not return account limits.'));
        return;
      }

      if (expectedId === 1) {
        expectedId = 2;
        send({ method: 'initialized' });
        send({ id: 2, method: 'account/rateLimits/read' });
      } else {
        finish(undefined, parseCodexRateLimits(response.result));
      }
    });

    send({
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'ai_usage_bar', title: 'AI Usage Bar', version } },
    });
  });
}
