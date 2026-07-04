import { useState, useEffect } from 'react';
import { ShieldAlert, Trash2, ShieldCheck, ToggleLeft, ToggleRight, FileClock, AlertTriangle } from 'lucide-react';
import { getPermissions, updatePermissions, getLogs, wipeAllData, subscribe } from '../utils/db';
import { PermissionSettings, ActivityLog } from '../types';

export default function PrivacyDashboard() {
  const [permissions, setPermissions] = useState<PermissionSettings | null>(null);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const loadData = () => {
    setPermissions(getPermissions());
    setLogs(getLogs());
  };

  useEffect(() => {
    loadData();
    const unsubscribe = subscribe(loadData);
    return unsubscribe;
  }, []);

  const togglePermission = async (key: keyof PermissionSettings) => {
    if (!permissions) return;
    const newVal = !permissions[key];
    await updatePermissions({ [key]: newVal });
  };

  const handleWipeData = async () => {
    await wipeAllData();
    setConfirmWipe(false);
    // Reload app to onboarding
    window.location.reload();
  };

  if (!permissions) return null;

  return (
    <div style={{ padding: '30px', height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Title Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{
          width: '44px',
          height: '44px',
          borderRadius: '12px',
          background: 'var(--accent-glow)',
          color: 'var(--accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 24px var(--accent-glow)'
        }}>
          <ShieldCheck size={24} />
        </div>
        <div>
          <h2 className="font-title" style={{ fontSize: '22px', color: '#fff' }}>Privacy Hub</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Audit workspace access logs and manage security settings.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '24px', alignItems: 'start' }}>
        
        {/* Left Column: Logs history */}
        <div className="glass-container" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', minHeight: '400px' }}>
          <h3 style={{ fontSize: '16px', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileClock size={16} style={{ color: 'var(--accent)' }} /> Security Audit Log
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '420px', overflowY: 'auto', paddingRight: '6px' }}>
            {logs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontSize: '13px' }}>
                No events recorded.
              </div>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    background: 'rgba(255,255,255,0.01)',
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '13px', color: '#fff' }}>{log.action}</strong>
                    <span style={{
                      fontSize: '9px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      background: 
                        log.status === 'success' || log.status === 'approved' ? 'rgba(16,185,129,0.12)' : 
                        log.status === 'denied' ? 'rgba(245,158,11,0.12)' : 
                        log.status === 'failed' ? 'rgba(239,68,68,0.12)' : 
                        'rgba(255,255,255,0.05)',
                      color: 
                        log.status === 'success' || log.status === 'approved' ? 'var(--success)' : 
                        log.status === 'denied' ? 'var(--warning)' : 
                        log.status === 'failed' ? 'var(--danger)' : 
                        'var(--text-muted)'
                    }}>
                      {log.status}
                    </span>
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.4' }}>{log.details}</span>
                  <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.2)', marginTop: '2px' }}>
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Global Permissions & Factory Wipe */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Permissions toggler */}
          <div className="glass-container" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '15px', color: '#fff' }}>Access Permissions</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {[
                { key: 'allowFiles', label: 'Local Files Access', desc: 'Read and write project documents' },
                { key: 'allowShell', label: 'System App Shell', desc: 'Launch Windows applications' },
                { key: 'allowNotifications', label: 'OS Alerts & Popups', desc: 'Trigger native banner notifications' },
                { key: 'allowIoT', label: 'Local IoT Controls', desc: 'Publish smart home controller states' }
              ].map((p) => (
                <div
                  key={p.key}
                  onClick={() => togglePermission(p.key as any)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    padding: '8px',
                    borderRadius: '6px',
                    transition: 'background 0.2s ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>{p.label}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{p.desc}</span>
                  </div>

                  <button style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: permissions[p.key as keyof PermissionSettings] ? 'var(--accent)' : 'rgba(255,255,255,0.15)', display: 'flex' }}>
                    {permissions[p.key as keyof PermissionSettings] ? <ToggleRight size={32} /> : <ToggleLeft size={32} />}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Wipe Zone */}
          <div className="glass-container" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            <h3 style={{ fontSize: '15px', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldAlert size={16} /> Danger Zone
            </h3>
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: '1.4' }}>
              Permanently wipe conversations, database memories, configurations, and active notes stored on disk.
            </p>

            {confirmWipe ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--warning)', fontSize: '11px', fontWeight: 600 }}>
                  <AlertTriangle size={12} /> ARE YOU ABSOLUTELY SURE?
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => setConfirmWipe(false)} className="btn-secondary" style={{ flex: 1, padding: '6px', fontSize: '11px', justifyContent: 'center' }}>
                    Cancel
                  </button>
                  <button onClick={handleWipeData} className="btn-accent" style={{ flex: 1, padding: '6px', fontSize: '11px', background: 'var(--danger)', boxShadow: 'none', justifyContent: 'center' }}>
                    Confirm Wipe
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmWipe(true)}
                className="btn-secondary"
                style={{ width: '100%', borderColor: 'rgba(239, 68, 68, 0.3)', color: 'var(--danger)', justifyContent: 'center', fontSize: '12px', padding: '8px', marginTop: '4px' }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.05)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <Trash2 size={14} /> Wipe All Local Data
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
