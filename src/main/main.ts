import { app, BrowserWindow, ipcMain, shell, Notification } from 'electron';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';

let mainWindow: BrowserWindow | null = null;

// Determine DB storage path: %APPDATA%/luna-ai-desktop/luna_storage.json
const getStoragePath = () => {
  const userDataPath = app.getPath('userData');
  if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
  }
  return path.join(userDataPath, 'luna_storage.json');
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    frame: false, // Make window frameless for premium desktop feel
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    backgroundColor: '#06070b', // Matches deep space background
  });

  // Load dev server or production built files
  const devUrl = process.env.LUNA_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
    // Open DevTools in dev mode
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  // Remove default menu bar (File, Edit, View, etc.)
  mainWindow.setMenu(null);

  // Disable default browser reloading keys and shortcuts in production
  if (!devUrl) {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (
        (input.control && input.key.toLowerCase() === 'r') || 
        input.key === 'F5' || 
        (input.control && input.shift && input.key.toLowerCase() === 'i')
      ) {
        event.preventDefault();
      }
    });
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handler: Custom Window Management
ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});

ipcMain.handle('window:close', () => {
  mainWindow?.close();
});

// IPC Handler: Storage DB Load
ipcMain.handle('db:load', async () => {
  const filePath = getStoragePath();
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error loading DB:', error);
  }
  return null;
});

// IPC Handler: Storage DB Save
ipcMain.handle('db:save', async (_, data: object) => {
  const filePath = getStoragePath();
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return { success: true };
  } catch (error: any) {
    console.error('Error saving DB:', error);
    return { success: false, error: error.message };
  }
});

// IPC Handler: File Operations - Read File
ipcMain.handle('fs:read-file', async (_, filePath: string) => {
  try {
    if (!fs.existsSync(filePath)) {
      return { success: false, error: 'File does not exist' };
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    return { success: true, content };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: File Operations - Write File
ipcMain.handle('fs:write-file', async (_, { filePath, content }: { filePath: string; content: string }) => {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, content, 'utf-8');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: File Operations - List Directory
ipcMain.handle('fs:list-dir', async (_, dirPath: string) => {
  try {
    if (!fs.existsSync(dirPath)) {
      return { success: false, error: 'Directory does not exist' };
    }
    const items = fs.readdirSync(dirPath, { withFileTypes: true });
    const result = items.map((item) => {
      const fullPath = path.join(dirPath, item.name);
      let size = 0;
      if (item.isFile()) {
        try {
          size = fs.statSync(fullPath).size;
        } catch (_) {}
      }
      return {
        name: item.name,
        path: fullPath,
        isDirectory: item.isDirectory(),
        size,
      };
    });
    return { success: true, items: result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: File Operations - Rename File
ipcMain.handle('fs:rename', async (_, { oldPath, newPath }: { oldPath: string; newPath: string }) => {
  try {
    if (!fs.existsSync(oldPath)) {
      return { success: false, error: 'Source file does not exist' };
    }
    fs.renameSync(oldPath, newPath);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: Launcher - Launch Desktop Application
ipcMain.handle('shell:launch', async (_, { command }: { command: string }) => {
  return new Promise((resolve) => {
    let cmd = command;
    const lowerCmd = command.toLowerCase().trim();
    
    if (lowerCmd === 'notepad') {
      cmd = 'notepad.exe';
    } else if (lowerCmd === 'calculator' || lowerCmd === 'calc') {
      cmd = 'calc.exe';
    } else if (lowerCmd === 'paint' || lowerCmd === 'mspaint') {
      cmd = 'mspaint.exe';
    } else if (lowerCmd === 'settings') {
      cmd = 'start ms-settings:';
    } else if (lowerCmd === 'control panel' || lowerCmd === 'control') {
      cmd = 'control';
    } else if (lowerCmd === 'task manager' || lowerCmd === 'taskmgr') {
      cmd = 'taskmgr.exe';
    } else if (lowerCmd === 'browser' || lowerCmd === 'chrome') {
      cmd = 'start chrome || start msedge || explorer "https://google.com"';
    } else if (lowerCmd === 'spotify') {
      cmd = 'start spotify || explorer "https://open.spotify.com"';
    } else if (lowerCmd.startsWith('http://') || lowerCmd.startsWith('https://')) {
      shell.openExternal(command);
      resolve({ success: true, message: `Opened URL in default browser: ${command}` });
      return;
    }

    exec(cmd, (error) => {
      if (error) {
        resolve({ success: false, error: error.message });
      } else {
        resolve({ success: true });
      }
    });
  });
});

// IPC Handler: Shell - Open External URL
ipcMain.handle('shell:open-external', async (_, url: string) => {
  try {
    await shell.openExternal(url);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: Notification
ipcMain.handle('notification:show', async (_, { title, body }: { title: string; body: string }) => {
  try {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
      return { success: true };
    }
    return { success: false, error: 'Notifications not supported' };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: Get System Info (e.g. paths)
ipcMain.handle('system:get-paths', async () => {
  return {
    desktop: app.getPath('desktop'),
    documents: app.getPath('documents'),
    downloads: app.getPath('downloads'),
    home: app.getPath('home'),
    temp: app.getPath('temp'),
  };
});
