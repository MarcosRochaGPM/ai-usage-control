import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, clipboard, Menu, Tray, type BrowserWindow } from 'electron';
import { readClaudeUsage } from './claude';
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

function copyClaudeConfiguration(): void {
  const script = pathToFileURL(join(__dirname, 'claude-statusline.js')).href;
  // Keep the quoted command valid in Bash and PowerShell, even for paths with spaces or shell characters.
  const quotedUrl = script.replace(/['"$`!&]/g, (character) => `%${character.charCodeAt(0).toString(16)}`);
  const configuration = {
    statusLine: { type: 'command', command: `node -e "import('${quotedUrl}')"` },
  };
  clipboard.writeText(JSON.stringify(configuration, null, 2));
}

function startTray(): void {
  const icon = process.platform === 'darwin'
    ? 'TrayTemplate.png'
    : process.platform === 'win32' ? 'tray.ico' : 'tray.png';
  const usageTray = new Tray(join(__dirname, '..', 'assets', icon));
  tray = usageTray;
  const shutdown = new AbortController();
  const providers: Provider[] = [
    { name: 'Claude', read: readClaudeUsage, interval: 5_000, usage: {}, pending: false },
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

  function render(): void {
    const now = Date.now();
    const summaries = providers.map(({ name, usage }) => `${name}: ${formatUsage(usage, name, now)}`);
    const tooltip = ['Uso dos limites', ...summaries].join('\n');
    if (tooltip === displayedTooltip) return;
    displayedTooltip = tooltip;

    if (!hint) usageTray.setToolTip(tooltip);
    contextMenu = Menu.buildFromTemplate([
      { label: 'Uso dos limites', enabled: false },
      ...summaries.map((label) => ({ label, enabled: false })),
      { type: 'separator' },
      { label: 'Atualizar agora', click: () => providers.forEach((provider) => void refresh(provider)) },
      { label: 'Copiar configuração do Claude Code', click: copyClaudeConfiguration },
      { label: 'Configurações…', click: showSettings, visible: process.platform === 'win32' },
      { type: 'separator' },
      { label: 'Sair', role: 'quit' },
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
    render();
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
    console.error('AI Usage Bar: falha ao abrir o ícone da bandeja.', error);
    app.quit();
  });

  app.on('window-all-closed', () => {
    // The tray keeps running when its settings window closes.
  });
}
