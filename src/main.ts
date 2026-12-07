import { join } from 'node:path';
import { app, clipboard, Menu, Tray, type BrowserWindow } from 'electron';
import { claudeStatusLineConfiguration, readClaudeUsage } from './claude';
import { createClaudeRefresh } from './claude-refresh';
import { syncClaudeUsage } from './claude-sync';
import { readCodexUsage } from './codex';
import { registerSettings, showSettings } from './settings';
import { showTrayHint } from './tray-hint';
import { formatUsage, type Usage, type UsageProvider } from './usage';

let tray: Tray | undefined;

interface Provider {
  name: UsageProvider;
  read: (signal: AbortSignal) => Promise<Usage>;
  interval: number;
  usage: Usage;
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
    name: 'Claude', read: () => readClaudeUsage(), interval: 5_000, usage: {}, pending: false,
  };
  const providers: Provider[] = [
    claude,
    {
      name: 'Codex',
      read: (signal) => readCodexUsage(signal, app.getVersion()),
      interval: 60_000,
      usage: {},
      pending: false,
    },
  ];
  let displayedTooltip = '';
  let contextMenu: Menu;
  let hint: BrowserWindow | undefined;
  const claudeRefresh = createClaudeRefresh(queryClaude, shutdown.signal);

  function render(): void {
    const now = Date.now();
    const summaries = providers.map(({ name, usage }) => `${name}: ${formatUsage(usage, name, now)}`);
    const tooltip = ['Usage limits', ...summaries].join('\n');
    if (tooltip === displayedTooltip) return;
    displayedTooltip = tooltip;

    if (!hint) usageTray.setToolTip(tooltip);
    contextMenu = Menu.buildFromTemplate([
      { label: 'Usage limits', enabled: false },
      ...summaries.map((label) => ({ label, enabled: false })),
      { type: 'separator' },
      { label: 'Refresh now', click: () => {
        providers.forEach((provider) => void refresh(provider));
        void claudeRefresh.refresh();
      } },
      { label: 'Copy Claude Code configuration', click: () => {
        try {
          clipboard.writeText(JSON.stringify(claudeStatusLineConfiguration(), null, 2));
        } catch (error) {
          console.error('AI Usage Control: failed to prepare the Claude Code configuration.', error);
        }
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
    let usage: Usage = {};
    try {
      usage = await provider.read(shutdown.signal);
    } catch {
      // A missing cache or unavailable CLI leaves this provider's windows unavailable.
    } finally {
      provider.pending = false;
    }
    if (shutdown.signal.aborted) return;
    provider.usage = usage;
    if (provider === claude) claudeRefresh.scheduleReset(usage.fiveHour?.resetsAt);
    render();
  }

  async function queryClaude(): Promise<void> {
    try {
      const cwd = app.isPackaged ? app.getPath('userData') : app.getAppPath();
      await syncClaudeUsage(cwd, shutdown.signal);
    } catch {
      // Keep the last Claude snapshot if the background query fails.
    }
    await refresh(claude);
  }

  render();
  usageTray.on('click', (_event, bounds) => {
    hint?.destroy();
    const nextHint = showTrayHint(displayedTooltip, bounds);
    hint = nextHint;
    usageTray.setToolTip('');
    nextHint.once('closed', () => {
      if (hint !== nextHint) return;
      hint = undefined;
      if (!shutdown.signal.aborted) usageTray.setToolTip(displayedTooltip);
    });
  });
  if (process.platform !== 'linux') {
    usageTray.on('right-click', () => {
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
