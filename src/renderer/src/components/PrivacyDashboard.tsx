import { useState, useEffect } from 'react';
import { ShieldAlert, Trash2, ShieldCheck, ToggleLeft, ToggleRight, FileClock, AlertTriangle, ArrowUpRight } from 'lucide-react';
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
        
        {/* Left Column: Security Timeline */}
        <div className="glass-container" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', minHeight: '440px' }}>
          <h3 style={{ fontSize: '16px', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileClock size={16} style={{ color: 'var(--accent)' }} /> Security Audit Trail
          </h3>
          
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            position: 'relative',
            paddingLeft: '24px',
            maxHeight: '440px', 
            overflowY: 'auto', 
            paddingRight: '6px'
          }}>
            {/* Vertical timeline connector line */}
            {logs.length > 0 && (
              <div style={{
                position: 'absolute',
                left: '7px',
                top: '12px',
                bottom: '12px',
                width: '1px',
                background: 'rgba(255,255,255,0.06)'
              }}></div>
            )}

            {logs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)', fontSize: '13px' }}>
                No operations logged yet. Run a chat command to start.
              </div>
            ) : (
              logs.map((log) => {
                const isSuccess = log.status === 'success' || log.status === 'approved';
                const isDenied = log.status === 'denied';
                const isFailed = log.status === 'failed';
                
                const dotColor = 
                  isSuccess ? 'var(--success)' : 
                  isDenied ? 'var(--warning)' : 
                  isFailed ? 'var(--danger)' : 
                  'rgba(255,255,255,0.3)';

                return (
                  <div
                    key={log.id}
                    style={{
                      position: 'relative',
                      marginBottom: '20px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}
                  >
                    {/* Timeline bullet dot */}
                    <div style={{
                      position: 'absolute',
                      left: '-21px',
                      top: '5px',
                      width: '9px',
                      height: '9px',
                      borderRadius: '50%',
                      background: dotColor,
                      boxShadow: `0 0 6px ${dotColor}`,
                      border: '2px solid var(--glass-bg)',
                      zIndex: 2
                    }}></div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '13px', color: '#fff', fontWeight: 600 }}>{log.action}</strong>
                      <span style={{ 
                        fontSize: '9px', 
                        color: dotColor, 
                        fontWeight: 700, 
                        letterSpacing: '0.5px',
                        textTransform: 'uppercase',
                        background: `${dotColor}1A`,
                        padding: '1px 6px',
                        borderRadius: '3px'
                      }}>
                        {log.status}
                      </span>
                    </div>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.5' }}>{log.details}</span>
                    <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.18)', fontFamily: 'monospace' }}>
                      {new Date(log.timestamp).toLocaleTimeString()} — {new Date(log.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Permissions & Wipe */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Permissions selectors */}
          <div className="glass-container" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '15px', color: '#fff', fontFamily: 'Outfit', letterSpacing: '0.2px' }}>Access Permissions</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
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
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid transparent',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.015)';
                    e.currentTarget.style.borderColor = 'var(--glass-border)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.borderColor = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', maxWidth: '80%' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>{p.label}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{p.desc}</span>
                  </div>

                  <button style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: permissions[p.key as keyof PermissionSettings] ? 'var(--accent)' : 'rgba(255,255,255,0.12)', display: 'flex' }}>
                    {permissions[p.key as keyof PermissionSettings] ? <ToggleRight size={30} /> : <ToggleLeft size={30} />}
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
              Wipes all conversations, database memories, and notes from disk.
            </p>

            {confirmWipe ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--warning)', fontSize: '11px', fontWeight: 600 }}>
                  <AlertTriangle size={12} /> CONFIRM WIPE?
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => setConfirmWipe(false)} className="btn-secondary" style={{ flex: 1, padding: '6px', fontSize: '11px', justifyContent: 'center', height: '28px' }}>
                    Cancel
                  </button>
                  <button onClick={handleWipeData} className="btn-accent" style={{ flex: 1, padding: '6px', fontSize: '11px', background: 'var(--danger)', boxShadow: 'none', justifyContent: 'center', height: '28px' }}>
                    Wipe Data
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmWipe(true)}
                className="btn-secondary"
                style={{ width: '100%', borderColor: 'rgba(239, 68, 68, 0.3)', color: 'var(--danger)', justifyContent: 'center', fontSize: '12px', padding: '8px', marginTop: '4px', height: '36px' }}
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
