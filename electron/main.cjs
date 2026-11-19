const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

// Create an offline desktop shell for the static, local-only SignalWatch interface.
function createWindow() {
  const window = new BrowserWindow({
    width: 960,
    height: 760,
    minWidth: 420,
    minHeight: 620,
    backgroundColor: '#07120F',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });

  window.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  // Keep future external links out of the app process and in the default browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
