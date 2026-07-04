export interface Attachment {
  name: string;
  path: string;
  type: 'image' | 'text' | 'pdf' | 'folder';
  size?: number;
}

export interface ActionInfo {
  type: 'create_reminder' | 'create_note' | 'create_todo' | 'launch_app' | 'summarize_file' | 'organize_files' | 'smart_home';
  params: any;
  status: 'pending' | 'approved' | 'denied' | 'success' | 'failed';
  message?: string;
}

export interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  attachments?: Attachment[];
  actions?: ActionInfo[];
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: string;
}

export interface MemoryItem {
  id: string;
  content: string;
  category: 'preference' | 'bio' | 'app' | 'info' | 'other';
  createdAt: string;
}

export interface Reminder {
  id: string;
  title: string;
  time: string; // ISO string
  completed: boolean;
  createdAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  filePath?: string;
  createdAt: string;
}

export interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
}

export interface AppSettings {
  userName: string;
  assistantName: string;
  language: string;
  theme: 'space' | 'cyberpunk' | 'forest' | 'sunset';
  aiModel: string; // e.g., 'llama3', 'gemma2', 'phi3', 'gemini-flash', 'simulated'
  geminiKey?: string;
  fontSize: 'small' | 'medium' | 'large';
  aiPersonality: 'friendly' | 'professional' | 'concise' | 'whimsical';
  voiceEnabled: boolean;
  ttsEnabled: boolean;
}

export interface PermissionSettings {
  allowFiles: boolean;
  allowShell: boolean;
  allowNotifications: boolean;
  allowIoT: boolean;
}

export interface ActivityLog {
  id: string;
  action: string;
  status: 'approved' | 'denied' | 'success' | 'failed' | 'info';
  timestamp: string;
  details: string;
}

export interface SmartDevice {
  id: string;
  name: string;
  type: 'light' | 'thermostat' | 'speaker' | 'coffee';
  state: boolean | string | number;
  value?: string | number; // e.g., temperature level, volume, brightness
}

export interface PermissionRequest {
  id: string;
  type: ActionInfo['type'];
  title: string;
  description: string;
  params: any;
  resolve: (approved: boolean) => void;
}

export interface LocalDatabase {
  firstRun: boolean;
  settings: AppSettings;
  permissions: PermissionSettings;
  sessions: ChatSession[];
  memories: MemoryItem[];
  reminders: Reminder[];
  notes: Note[];
  todos: TodoItem[];
  activityLogs: ActivityLog[];
  smartDevices: SmartDevice[];
}
