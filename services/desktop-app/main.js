const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { exec } = require('child_process');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 740,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#030712',
    title: 'Mobile Android Emulator - Desktop Companion',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// 1. Diagnostics Doctor Check
ipcMain.handle('run-doctor', async () => {
  return new Promise((resolve) => {
    exec('docker info --format "{{json .}}"', (err, stdout) => {
      if (err) {
        resolve({
          dockerRunning: false,
          error: 'Docker daemon is offline. Please start Docker Desktop.'
        });
      } else {
        try {
          const info = JSON.parse(stdout || '{}');
          resolve({
            dockerRunning: true,
            version: info.ServerVersion,
            os: info.OperatingSystem,
            cpus: info.NCPU,
            memoryMb: Math.round(info.TotalMemory / (1024 * 1024))
          });
        } catch {
          resolve({ dockerRunning: true, version: 'Running' });
        }
      }
    });
  });
});

// 2. Check Android Container Status
ipcMain.handle('check-container', async (event, name = 'mobile-android-sdk') => {
  return new Promise((resolve) => {
    exec(`docker inspect -f "{{.State.Status}}" ${name}`, (err, stdout) => {
      if (err) {
        resolve({ running: false, status: 'Not Found' });
      } else {
        const st = stdout.trim();
        resolve({ running: st === 'running', status: st });
      }
    });
  });
});

// 3. Start Android Container
ipcMain.handle('start-container', async (event, name = 'mobile-android-sdk') => {
  const cmd = `docker run -d --name ${name} --privileged --device /dev/kvm -e DEVICE="Samsung Galaxy S10" -e WEB_VNC="true" -p 6080:6080 -p 5555:5555 -p 8000:8000 budtmo/docker-android:emulator_13.0`;
  return new Promise((resolve) => {
    exec(`docker rm -f ${name} 2>null; ${cmd}`, (err, stdout, stderr) => {
      if (err) resolve({ success: false, error: stderr || err.message });
      else resolve({ success: true, id: stdout.trim() });
    });
  });
});

// 4. Stop Android Container
ipcMain.handle('stop-container', async (event, name = 'mobile-android-sdk') => {
  return new Promise((resolve) => {
    exec(`docker stop ${name}`, (err) => {
      if (err) resolve({ success: false });
      else resolve({ success: true });
    });
  });
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
