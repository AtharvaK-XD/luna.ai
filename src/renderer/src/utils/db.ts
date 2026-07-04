import { LocalDatabase, AppSettings, PermissionSettings, ChatSession, MemoryItem, Reminder, Note, TodoItem, ActivityLog, SmartDevice } from '../types';

// Extend window interface for Electron API
declare global {
  interface Window {
    electronAPI?: {
      dbLoad: () => Promise<any>;
      dbSave: (data: any) => Promise<{ success: boolean; error?: string }>;
      fsReadFile: (path: string) => Promise<{ success: boolean; content?: string; error?: string }>;
      fsWriteFile: (path: string, content: string) => Promise<{ success: boolean; error?: string }>;
      fsListDir: (path: string) => Promise<{ success: boolean; items?: any[]; error?: string }>;
      fsRename: (oldPath: string, newPath: string) => Promise<{ success: boolean; error?: string }>;
      shellLaunch: (command: string) => Promise<{ success: boolean; error?: string }>;
      shellOpenExternal: (url: string) => Promise<{ success: boolean; error?: string }>;
      notificationShow: (title: string, body: string) => Promise<{ success: boolean; error?: string }>;
      systemGetPaths: () => Promise<{ desktop: string; documents: string; downloads: string; home: string; temp: string }>;
      windowMinimize: () => Promise<void>;
      windowMaximize: () => Promise<void>;
      windowClose: () => Promise<void>;
    };
  }
}

const DEFAULT_DB: LocalDatabase = {
  firstRun: true,
  settings: {
    userName: 'Explorer',
    assistantName: 'Luna',
    language: 'English',
    theme: 'space',
    aiModel: 'simulated',
    geminiKey: '',
    fontSize: 'medium',
    aiPersonality: 'friendly',
    voiceEnabled: false,
    ttsEnabled: false
  },
  permissions: {
    allowFiles: false,
    allowShell: false,
    allowNotifications: true,
    allowIoT: true
  },
  sessions: [],
  memories: [
    { id: '1', content: 'Prefers dark space theme settings.', category: 'preference', createdAt: new Date().toISOString() },
    { id: '2', content: 'Works primarily with TypeScript and web applications.', category: 'preference', createdAt: new Date().toISOString() }
  ],
  reminders: [
    { id: '1', title: 'Launch Luna Desktop Assistant', time: new Date(Date.now() + 60000 * 30).toISOString(), completed: false, createdAt: new Date().toISOString() }
  ],
  notes: [
    { id: '1', title: 'Luna Welcome Note', content: 'Welcome to Luna. An AI desktop assistant built to protect privacy, store local memory, and run desktop automations safely.', createdAt: new Date().toISOString() }
  ],
  todos: [
    { id: '1', text: 'Set assistant voice preferences', completed: false, createdAt: new Date().toISOString() },
    { id: '2', text: 'Connect local Ollama engine', completed: false, createdAt: new Date().toISOString() }
  ],
  activityLogs: [
    { id: '1', action: 'System Setup', status: 'info', timestamp: new Date().toISOString(), details: 'Luna database storage initialized.' }
  ],
  smartDevices: [
    { id: 'light-living', name: 'Living Room Light', type: 'light', state: false, value: 80 },
    { id: 'light-bedroom', name: 'Bedroom Light', type: 'light', state: false, value: 50 },
    { id: 'thermostat-main', name: 'Home Thermostat', type: 'thermostat', state: true, value: 22 },
    { id: 'speaker-living', name: 'Living Room Speaker', type: 'speaker', state: false, value: 'Paused' },
    { id: 'coffee-maker', name: 'Coffee Brewer', type: 'coffee', state: false }
  ]
};

let currentDb: LocalDatabase = { ...DEFAULT_DB };
const listeners = new Set<() => void>();

// Subscribe to database changes
export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const notify = () => {
  listeners.forEach((listener) => listener());
};

// Load database from file system
export const loadDatabase = async (): Promise<LocalDatabase> => {
  if (window.electronAPI) {
    const data = await window.electronAPI.dbLoad();
    if (data) {
      // Merge keys to ensure compatibility with defaults if DB existed previously
      currentDb = {
        ...DEFAULT_DB,
        ...data,
        settings: { ...DEFAULT_DB.settings, ...data.settings },
        permissions: { ...DEFAULT_DB.permissions, ...data.permissions }
      };
    } else {
      currentDb = { ...DEFAULT_DB };
      await saveDatabase();
    }
  } else {
    // Web fallback
    const local = localStorage.getItem('luna_db');
    if (local) {
      currentDb = JSON.parse(local);
    } else {
      currentDb = { ...DEFAULT_DB };
      localStorage.setItem('luna_db', JSON.stringify(currentDb));
    }
  }
  notify();
  return currentDb;
};

// Save database to file system
export const saveDatabase = async (): Promise<void> => {
  if (window.electronAPI) {
    await window.electronAPI.dbSave(currentDb);
  } else {
    localStorage.setItem('luna_db', JSON.stringify(currentDb));
  }
  notify();
};

export const getDb = (): LocalDatabase => {
  return currentDb;
};

// Getters & Setters helpers
export const getSettings = (): AppSettings => currentDb.settings;

export const completeOnboarding = async (): Promise<void> => {
  currentDb.firstRun = false;
  await saveDatabase();
};

export const updateSettings = async (settings: Partial<AppSettings>): Promise<void> => {
  currentDb.settings = { ...currentDb.settings, ...settings };
  await saveDatabase();
};

