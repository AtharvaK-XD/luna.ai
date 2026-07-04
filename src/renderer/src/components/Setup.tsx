import { useState, useEffect } from 'react';
import { User, Cpu, Palette, Settings, Sparkles, Check } from 'lucide-react';
import { updateSettings, logActivity } from '../utils/db';
import { checkOllamaConnection, listOllamaModels } from '../utils/ai';

interface SetupProps {
  onComplete: () => void;
}

export default function Setup({ onComplete }: SetupProps) {
  const [userName, setUserName] = useState('');
  const [assistantName, setAssistantName] = useState('Luna');
  const [theme, setTheme] = useState<'space' | 'cyberpunk' | 'forest' | 'sunset'>('space');
  const [aiModel, setAiModel] = useState('simulated');
  const [geminiKey, setGeminiKey] = useState('');
  const [ollamaConnected, setOllamaConnected] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [step, setStep] = useState(0);

  // Scan for local Ollama service on setup mounting
  useEffect(() => {
    const scanOllama = async () => {
      const connected = await checkOllamaConnection();
      setOllamaConnected(connected);
      if (connected) {
        const models = await listOllamaModels();
        setOllamaModels(models);
        if (models.length > 0) {
          setAiModel(models[0]); // Default to first available Ollama model
        }
      }
    };
    scanOllama();
  }, []);

  const save = async () => {
    if (!userName.trim()) return;

    await updateSettings({
      userName: userName.trim(),
      assistantName: assistantName.trim(),
      theme,
      aiModel,
      geminiKey,
      firstRun: false
    });

    await logActivity('Initial Configuration', 'success', `Assistant configured. User: ${userName}, AI: ${assistantName}, Model: ${aiModel}`);
    onComplete();
  };

  const themes = [
    { id: 'space', name: 'Space Indigo', color1: '#6366f1', color2: '#111322' },
    { id: 'cyberpunk', name: 'Cyberpunk Neon', color1: '#ff007f', color2: '#0d0016' },
    { id: 'forest', name: 'Forest Glow', color1: '#10b981', color2: '#08120d' },
    { id: 'sunset', name: 'Sunset Gold', color1: '#f59e0b', color2: '#181005' }
  ];

  return (
    <div className="flex-center" style={{
      height: '100vh',
      width: '100vw',
      background: 'linear-gradient(135deg, #090a10 0%, #121324 100%)',
      padding: '20px'
    }}>
      <div className="glass-container" style={{
        width: '100%',
        maxWidth: '500px',
        padding: '36px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        position: 'relative'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            background: 'var(--accent-glow)',
            color: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Settings size={22} />
          </div>
          <div>
            <h2 className="font-title" style={{ fontSize: '20px', color: '#fff' }}>Configure Assistant</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Step {step + 1} of 2</p>
          </div>
        </div>

        {/* Step 1: Profile & Theme */}
        {step === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <User size={14} /> Your Name
              </label>
              <input
                type="text"
                placeholder="What should Luna call you?"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={14} /> AI Assistant Name
              </label>
              <input
                type="text"
                placeholder="e.g. Luna, Jarvis, HAL"
                value={assistantName}
                onChange={(e) => setAssistantName(e.target.value)}
                className="input-field"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Palette size={14} /> Theme Palette
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                {themes.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setTheme(t.id as any);
                      document.documentElement.setAttribute('data-theme', t.id);
                    }}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      border: theme === t.id ? `2px solid ${t.color1}` : '1px solid var(--glass-border)',
                      background: `linear-gradient(135deg, rgba(255,255,255,0.02) 0%, ${t.color2} 100%)`,
                      color: '#fff',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 500 }}>{t.name}</span>
                    <span style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      background: t.color1,
                      boxShadow: `0 0 6px ${t.color1}`
                    }}></span>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => userName.trim() && setStep(1)}
              disabled={!userName.trim()}
              className="btn-accent"
              style={{ marginTop: '12px', justifyContent: 'center', opacity: userName.trim() ? 1 : 0.5 }}
            >
              Continue Configuration
            </button>
          </div>
        )}

        {/* Step 2: AI Model Selection */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Cpu size={14} /> AI Processing Core
              </label>

              {/* Models selection */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* 1. Offline Simulator */}
                <button
                  onClick={() => setAiModel('simulated')}
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    border: aiModel === 'simulated' ? '2px solid var(--accent)' : '1px solid var(--glass-border)',
                    background: 'rgba(255, 255, 255, 0.02)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <strong style={{ fontSize: '14px', color: 'var(--accent)' }}>Luna Agent Simulator (Built-in)</strong>
                    {aiModel === 'simulated' && <Check size={16} />}
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Fully offline. Supports memories, tasks, and IoT control. Ideal for quick testing.
                  </span>
                </button>

                {/* 2. Ollama Local models */}
                <button
                  onClick={() => ollamaConnected && ollamaModels.length > 0 && setAiModel(ollamaModels[0])}
                  disabled={!ollamaConnected || ollamaModels.length === 0}
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    border: (aiModel !== 'simulated' && aiModel !== 'gemini-flash') ? '2px solid var(--accent)' : '1px solid var(--glass-border)',
                    background: 'rgba(255, 255, 255, 0.02)',
                    textAlign: 'left',
                    cursor: (ollamaConnected && ollamaModels.length > 0) ? 'pointer' : 'not-allowed',
                    color: '#fff',
                    opacity: (ollamaConnected && ollamaModels.length > 0) ? 1 : 0.5,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <strong style={{ fontSize: '14px', color: ollamaConnected ? '#10b981' : '#9ca3af' }}>
                      Ollama Local LLM {ollamaConnected ? '(Running)' : '(Not Running)'}
                    </strong>
                    {(aiModel !== 'simulated' && aiModel !== 'gemini-flash') && <Check size={16} />}
                  </div>
                  {ollamaConnected ? (
                    <select
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        background: 'rgba(0,0,0,0.3)',
                        border: '1px solid var(--glass-border)',
                        color: '#fff',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        marginTop: '6px',
                        outline: 'none'
                      }}
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  ) : (
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Start Ollama on your computer to bind local models (e.g. Llama, Gemma, Phi).
                    </span>
                  )}
                </button>

                {/* 3. Gemini Cloud Fallback */}
                <button
                  onClick={() => setAiModel('gemini-flash')}
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    border: aiModel === 'gemini-flash' ? '2px solid var(--accent)' : '1px solid var(--glass-border)',
                    background: 'rgba(255, 255, 255, 0.02)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    color: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <strong style={{ fontSize: '14px', color: '#8b5cf6' }}>Gemini 1.5 Flash (Cloud API)</strong>
                    {aiModel === 'gemini-flash' && <Check size={16} />}
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    High performance cloud fallback. Requires API Key.
                  </span>
                </button>
              </div>
            </div>

            {aiModel === 'gemini-flash' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Gemini API Key</label>
                <input
                  type="password"
                  placeholder="Paste AIZA... Gemini API Key"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  className="input-field"
                />
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
              <button
                onClick={() => setStep(0)}
                className="btn-secondary"
                style={{ flex: 1, justifyContent: 'center' }}
              >
                Back
              </button>
              <button
                onClick={save}
                className="btn-accent"
                style={{ flex: 1, justifyContent: 'center' }}
              >
                Complete Setup
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
