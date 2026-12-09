import { BrowserWindow, screen, type Rectangle, type Size } from 'electron';
import { unavailableUsageMarker } from './usage';

function hintBounds(anchor: Rectangle, workArea: Rectangle, size: Size): Rectangle {
  const gap = 8;
  const width = Math.min(Math.ceil(size.width), workArea.width);
  const height = Math.min(Math.ceil(size.height), workArea.height);
  const right = workArea.x + workArea.width;
  const bottom = workArea.y + workArea.height;
  const below = anchor.y + anchor.height + gap;
  let x = anchor.x + (anchor.width - width) / 2;
  let y = below + height <= bottom ? below : anchor.y - height - gap;

  if (anchor.x + anchor.width <= workArea.x || anchor.x >= right) {
    x = anchor.x >= right ? right - width - gap : workArea.x + gap;
    y = anchor.y + (anchor.height - height) / 2;
  }

  return {
    x: Math.round(Math.max(workArea.x, Math.min(x, right - width))),
    y: Math.round(Math.max(workArea.y, Math.min(y, bottom - height))),
    width,
    height,
  };
}

export function showTrayHint(text: string, iconBounds?: Rectangle, stayOpen = false): BrowserWindow {
  const cursor = screen.getCursorScreenPoint();
  const anchor = iconBounds && iconBounds.width > 0 && iconBounds.height > 0
    ? iconBounds
    : { ...cursor, width: 0, height: 0 };
  const { workArea } = screen.getDisplayNearestPoint({
    x: Math.round(anchor.x + anchor.width / 2),
    y: Math.round(anchor.y + anchor.height / 2),
  });
  const window = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  window.setIgnoreMouseEvents(true);

  const content = text.split('\n').map((row) => {
    if (row === unavailableUsageMarker.repeat(row.length)) {
      return `<div class="divider" aria-hidden="true"><span>${row.repeat(2)}</span></div>`;
    }
    const escaped = row.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return `<div>${escaped}</div>`;
  }).join('');
  const html = `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
        <title>Usage limits</title>
        <style>
          :root { color-scheme: light dark; }
          body { margin: 0; }
          .summary {
            display: inline-block;
            padding: 6px 10px;
            border: 1px solid #ccc;
            border-radius: 5px;
            color: #202020;
            background: #fafafa;
            font: 12px/16px "Segoe UI", system-ui, sans-serif;
            white-space: pre;
          }
          .divider {
            position: relative;
            height: 1lh;
            overflow: hidden;
          }
          .divider span {
            position: absolute;
            inset-block-start: 0;
            inset-inline-start: 0;
          }
          @media (prefers-color-scheme: dark) {
            .summary { border-color: #3d3d3d; color: #f5f5f5; background: #2b2b2b; }
          }
          @media (forced-colors: active) {
            .summary { border-color: CanvasText; color: CanvasText; background: Canvas; }
          }
        </style>
      </head>
      <body><div class="summary" role="tooltip">${content}</div></body>
    </html>`;

  void window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).then(async () => {
    if (window.isDestroyed()) return;
    const size: Size = await window.webContents.executeJavaScript(
      "const { width, height } = document.querySelector('.summary').getBoundingClientRect(); ({ width, height })",
    );
    if (window.isDestroyed()) return;

    window.setBounds(hintBounds(anchor, workArea, size));
    window.showInactive();
    if (!window.isVisible()) window.show();
    if (!stayOpen) {
      const timeout = setTimeout(() => window.destroy(), 3500);
      window.once('closed', () => clearTimeout(timeout));
    }
  }).catch((error: unknown) => {
    if (window.isDestroyed()) return;
    console.error('AI Usage Control: failed to show the tray summary.', error);
    window.destroy();
  });

  return window;
}
