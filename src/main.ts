import { join } from 'node:path';
import { app, clipboard, Menu, Tray, type BrowserWindow, type Rectangle } from 'electron';
import { claudeStatusLineConfiguration, readClaudeUsage } from './claude';
import { createClaudeRefresh } from './claude-refresh';
import { syncClaudeUsage } from './claude-sync';
import { readCodexUsage } from './codex';
import { registerSettings, showSettings } from './settings';
import { showTrayHint } from './tray-hint';
import {
  formatClaudeSummary, formatCodexSummary, unavailableUsageMarker, type ClaudeDetails, type UsageReading,
} from './usage';

let tray: Tray | undefined;

interface Provider {
  read: (signal: AbortSignal) => Promise<UsageReading>;
  interval: number;
  reading: UsageReading;
  pending: boolean;
}

function startTray(): void {
  const icon = process.platform === 'darwin'
    ? 'TrayTemplate.png'
    : process.platform === 'win32' ? 'tray.ico' : 'tray.png';
  const usageTray = new Tray(join(__dirname, '..', 'assets', icon));
  tray = usageTray;
  const shutdown = new AbortController();
  const claude: Provider = {
    read: () => readClaudeUsage(), interval: 5_000, reading: { usage: {} }, pending: false,
  };
  const codex: Provider = {
    read: async (signal) => ({ usage: await readCodexUsage(signal, app.getVersion()) }),
    interval: 60_000,
    reading: { usage: {} },
    pending: false,
  };
  const providers = [claude, codex];
  const customHover = process.platform !== 'linux';
  let claudeDetails: ClaudeDetails = {};
  let displayedTooltip = '';
  let contextMenu: Menu;
  let hint: BrowserWindow | undefined;
  let hoverHint: BrowserWindow | undefined;
  let hoverTimer: NodeJS.Timeout | undefined;
  const claudeRefresh = createClaudeRefresh(queryClaude, shutdown.signal);

  function render(): void {
    const now = Date.now();
    const title = 'Usage limits';
    const claudeRows = formatClaudeSummary(claude.reading, claudeDetails, now);
    const codexRows = formatCodexSummary(codex.reading.usage, now);
    const longestRow = Math.max(...[title, ...claudeRows, ...codexRows].map((row) => row.length));
    // Em dashes are roughly twice as wide as the average character in the native tooltip.
    const divider = unavailableUsageMarker.repeat(Math.ceil(longestRow / 2));
    const tooltip = [title, divider, ...claudeRows, divider, ...codexRows].join('\n');
    if (tooltip === displayedTooltip) return;
    displayedTooltip = tooltip;

    if (!customHover && !hint) usageTray.setToolTip(tooltip);
    contextMenu = Menu.buildFromTemplate([
      { label: title, enabled: false },
      { type: 'separator' },
      ...claudeRows.map((label) => ({ label, enabled: false })),
      { type: 'separator' },
      ...codexRows.map((label) => ({ label, enabled: false })),
      { type: 'separator' },
      { label: 'Refresh now', click: () => {
        providers.forEach((provider) => void refresh(provider));
        void claudeRefresh.refresh();
      } },
      { label: 'Copy Claude Code configuration', click: () => {
        clipboard.writeText(JSON.stringify(claudeStatusLineConfiguration(), null, 2));
      } },
      { label: 'Settings…', click: showSettings, visible: process.platform === 'win32' },
      { type: 'separator' },
      { label: 'Quit', role: 'quit' },
    ]);
    if (process.platform === 'linux') usageTray.setContextMenu(contextMenu);
  }

  async function refresh(provider: Provider): Promise<void> {
    if (provider.pending || shutdown.signal.aborted) return;
    provider.pending = true;
    let reading: UsageReading = { usage: {} };
    try {
      reading = await provider.read(shutdown.signal);
    } catch {
      // A missing cache or unavailable CLI leaves this provider's windows unavailable.
    } finally {
      provider.pending = false;
    }
    if (shutdown.signal.aborted) return;
    provider.reading = reading;
    if (provider === claude) claudeRefresh.scheduleReset(reading.usage.fiveHour?.resetsAt);
    render();
  }

  async function queryClaude(): Promise<void> {
    try {
      const cwd = app.isPackaged ? app.getPath('userData') : app.getAppPath();
      claudeDetails = await syncClaudeUsage(cwd, shutdown.signal);
    } catch {
      // Keep the last Claude snapshot if the background query fails.
    }
    await refresh(claude);
  }

  function showHint(bounds: Rectangle, onHover = false): void {
    hint?.destroy();
    const nextHint = showTrayHint(displayedTooltip, bounds, onHover);
    hint = nextHint;
    if (onHover) hoverHint = nextHint;
    if (!customHover) usageTray.setToolTip('');
    nextHint.once('closed', () => {
      if (hoverHint === nextHint) hoverHint = undefined;
      if (hint !== nextHint) return;
      hint = undefined;
      if (!customHover && !shutdown.signal.aborted) usageTray.setToolTip(displayedTooltip);
    });
  }

  render();
  usageTray.on('click', (_event, bounds) => {
    clearTimeout(hoverTimer);
    showHint(bounds);
  });
  if (customHover) {
    // Windows native tooltips cannot fit the full summary. Reuse the click hint on hover.
    usageTray.on('mouse-enter', () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        if (!hint) showHint(usageTray.getBounds(), true);
      }, 500);
    });
    usageTray.on('mouse-leave', () => {
      clearTimeout(hoverTimer);
      hoverHint?.destroy();
    });
    usageTray.on('right-click', () => {
      clearTimeout(hoverTimer);
      hint?.destroy();
      usageTray.popUpContextMenu(contextMenu);
    });
  }

  const timers = providers.map((provider) => {
    void refresh(provider);
    return setInterval(() => void refresh(provider), provider.interval);
  });
  void claudeRefresh.refresh();
  timers.push(setInterval(() => void claudeRefresh.refresh(), 120_000));

  app.once('before-quit', () => {
    timers.forEach((timer) => clearInterval(timer));
    clearTimeout(hoverTimer);
    shutdown.abort();
    hint?.destroy();
    tray?.destroy();
    tray = undefined;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    app.dock?.hide();
    if (process.platform === 'win32') registerSettings();
    startTray();
  }).catch((error: unknown) => {
    console.error('AI Usage Control: failed to create the tray icon.', error);
    app.quit();
  });

  app.on('window-all-closed', () => {
    // The tray keeps running when its settings window closes.
  });
}
