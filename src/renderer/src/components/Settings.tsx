import { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save, User, Cpu, Sparkles, Languages, Type, ShieldCheck } from 'lucide-react';
import { getSettings, updateSettings, subscribe, logActivity } from '../utils/db';
import { checkOllamaConnection, listOllamaModels } from '../utils/ai';
import { AppSettings } from '../types';

export default function Settings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [ollamaConnected, setOllamaConnected] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const loadSettingsData = async () => {
    setSettings(getSettings());
    const connected = await checkOllamaConnection();
    setOllamaConnected(connected);
    if (connected) {
      const models = await listOllamaModels();
      setOllamaModels(models);
    }
  };

  useEffect(() => {
    loadSettingsData();
    const unsubscribe = subscribe(() => {
      setSettings(getSettings());
    });
    return unsubscribe;
  }, []);

  const handleChange = (key: keyof AppSettings, value: any) => {
    if (!settings) return;
    setSettings({ ...settings, [key]: value });
  };

  const handleSave = async () => {
    if (!settings) return;
    await updateSettings(settings);
    await logActivity('Settings Update', 'success', 'User configurations updated.');
    
    // Update theme HTML attribute
    document.documentElement.setAttribute('data-theme', settings.theme);

    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  if (!settings) return null;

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
          <SettingsIcon size={24} />
        </div>
        <div>
          <h2 className="font-title" style={{ fontSize: '22px', color: '#fff' }}>Workspace Settings</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Configure user preferences and AI companion connection states.</p>
        </div>
      </div>

      <div className="glass-container" style={{ padding: '30px', display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '720px' }}>
        
        {/* Form grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
          
          {/* User Name */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <User size={14} /> Your Name
            </label>
            <input
              type="text"
              value={settings.userName}
              onChange={(e) => handleChange('userName', e.target.value)}
              className="input-field"
            />
          </div>

          {/* Assistant Name */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={14} /> AI Assistant Name
            </label>
            <input
              type="text"
              value={settings.assistantName}
              onChange={(e) => handleChange('assistantName', e.target.value)}
              className="input-field"
            />
          </div>

          {/* Language selection */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Languages size={14} /> Preferred Language
            </label>
            <select
              value={settings.language}
              onChange={(e) => handleChange('language', e.target.value)}
              className="input-field"
              style={{ cursor: 'pointer' }}
            >
              <option value="English">English</option>
              <option value="Spanish">Español</option>
              <option value="French">Français</option>
              <option value="German">Deutsch</option>
              <option value="Hindi">हिन्दी</option>
            </select>
          </div>

          {/* AI Personality */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={14} /> AI Personality
            </label>
            <select
              value={settings.aiPersonality}
              onChange={(e) => handleChange('aiPersonality', e.target.value)}
              className="input-field"
              style={{ cursor: 'pointer' }}
            >
              <option value="friendly">Friendly & Helpful</option>
              <option value="professional">Professional & Direct</option>
              <option value="concise">Short & Concise</option>
              <option value="whimsical">Whimsical & Fun</option>
            </select>
          </div>

          {/* Theme selection */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Type size={14} /> Theme Palette
            </label>
            <select
              value={settings.theme}
              onChange={(e) => handleChange('theme', e.target.value)}
              className="input-field"
              style={{ cursor: 'pointer' }}
            >
              <option value="space">Space Indigo (Default)</option>
              <option value="cyberpunk">Cyberpunk Neon</option>
              <option value="forest">Forest Glow</option>
              <option value="sunset">Sunset Gold</option>
            </select>
          </div>

          {/* Font scale */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Type size={14} /> Font Size Scaling
            </label>
            <select
              value={settings.fontSize}
              onChange={(e) => handleChange('fontSize', e.target.value)}
              className="input-field"
              style={{ cursor: 'pointer' }}
            >
              <option value="small">Small (12px)</option>
              <option value="medium">Medium (14px) [Default]</option>
              <option value="large">Large (16px)</option>
            </select>
          </div>

          {/* Model core selection */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', gridColumn: 'span 2' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Cpu size={14} /> AI Model Driver
            </label>
            <select
              value={settings.aiModel}
              onChange={(e) => handleChange('aiModel', e.target.value)}
              className="input-field"
              style={{ cursor: 'pointer' }}
            >
              <option value="simulated">Luna Agent Simulator (Offline)</option>
              <option value="gemini-flash">Gemini 1.5 Flash (Cloud API)</option>
              {ollamaConnected && ollamaModels.map((m) => (
                <option key={m} value={m}>Ollama: {m}</option>
              ))}
              {!ollamaConnected && (
                <option value="disabled" disabled>Ollama Daemon Offline</option>
              )}
            </select>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {ollamaConnected 
                ? '✅ Connected to Ollama local daemon.' 
                : '⚠️ Ollama is offline. Start the Ollama background daemon on port 11434 to utilize local LLMs.'}
            </span>
          </div>

          {/* Gemini Key */}
          {settings.aiModel === 'gemini-flash' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', gridColumn: 'span 2' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={14} /> Gemini Cloud API Key
              </label>
              <input
                type="password"
                placeholder="Enter Gemini AIZA API Key"
                value={settings.geminiKey || ''}
                onChange={(e) => handleChange('geminiKey', e.target.value)}
                className="input-field"
              />
            </div>
          )}

        </div>

        {/* Buttons footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--glass-border)', paddingTop: '20px', marginTop: '10px' }}>
          {saveSuccess && (
            <span style={{
              display: 'flex',
              alignItems: 'center',
              color: 'var(--success)',
              fontSize: '13px',
              fontWeight: 600,
              marginRight: 'auto'
            }}>
              ✅ Preferences saved successfully!
            </span>
          )}
          
          <button
            onClick={handleSave}
            className="btn-accent"
            style={{ padding: '10px 24px' }}
          >
            <Save size={16} /> Save Changes
          </button>
        </div>

      </div>
    </div>
  );
}
