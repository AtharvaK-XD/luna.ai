import { useState, useEffect } from 'react';
import { Home, Lightbulb, Thermostat, Volume2, Coffee, ShieldAlert, Check } from 'lucide-react';
import { getSmartDevices, updateSmartDevice, subscribe, logActivity } from '../utils/db';
import { SmartDevice } from '../types';

export default function SmartHome() {
  const [devices, setDevices] = useState<SmartDevice[]>([]);

  const loadDevices = () => {
    setDevices(getSmartDevices());
  };

  useEffect(() => {
    loadDevices();
    const unsubscribe = subscribe(loadDevices);
    return unsubscribe;
  }, []);

  const handleToggle = async (id: string, currentState: boolean) => {
    const nextState = !currentState;
    await updateSmartDevice(id, nextState);
    const dev = devices.find((d) => d.id === id);
    await logActivity(
      'Smart Device Control',
      'success',
      `Manually toggled "${dev?.name}" to ${nextState ? 'ON' : 'OFF'}`
    );
  };

  const handleSliderChange = async (id: string, value: number) => {
    await updateSmartDevice(id, true, value);
  };

  const handleSpeakerState = async (id: string, play: boolean) => {
    await updateSmartDevice(id, play, play ? 'Playing' : 'Paused');
  };

  const getDeviceIcon = (type: SmartDevice['type'], state: any) => {
    const color = state ? 'var(--accent)' : 'var(--text-muted)';
    const style = { color, filter: state ? 'drop-shadow(0 0 8px var(--accent-glow))' : 'none', transition: 'all 0.3s ease' };
    
    switch (type) {
      case 'light': return <Lightbulb size={24} style={style} />;
      case 'thermostat': return <Volume2 size={0} style={{ display: 'none' }} />; // standard Thermostat icon from Lucide:
      case 'speaker': return <Volume2 size={24} style={style} />;
      case 'coffee': return <Coffee size={24} style={style} />;
      default: return <Home size={24} style={style} />;
    }
  };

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
          <Home size={24} />
        </div>
        <div>
          <h2 className="font-title" style={{ fontSize: '22px', color: '#fff' }}>Simulated Smart Home</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Interactive IoT controller. Try commanding devices via the AI Companion chat!</p>
        </div>
      </div>

      {/* Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
        
        {devices.map((device) => {
          const isLight = device.type === 'light';
          const isThermostat = device.type === 'thermostat';
          const isSpeaker = device.type === 'speaker';
          const isCoffee = device.type === 'coffee';
          const isOn = !!device.state;

          return (
            <div
              key={device.id}
              className="glass-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                padding: '20px',
                background: isOn ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.01)',
                borderColor: isOn ? 'var(--accent-glow)' : 'var(--glass-border)',
                transition: 'all 0.3s ease'
              }}
            >
              {/* Header card info */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {isThermostat ? (
                    <span style={{ color: isOn ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {/* Thermostat custom icon */}
                      <span style={{ fontSize: '24px', fontWeight: 600 }}>°C</span>
                    </span>
                  ) : (
                    getDeviceIcon(device.type, device.state)
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#fff' }}>{device.name}</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      {device.type}
                    </span>
                  </div>
                </div>

                {/* Main Toggle Switch */}
                {!isSpeaker && (
                  <button
                    onClick={() => handleToggle(device.id, !!device.state)}
                    style={{
                      width: '40px',
                      height: '22px',
                      borderRadius: '11px',
                      background: isOn ? 'var(--accent)' : 'rgba(255,255,255,0.1)',
                      border: 'none',
                      position: 'relative',
                      cursor: 'pointer',
                      transition: 'background 0.3s ease'
                    }}
                  >
                    <div style={{
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      background: '#fff',
                      position: 'absolute',
                      top: '3px',
                      left: isOn ? '21px' : '3px',
                      transition: 'left 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                    }}></div>
                  </button>
                )}
              </div>

              {/* Body controls (e.g. range sliders, thermostats, volume values) */}
              <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '14px', marginTop: '4px' }}>
                
                {/* 1. Lights dimmer */}
                {isLight && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)' }}>
                      <span>Brightness</span>
                      <span>{device.value}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={Number(device.value || 50)}
                      onChange={(e) => handleSliderChange(device.id, Number(e.target.value))}
                      disabled={!isOn}
                      style={{
                        width: '100%',
                        cursor: isOn ? 'pointer' : 'not-allowed',
                        accentColor: 'var(--accent)',
                        opacity: isOn ? 1 : 0.4
                      }}
                    />
                  </div>
                )}

                {/* 2. Thermostat Temp increments */}
                {isThermostat && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Target Temp</span>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        onClick={() => updateSmartDevice(device.id, true, Number(device.value || 22) - 1)}
                        disabled={!isOn}
                        className="btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '14px', cursor: isOn ? 'pointer' : 'not-allowed' }}
                      >
                        -
                      </button>
                      <strong style={{ fontSize: '18px', color: '#fff', fontFamily: 'Outfit, sans-serif' }}>
                        {device.value}°C
                      </strong>
                      <button
                        onClick={() => updateSmartDevice(device.id, true, Number(device.value || 22) + 1)}
                        disabled={!isOn}
                        className="btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '14px', cursor: isOn ? 'pointer' : 'not-allowed' }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. Speaker controls */}
                {isSpeaker && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Status:</span>
                      <strong style={{ color: isOn ? 'var(--accent)' : 'var(--text-muted)' }}>
                        {String(device.value || 'Paused')}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => handleSpeakerState(device.id, true)}
                        className={isOn ? 'btn-accent' : 'btn-secondary'}
                        style={{ flex: 1, padding: '6px', fontSize: '11px', justifyContent: 'center' }}
                      >
                        Play
                      </button>
                      <button
                        onClick={() => handleSpeakerState(device.id, false)}
                        className={!isOn ? 'btn-accent' : 'btn-secondary'}
                        style={{ flex: 1, padding: '6px', fontSize: '11px', justifyContent: 'center', background: !isOn ? 'rgba(255,255,255,0.1)' : 'transparent' }}
                      >
                        Pause
                      </button>
                    </div>
                  </div>
                )}

                {/* 4. Coffee Brewer animation indicator */}
                {isCoffee && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Activity:</span>
                    <span style={{
                      color: isOn ? '#f59e0b' : 'var(--text-muted)',
                      fontWeight: 600,
                      animation: isOn ? 'float 2s infinite' : 'none'
                    }}>
                      {isOn ? '☕ Brewing Espresso...' : 'Idle'}
                    </span>
                  </div>
                )}

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
