import { useState, useEffect } from 'react';
import { Brain, Trash2, Plus, Filter, Tag, Calendar, UserCheck } from 'lucide-react';
import { getMemories, addMemory, deleteMemory, subscribe } from '../utils/db';
import { MemoryItem } from '../types';

export default function Memory() {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [newMemory, setNewMemory] = useState('');
  const [category, setCategory] = useState<MemoryItem['category']>('preference');
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    setMemories(getMemories());
    
    // Subscribe to DB changes (memories can be extracted during chat too!)
    const unsubscribe = subscribe(() => {
      setMemories(getMemories());
    });
    return unsubscribe;
  }, []);

  const handleAdd = async () => {
    if (!newMemory.trim()) return;
    await addMemory(newMemory.trim(), category);
    setNewMemory('');
  };

  const handleDelete = async (id: string) => {
    await deleteMemory(id);
  };

  const filteredMemories = memories.filter((m) => {
    if (filter === 'all') return true;
    return m.category === filter;
  });

  const categories: { id: MemoryItem['category']; label: string }[] = [
    { id: 'preference', label: 'Preferences' },
    { id: 'bio', label: 'Biography' },
    { id: 'app', label: 'Application Context' },
    { id: 'info', label: 'Important Facts' }
  ];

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
          <Brain size={24} />
        </div>
        <div>
          <h2 className="font-title" style={{ fontSize: '22px', color: '#fff' }}>Memory Bank</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Facts and workspace context Luna has remembered about you.</p>
        </div>
      </div>

      {/* Grid container */}
      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '24px', alignItems: 'start' }}>
        
        {/* Left column: Add memory */}
        <div className="glass-container" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ fontSize: '15px', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={16} style={{ color: 'var(--accent)' }} /> Add Memory Fact
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Memory Content</label>
            <textarea
              placeholder="e.g. User works from home on Fridays"
              value={newMemory}
              onChange={(e) => setNewMemory(e.target.value)}
              className="input-field"
              style={{ minHeight: '100px', resize: 'none', fontSize: '13px' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as any)}
              className="input-field"
              style={{ fontSize: '13px', cursor: 'pointer', padding: '10px' }}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleAdd}
            disabled={!newMemory.trim()}
            className="btn-accent"
            style={{ width: '100%', justifyContent: 'center', marginTop: '8px', opacity: newMemory.trim() ? 1 : 0.5 }}
          >
            Store Memory
          </button>
        </div>

        {/* Right column: List Memories */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Filters row */}
          <div className="glass-container" style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Filter size={14} /> Filter:
            </span>
            <button
              onClick={() => setFilter('all')}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: 'none',
                background: filter === 'all' ? 'var(--accent)' : 'rgba(255,255,255,0.04)',
                color: '#fff',
                fontSize: '12px',
                cursor: 'pointer',
                fontWeight: 500,
                transition: 'all 0.2s ease'
              }}
            >
              All Memories ({memories.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setFilter(c.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  background: filter === c.id ? 'var(--accent)' : 'rgba(255,255,255,0.04)',
                  color: '#fff',
                  fontSize: '12px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  transition: 'all 0.2s ease'
                }}
              >
                {c.label} ({memories.filter((m) => m.category === c.id).length})
              </button>
            ))}
          </div>

          {/* Memories Card list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {filteredMemories.length === 0 ? (
              <div className="glass-card flex-center" style={{ height: '200px', flexDirection: 'column', color: 'var(--text-muted)', gap: '12px' }}>
                <UserCheck size={32} style={{ color: 'rgba(255,255,255,0.1)' }} />
                <span>No memories found in this category.</span>
              </div>
            ) : (
              filteredMemories.map((m) => (
                <div
                  key={m.id}
                  className="glass-card"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    padding: '16px 20px'
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <span style={{ fontSize: '14px', color: '#fff', lineHeight: '1.4' }}>{m.content}</span>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <span style={{
                        fontSize: '10px',
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid var(--glass-border)',
                        color: 'var(--accent)',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontWeight: 600
                      }}>
                        <Tag size={10} />
                        {categories.find((c) => c.id === m.category)?.label || m.category}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={10} />
                        {new Date(m.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(m.id)}
                    style={{
                      background: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid rgba(239, 68, 68, 0.15)',
                      color: 'var(--danger)',
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