export const getPermissions = (): PermissionSettings => currentDb.permissions;

export const updatePermissions = async (perms: Partial<PermissionSettings>): Promise<void> => {
  currentDb.permissions = { ...currentDb.permissions, ...perms };
  await saveDatabase();
};

export const getSessions = (): ChatSession[] => currentDb.sessions;

export const saveSession = async (session: ChatSession): Promise<void> => {
  const idx = currentDb.sessions.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    currentDb.sessions[idx] = session;
  } else {
    currentDb.sessions.unshift(session);
  }
  await saveDatabase();
};

export const deleteSession = async (sessionId: string): Promise<void> => {
  currentDb.sessions = currentDb.sessions.filter((s) => s.id !== sessionId);
  await saveDatabase();
};

export const getMemories = (): MemoryItem[] => currentDb.memories;

export const addMemory = async (content: string, category: MemoryItem['category'] = 'preference'): Promise<MemoryItem> => {
  const item: MemoryItem = {
    id: Math.random().toString(36).substring(7),
    content,
    category,
    createdAt: new Date().toISOString()
  };
  currentDb.memories.unshift(item);
  await logActivity('Added Memory', 'success', `Remembered: "${content.substring(0, 40)}${content.length > 40 ? '...' : ''}"`);
  await saveDatabase();
  return item;
};

export const deleteMemory = async (id: string): Promise<void> => {
  currentDb.memories = currentDb.memories.filter((m) => m.id !== id);
  await saveDatabase();
};

export const getReminders = (): Reminder[] => currentDb.reminders;

export const addReminder = async (title: string, time: string): Promise<Reminder> => {
  const item: Reminder = {
    id: Math.random().toString(36).substring(7),
    title,
    time,
    completed: false,
    createdAt: new Date().toISOString()
  };
  currentDb.reminders.unshift(item);
  await logActivity('Created Reminder', 'success', `Reminder set: "${title}" for ${new Date(time).toLocaleString()}`);
  await saveDatabase();
  return item;
};

export const toggleReminder = async (id: string): Promise<void> => {
  currentDb.reminders = currentDb.reminders.map((r) => 
    r.id === id ? { ...r, completed: !r.completed } : r
  );
  await saveDatabase();
};

export const deleteReminder = async (id: string): Promise<void> => {
  currentDb.reminders = currentDb.reminders.filter((r) => r.id !== id);
  await saveDatabase();
};

export const getNotes = (): Note[] => currentDb.notes;

export const addNote = async (title: string, content: string, filePath?: string): Promise<Note> => {
  const item: Note = {
    id: Math.random().toString(36).substring(7),
    title,
    content,
    filePath,
    createdAt: new Date().toISOString()
  };
  currentDb.notes.unshift(item);
  await logActivity('Created Note', 'success', `Saved note: "${title}"`);
  await saveDatabase();
  return item;
};

export const updateNote = async (id: string, content: string): Promise<void> => {
  currentDb.notes = currentDb.notes.map((n) => 
    n.id === id ? { ...n, content } : n
  );
  await saveDatabase();
};

export const deleteNote = async (id: string): Promise<void> => {
  currentDb.notes = currentDb.notes.filter((n) => n.id !== id);
  await saveDatabase();
};

export const getTodos = (): TodoItem[] => currentDb.todos;

export const addTodo = async (text: string): Promise<TodoItem> => {
  const item: TodoItem = {
    id: Math.random().toString(36).substring(7),
    text,
    completed: false,
    createdAt: new Date().toISOString()
  };
  currentDb.todos.push(item);
  await saveDatabase();
  return item;
};

export const toggleTodo = async (id: string): Promise<void> => {
  currentDb.todos = currentDb.todos.map((t) => 
    t.id === id ? { ...t, completed: !t.completed } : t
  );
  await saveDatabase();
};

export const deleteTodo = async (id: string): Promise<void> => {
  currentDb.todos = currentDb.todos.filter((t) => t.id !== id);
  await saveDatabase();
};

export const getSmartDevices = (): SmartDevice[] => currentDb.smartDevices;

export const updateSmartDevice = async (id: string, state: boolean | string | number, value?: string | number): Promise<void> => {
  currentDb.smartDevices = currentDb.smartDevices.map((d) => {
    if (d.id === id) {
      const updated: SmartDevice = { ...d, state };
      if (value !== undefined) {
        updated.value = value;
      }
      return updated;
    }
    return d;
  });
  await saveDatabase();
};

export const getLogs = (): ActivityLog[] => currentDb.activityLogs;

export const logActivity = async (action: string, status: ActivityLog['status'], details: string): Promise<void> => {
  const log: ActivityLog = {
    id: Math.random().toString(36).substring(7),
    action,
    status,
    timestamp: new Date().toISOString(),
    details
  };
  currentDb.activityLogs.unshift(log);
  // Cap logs at 100 entries to save space
  if (currentDb.activityLogs.length > 100) {
    currentDb.activityLogs = currentDb.activityLogs.slice(0, 100);
  }
  await saveDatabase();
};

export const wipeAllData = async (): Promise<void> => {
  currentDb = {
    ...DEFAULT_DB,
    firstRun: true,
    sessions: [],
    memories: [],
    reminders: [],
    notes: [],
    todos: [],
    activityLogs: [
      { id: '1', action: 'Data Wipe', status: 'warning', timestamp: new Date().toISOString(), details: 'All user data wiped.' }
    ]
  };
  await saveDatabase();
};
