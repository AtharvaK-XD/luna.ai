import { useState, useEffect } from 'react';
import { Home, Lightbulb, Volume2, Coffee, Sparkles, Thermometer, ShieldCheck } from 'lucide-react';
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
      'IoT Command',
      'success',
      `Simulated Smart Device "${dev?.name}" toggled to ${nextState ? 'ON' : 'OFF'}`
    );
  };

  const handleSliderChange = async (id: string, value: number) => {
    await updateSmartDevice(id, true, value);
  };

  const handleSpeakerState = async (id: string, play: boolean) => {
    await updateSmartDevice(id, play, play ? 'Playing' : 'Paused');
  };

  const getDeviceIcon = (type: SmartDevice['type'], state: any) => {
    const color = state ? 'var(--accent)' : 'rgba(255,255,255,0.2)';
    const style = { 
      color, 
      filter: state ? 'drop-shadow(0 0 10px var(--accent-glow))' : 'none', 
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)' 
    };
    
    switch (type) {
      case 'light': return <Lightbulb size={22} style={style} />;
      case 'speaker': return <Volume2 size={22} style={style} />;
      case 'coffee': return <Coffee size={22} style={style} />;
      default: return <Home size={22} style={style} />;
    }
  };

  const activeDevicesCount = devices.filter((d) => !!d.state).length;
  const currentTemp = devices.find((d) => d.type === 'thermostat')?.value || 22;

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
          <h2 className="font-title" style={{ fontSize: '22px', color: '#fff' }}>Simulated IoT Network</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Interact with local smart devices. Try saying "turn on the bedroom light".</p>
        </div>
      </div>

      {/* Overview Statistics Banner */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(3, 1fr)', 
        gap: '16px',
        width: '100%'
      }}>
        <div className="glass-card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', background: 'rgba(255,255,255,0.01)' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(16,185,129,0.1)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifySelf: 'center', justifyContent: 'center' }}>
            <ShieldCheck size={20} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Active Nodes</span>
            <strong style={{ fontSize: '20px', color: '#fff', fontFamily: 'Outfit' }}>{activeDevicesCount} / {devices.length} Devices</strong>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', background: 'rgba(255,255,255,0.01)' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(99,102,241,0.1)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifySelf: 'center', justifyContent: 'center' }}>
            <Thermometer size={20} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Climate Zone</span>
            <strong style={{ fontSize: '20px', color: '#fff', fontFamily: 'Outfit' }}>{currentTemp}°C Setpoint</strong>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '16px', background: 'rgba(255,255,255,0.01)' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(245,158,11,0.1)', color: 'var(--warning)', display: 'flex', alignItems: 'center', justifySelf: 'center', justifyContent: 'center' }}>
            <Sparkles size={20} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>IoT Bridge</span>
            <strong style={{ fontSize: '20px', color: '#fff', fontFamily: 'Outfit' }}>Local MQTT Simulator</strong>
          </div>
        </div>
      </div>

      {/* Devices Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        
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
                padding: '24px',
                background: isOn ? 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(99,102,241,0.03) 100%)' : 'rgba(255,255,255,0.01)',
                borderColor: isOn ? 'rgba(99,102,241,0.22)' : 'var(--glass-border)',
                transition: 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)',
                boxShadow: isOn ? '0 10px 30px rgba(99,102,241,0.06)' : 'none'
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: isOn ? 'var(--accent-glow)' : 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.3s'
                  }}>
                    {isThermostat ? (
                      <span style={{ fontSize: '14px', fontWeight: 700, color: isOn ? 'var(--accent)' : 'var(--text-muted)' }}>°C</span>
                    ) : (
                      getDeviceIcon(device.type, device.state)
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#fff' }}>{device.name}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      {device.type}
                    </span>
                  </div>
                </div>

                {/* Switch button */}
                {!isSpeaker && (
                  <button
                    onClick={() => handleToggle(device.id, !!device.state)}
                    style={{
                      width: '42px',
                      height: '24px',
                      borderRadius: '12px',
                      background: isOn ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
                      border: 'none',
                      position: 'relative',
                      cursor: 'pointer',
                      transition: 'background 0.3s ease',
                      outline: 'none'
                    }}
                  >
                    <div style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      background: '#fff',
                      position: 'absolute',
                      top: '3px',
                      left: isOn ? '21px' : '3px',
                      transition: 'left 0.25s cubic-bezier(0.25, 0.8, 0.25, 1)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.4)'
                    }}></div>
                  </button>
                )}
              </div>

              {/* Controls */}
              <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '16px' }}>
                
                {isLight && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>
                      <span>Dimmer Settings</span>
                      <span style={{ color: isOn ? 'var(--accent)' : 'inherit', fontWeight: 600 }}>{device.value}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={Number(device.value || 50)}
                      onChange={(e) => handleSliderChange(device.id, Number(e.target.value))}
                      disabled={!isOn}
                      style={{
                        opacity: isOn ? 1 : 0.3,
                        cursor: isOn ? 'pointer' : 'not-allowed'
                      }}
                    />
                  </div>
                )}

                {isThermostat && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500 }}>Target Setpoint</span>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        onClick={() => updateSmartDevice(device.id, true, Number(device.value || 22) - 1)}
                        disabled={!isOn}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '13px', borderRadius: '6px', height: '28px', minWidth: '32px', justifyContent: 'center' }}
                      >
                        -
                      </button>
                      <strong style={{ fontSize: '18px', color: '#fff', fontFamily: 'Outfit', minWidth: '40px', textAlign: 'center' }}>
                        {device.value}°C
                      </strong>
                      <button
                        onClick={() => updateSmartDevice(device.id, true, Number(device.value || 22) + 1)}
                        disabled={!isOn}
                        className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '13px', borderRadius: '6px', height: '28px', minWidth: '32px', justifyContent: 'center' }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}

                {isSpeaker && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Playback State</span>
                      <span style={{ 
                        color: isOn ? 'var(--accent)' : 'var(--text-muted)', 
                        fontWeight: 600,
                        fontSize: '11px',
                        background: isOn ? 'var(--accent-glow)' : 'rgba(255,255,255,0.03)',
                        padding: '2px 8px',
                        borderRadius: '4px'
                      }}>
                        {String(device.value || 'Paused')}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => handleSpeakerState(device.id, true)}
                        className={isOn ? 'btn-accent' : 'btn-secondary'}
                        style={{ flex: 1, padding: '8px', fontSize: '12px', justifyContent: 'center', height: '32px' }}
                      >
                        Play
                      </button>
                      <button
                        onClick={() => handleSpeakerState(device.id, false)}
                        className={!isOn ? 'btn-accent' : 'btn-secondary'}
                        style={{ flex: 1, padding: '8px', fontSize: '12px', justifyContent: 'center', height: '32px', background: !isOn ? 'rgba(255,255,255,0.1)' : 'transparent' }}
                      >
                        Pause
                      </button>
                    </div>
                  </div>
                )}

                {isCoffee && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Heating Status</span>
                    <span style={{
                      color: isOn ? '#f59e0b' : 'var(--text-muted)',
                      fontWeight: 600,
                      animation: isOn ? 'float 1.5s infinite' : 'none'
                    }}>
                      {isOn ? '☕ Brewing Espresso...' : 'Off'}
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
