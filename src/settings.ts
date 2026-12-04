import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, ipcMain } from 'electron';

const settingsPage = join(__dirname, '..', 'settings', 'index.html');
const settingsUrl = pathToFileURL(settingsPage).href;
const windowTitle = 'AI Usage Control';
const loginItemName = 'AI Usage Bar';
let settingsWindow: BrowserWindow | undefined;

function windowsLaunch() {
  return {
    path: process.execPath,
    // Electron serializes the argument array into the Windows startup command.
    args: process.defaultApp ? [app.getAppPath()] : [],
  };
}

function findLoginItem(launch: ReturnType<typeof windowsLaunch>) {
  return app.getLoginItemSettings(launch).launchItems.find(
    (item) => item.name === loginItemName && item.scope === 'user'
      && item.args.length === launch.args.length
      && item.args.every((arg, index) => arg === launch.args[index]),
  );
}

export function registerSettings(): void {
  const launch = windowsLaunch();
  if (launch.args.length > 0) {
    const legacyArgs = launch.args.map((arg) => `"${arg}"`);
    const legacy = findLoginItem({ ...launch, args: legacyArgs });
    if (legacy) {
      app.setLoginItemSettings({
        ...launch,
        name: loginItemName,
        openAtLogin: true,
        enabled: legacy.enabled,
      });
    }
  }

  ipcMain.handle('settings:launch-at-login', (event, requestedState?: unknown) => {
    const contents = settingsWindow?.webContents;
    if (process.platform !== 'win32' || !contents || event.sender !== contents
      || event.senderFrame !== contents.mainFrame || event.senderFrame.url !== settingsUrl) {
      throw new Error('The startup settings request came from an invalid source.');
    }

    if (requestedState !== undefined) {
      if (typeof requestedState !== 'boolean') {
        throw new TypeError('The startup preference must be a boolean.');
      }
      app.setLoginItemSettings({ ...launch, name: loginItemName, openAtLogin: requestedState });
    }

    return findLoginItem(launch)?.enabled ?? false;
  });
}

export function showSettings(): void {
  if (settingsWindow) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const icon = join(__dirname, '..', 'assets', 'tray.ico');
  const window = new BrowserWindow({
    title: windowTitle,
    icon,
    width: 500,
    height: 224,
    useContentSize: true,
    resizable: false,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'settings-preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  settingsWindow = window;
  window.removeMenu();
  if (process.platform === 'win32') {
    const launch = windowsLaunch();
    const relaunchCommand = [launch.path, ...launch.args]
      .map((path) => `"${path.replace(/\\+$/, '$&$&')}"`)
      .join(' ');
    window.setAppDetails({
      appId: 'AIUsageControl.Desktop',
      appIconPath: icon,
      relaunchCommand,
      relaunchDisplayName: windowTitle,
    });
  }
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.once('ready-to-show', () => window.show());
  window.once('closed', () => {
    settingsWindow = undefined;
  });

  void window.loadFile(settingsPage).catch((error: unknown) => {
    console.error('AI Usage Control: failed to open Settings.', error);
    if (!window.isDestroyed()) window.close();
  });
}
