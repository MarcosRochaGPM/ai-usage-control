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
    // Electron needs the absolute project path as a quoted Windows argument.
    args: process.defaultApp ? [`"${app.getAppPath()}"`] : [],
  };
}

export function registerSettings(): void {
  ipcMain.handle('settings:launch-at-login', (event, requestedState?: unknown) => {
    const contents = settingsWindow?.webContents;
    if (process.platform !== 'win32' || !contents || event.sender !== contents
      || event.senderFrame !== contents.mainFrame || event.senderFrame.url !== settingsUrl) {
      throw new Error('Origem inválida para a configuração de inicialização.');
    }

    const launch = windowsLaunch();
    if (requestedState !== undefined) {
      if (typeof requestedState !== 'boolean') {
        throw new TypeError('A configuração de inicialização deve ser booleana.');
      }
      app.setLoginItemSettings({ ...launch, name: loginItemName, openAtLogin: requestedState });
    }

    return app.getLoginItemSettings(launch).launchItems.some(
      (item) => item.name === loginItemName && item.scope === 'user' && item.enabled
        && item.args.length === launch.args.length
        && item.args.every((arg, index) => arg === launch.args[index]),
    );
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
    window.setAppDetails({
      appId: 'AIUsageControl.Desktop',
      appIconPath: icon,
      relaunchCommand: [`"${launch.path}"`, ...launch.args].join(' '),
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
    console.error('AI Usage Bar: falha ao abrir as configurações.', error);
    if (!window.isDestroyed()) window.close();
  });
}
