import { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Brain, 
  Settings as SettingsIcon, 
  ShieldCheck, 
  Home, 
  CheckSquare, 
  Activity,
  LogOut,
  Sliders,
  Bell
} from 'lucide-react';
import { loadDatabase, getDb, subscribe, updateSettings, wipeAllData, logActivity, completeOnboarding } from './utils/db';
import Onboarding from './components/Onboarding';
import Setup from './components/Setup';
import Chat from './components/Chat';
import Memory from './components/Memory';
import TaskAssistant from './components/TaskAssistant';
import PrivacyDashboard from './components/PrivacyDashboard';
import SmartHome from './components/SmartHome';
import Settings from './components/Settings';
import { PermissionRequest, LocalDatabase } from './types';

// Declare global event for permission prompts
export let triggerPermissionRequest: (req: Omit<PermissionRequest, 'id'>) => Promise<boolean>;

export default function App() {
  const [db, setDb] = useState<LocalDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('chat');
  const [pendingPermission, setPendingPermission] = useState<PermissionRequest | null>(null);
  const [systemPaths, setSystemPaths] = useState<any>({ home: '', desktop: '' });

  // Load database on startup
  useEffect(() => {
    const init = async () => {
      const data = await loadDatabase();
      setDb(data);
      
      // Update HTML theme attribute
      document.documentElement.setAttribute('data-theme', data.settings.theme);
      
      if (window.electronAPI) {
        const paths = await window.electronAPI.systemGetPaths();
        setSystemPaths(paths);
      }
      setLoading(false);
    };
    init();
  }, []);

  // Listen to DB updates
  useEffect(() => {
    const unsubscribe = subscribe(() => {
      const current = getDb();
      setDb({ ...current });
      document.documentElement.setAttribute('data-theme', current.settings.theme);
    });
    return unsubscribe;
  }, []);

  // Define global permission handler
  useEffect(() => {
    triggerPermissionRequest = (req: Omit<PermissionRequest, 'id'>) => {
      return new Promise<boolean>((resolve) => {
        const newRequest: PermissionRequest = {
          ...req,
          id: Math.random().toString(36).substring(7),
          resolve: (approved) => {
            setPendingPermission(null);
            resolve(approved);
          }
        };
        setPendingPermission(newRequest);
      });
    };
  }, []);

  if (loading || !db) {
    return (
      <div className="flex-center" style={{ height: '100vh', flexDirection: 'column', gap: '16px', background: '#06070b' }}>
        <div className="waveform-container">
          <div className="waveform-bar" style={{ background: '#6366f1' }}></div>
          <div className="waveform-bar" style={{ background: '#8b5cf6' }}></div>
          <div className="waveform-bar" style={{ background: '#6366f1' }}></div>
          <div className="waveform-bar" style={{ background: '#8b5cf6' }}></div>
        </div>
        <p style={{ color: '#9ca3af', fontFamily: 'Outfit, sans-serif', letterSpacing: '1px', fontSize: '14px' }}>INITIALIZING LUNA...</p>
      </div>
    );
  }

  // Handle first run flow
  if (db.firstRun) {
    return <Onboarding onComplete={() => completeOnboarding()} />; // Moves to setup
  }

  // Handle setup profile flow
  if (!db.settings.userName) {
    return <Setup onComplete={() => loadDatabase()} />;
  }

  const navItems = [
    { id: 'chat', label: 'AI Companion', icon: MessageSquare },
    { id: 'tasks', label: 'Task Center', icon: CheckSquare },
    { id: 'memory', label: 'Memory Bank', icon: Brain },
    { id: 'smarthome', label: 'Smart Home', icon: Home },
    { id: 'privacy', label: 'Privacy Hub', icon: ShieldCheck },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <div className="app-container" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Custom Draggable Titlebar */}
      <div className="window-titlebar" style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        paddingRight: 0,
        height: '32px',
        alignItems: 'center',
        background: 'rgba(0,0,0,0.3)',
        borderBottom: '1px solid var(--glass-border)',
        userSelect: 'none',
        WebkitAppRegion: 'drag' // Enable dragging window
      } as any}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '12px' }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }}></div>
          <span style={{ fontFamily: 'Outfit', fontWeight: 600, fontSize: '11px', letterSpacing: '0.5px' }}>LUNA AI DESKTOP ASSISTANT</span>
        </div>
        
        {/* Window controls */}
        <div style={{ display: 'flex', height: '100%', WebkitAppRegion: 'no-drag' } as any}>
          <button 
            onClick={() => window.electronAPI?.windowMinimize()}
            title="Minimize"
            style={{
              width: '46px',
              height: '100%',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '16px',
              transition: 'background 0.2s',
              outline: 'none'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
          >
            —
          </button>
          <button 
            onClick={() => window.electronAPI?.windowMaximize()}
            title="Maximize"
            style={{
              width: '46px',
              height: '100%',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              transition: 'background 0.2s',
              outline: 'none'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
          >
            ❑
          </button>
          <button 
            onClick={() => window.electronAPI?.windowClose()}
            title="Close"
            style={{
              width: '46px',
              height: '100%',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              transition: 'all 0.2s',
              outline: 'none'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#e81123';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--text-muted)';
            }}
          >
            ✕
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sidebar */}
        <aside style={{
          width: '260px',
          background: 'rgba(0,0,0,0.3)',
          borderRight: '1px solid var(--glass-border)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '20px 12px'
        }}>
          <div>
            {/* Header info */}
            <div style={{ padding: '0 8px 24px 8px', borderBottom: '1px solid var(--glass-border)', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '20px', color: '#fff', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="font-title" style={{ color: 'var(--accent)' }}>Luna</span>
                <span style={{ fontSize: '10px', background: 'var(--accent-glow)', color: 'var(--accent)', padding: '2px 6px', borderRadius: '4px' }}>v1.0</span>
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Privacy-first desktop agent</p>
            </div>

            {/* Navigation links */}
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px 16px',
                      borderRadius: '10px',
                      border: 'none',
                      background: isActive ? 'var(--accent-glow)' : 'transparent',
                      color: isActive ? '#fff' : 'var(--text-muted)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%',
                      fontFamily: 'inherit',
                      fontSize: '14px',
                      fontWeight: isActive ? 600 : 500,
                      transition: 'all 0.2s ease',
                      borderLeft: isActive ? '3px solid var(--accent)' : '3px solid transparent'
                    }}
                  >
                    <Icon size={18} style={{ color: isActive ? 'var(--accent)' : 'inherit' }} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* User profile footer in sidebar */}
          <div style={{ 
            borderTop: '1px solid var(--glass-border)', 
            paddingTop: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'var(--accent-glow)',
                border: '1px solid var(--accent)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 600,
                fontSize: '14px'
              }}>
                {db.settings.userName.charAt(0).toUpperCase()}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>{db.settings.userName}</span>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: db.settings.aiModel === 'simulated' ? '#f59e0b' : '#10b981' }}></span>
                  {db.settings.aiModel === 'simulated' ? 'offline agent' : `${db.settings.aiModel}`}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Content Pane */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
          {activeTab === 'chat' && <Chat />}
          {activeTab === 'tasks' && <TaskAssistant />}
          {activeTab === 'memory' && <Memory />}
          {activeTab === 'smarthome' && <SmartHome />}
          {activeTab === 'privacy' && <PrivacyDashboard />}
          {activeTab === 'settings' && <Settings />}
        </main>
      </div>

      {/* Global Permission Request Modal Overlay */}
      {pendingPermission && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div className="glass-container" style={{
            width: '100%',
            maxWidth: '460px',
            padding: '24px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
            border: '1px solid rgba(255,255,255,0.15)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '8px',
                background: 'var(--accent-glow)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ShieldCheck size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: '18px', color: '#fff' }}>{pendingPermission.title}</h3>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Permission Request
                </span>
              </div>
            </div>

            <p style={{ fontSize: '14px', color: 'var(--text-muted)', lineHeight: '1.5' }}>
              {pendingPermission.description}
            </p>

            {pendingPermission.params && (
              <div style={{
                background: 'rgba(0,0,0,0.2)',
                borderRadius: '8px',
                padding: '12px',
                fontSize: '12px',
                border: '1px solid var(--glass-border)',
                fontFamily: 'monospace',
                color: '#fff',
                wordBreak: 'break-all',
                maxHeight: '120px',
                overflowY: 'auto'
              }}>
                {JSON.stringify(pendingPermission.params, null, 2)}
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
              <button 
                onClick={() => {
                  logActivity('Permission Denied', 'denied', `Denied permission for: ${pendingPermission.type}`);
                  pendingPermission.resolve(false);
                }}
                className="btn-secondary" 
                style={{ flex: 1, justifyContent: 'center' }}
              >
                Deny Action
              </button>
              <button 
                onClick={() => {
                  logActivity('Permission Approved', 'approved', `Approved permission for: ${pendingPermission.type}`);
                  pendingPermission.resolve(true);
                }}
                className="btn-accent" 
                style={{ flex: 1, justifyContent: 'center' }}
              >
                Approve Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
