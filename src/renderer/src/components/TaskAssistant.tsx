import { useState, useEffect } from 'react';
import { 
  CheckSquare, 
  FileText, 
  Bell, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Circle, 
  Calendar,
  Save
} from 'lucide-react';
import { 
  getNotes, 
  addNote, 
  updateNote, 
  deleteNote, 
  getReminders, 
  addReminder, 
  toggleReminder, 
  deleteReminder, 
  getTodos, 
  addTodo, 
  toggleTodo, 
  deleteTodo,
  subscribe
} from '../utils/db';
import { Note, Reminder, TodoItem } from '../types';

export default function TaskAssistant() {
  const [activeTab, setActiveTab] = useState<'notes' | 'reminders' | 'todos'>('notes');
  const [notes, setNotes] = useState<Note[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);

  // Inputs
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);

  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderTime, setReminderTime] = useState('');

  const [todoText, setTodoText] = useState('');

  // Sync state with Database
  const syncState = () => {
    const activeNotes = getNotes();
    setNotes(activeNotes);
    setReminders(getReminders());
    setTodos(getTodos());

    if (activeNotes.length > 0 && !activeNoteId) {
      setActiveNoteId(activeNotes[0].id);
      setNoteTitle(activeNotes[0].title);
      setNoteContent(activeNotes[0].content);
    }
  };

  useEffect(() => {
    syncState();
    const unsubscribe = subscribe(syncState);
    return unsubscribe;
  }, []);

  // Handle Note operations
  const handleSaveNote = async () => {
    if (activeNoteId) {
      await updateNote(activeNoteId, noteContent);
    } else {
      if (!noteTitle.trim()) return;
      const newNote = await addNote(noteTitle.trim(), noteContent);
      setActiveNoteId(newNote.id);
    }
  };

  const handleCreateNewNoteBtn = () => {
    setActiveNoteId(null);
    setNoteTitle('');
    setNoteContent('');
  };

  const handleDeleteNote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteNote(id);
    if (activeNoteId === id) {
      const remaining = getNotes();
      if (remaining.length > 0) {
        setActiveNoteId(remaining[0].id);
        setNoteTitle(remaining[0].title);
        setNoteContent(remaining[0].content);
      } else {
        handleCreateNewNoteBtn();
      }
    }
  };

  const selectNote = (note: Note) => {
    setActiveNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
  };

  // Handle Reminder operations
  const handleAddReminder = async () => {
    if (!reminderTitle.trim() || !reminderTime) return;
    await addReminder(reminderTitle.trim(), new Date(reminderTime).toISOString());
    setReminderTitle('');
    setReminderTime('');
  };

  const handleToggleReminder = async (id: string) => {
    await toggleReminder(id);
  };

  const handleDeleteReminder = async (id: string) => {
    await deleteReminder(id);
  };

  // Handle Todo operations
  const handleAddTodo = async () => {
    if (!todoText.trim()) return;
    await addTodo(todoText.trim());
    setTodoText('');
  };

  const handleToggleTodo = async (id: string) => {
    await toggleTodo(id);
  };

  const handleDeleteTodo = async (id: string) => {
    await deleteTodo(id);
  };

  return (
    <div style={{ padding: '30px', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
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
          <CheckSquare size={24} />
        </div>
        <div>
          <h2 className="font-title" style={{ fontSize: '22px', color: '#fff' }}>Task Center</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Manage notes, reminders, and checklist items.</p>
        </div>
      </div>

      {/* Navigation tabs */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid var(--glass-border)',
        gap: '24px',
        paddingBottom: '2px'
      }}>
        {[
          { id: 'notes', label: 'Workspace Notes', count: notes.length, icon: FileText },
          { id: 'reminders', label: 'Reminders', count: reminders.filter(r => !r.completed).length, icon: Bell },
          { id: 'todos', label: 'To-Do Checklist', count: todos.filter(t => !t.completed).length, icon: CheckSquare }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              style={{
                background: 'transparent',
                border: 'none',
                color: isActive ? '#fff' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 4px',
                fontSize: '14px',
                fontWeight: isActive ? 600 : 500,
                borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                transition: 'all 0.2s ease',
                fontFamily: 'inherit'
              }}
            >
              <Icon size={16} />
              {tab.label}
              <span style={{
                fontSize: '10px',
                background: isActive ? 'var(--accent-glow)' : 'rgba(255,255,255,0.05)',
                color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                padding: '2px 6px',
                borderRadius: '10px',
                fontWeight: 600
              }}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Tab content container */}
      <div style={{ flex: 1, overflow: 'hidden', minHeight: 0 }}>
        
        {/* TAB 1: NOTES */}
        {activeTab === 'notes' && (
          <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '24px', height: '100%' }}>
            
            {/* Notes List Column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderRight: '1px solid var(--glass-border)', paddingRight: '20px', overflowY: 'auto' }}>
              <button
                onClick={handleCreateNewNoteBtn}
                className="btn-accent"
                style={{ width: '100%', justifyContent: 'center', fontSize: '13px', padding: '8px' }}
              >
                <Plus size={14} /> New Note
              </button>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                {notes.map((n) => {
                  const isSelected = n.id === activeNoteId;
                  return (
                    <div
                      key={n.id}
                      onClick={() => selectNote(n)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        background: isSelected ? 'rgba(255,255,255,0.04)' : 'transparent',
                        border: isSelected ? '1px solid var(--glass-border)' : '1px solid transparent',
                        transition: 'all 0.2s ease',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '80%' }}>
                          {n.title || 'Untitled'}
                        </span>
                        <button
                          onClick={(e) => handleDeleteNote(n.id, e)}
                          style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.2)', cursor: 'pointer' }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {n.content || 'Empty note'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Note Editor Column */}
            <div className="glass-container" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Note Title"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  disabled={activeNoteId !== null}
                  className="input-field"
                  style={{
                    fontSize: '18px',
                    fontWeight: 600,
                    background: 'transparent',
                    border: 'none',
                    borderBottom: activeNoteId ? 'none' : '1px solid var(--glass-border)',
                    borderRadius: 0,
                    padding: '4px 0'
                  }}
                />
                
                <button
                  onClick={handleSaveNote}
                  className="btn-accent"
                  style={{ padding: '8px 14px', fontSize: '12px' }}
                >
                  <Save size={14} /> Save Note
                </button>
              </div>

              <textarea
                placeholder="Start writing..."
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                className="input-field"
                style={{
                  flex: 1,
                  background: 'rgba(0,0,0,0.1)',
                  padding: '16px',
                  resize: 'none',
                  fontSize: '14px',
                  lineHeight: '1.6'
                }}
              />
            </div>
          </div>
        )}

        {/* TAB 2: REMINDERS */}
        {activeTab === 'reminders' && (
          <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '24px', height: '100%', overflowY: 'auto' }}>
            
            {/* Form */}
            <div className="glass-container" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', alignSelf: 'start' }}>
              <h3 style={{ fontSize: '15px', color: '#fff' }}>Schedule Reminder</h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Reminder Title</label>
                <input
                  type="text"
                  placeholder="e.g. Stand up & stretch"
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  className="input-field"
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Target Time</label>
                <input
                  type="datetime-local"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="input-field"
                  style={{ colorScheme: 'dark', cursor: 'pointer' }}
                />
              </div>

              <button
                onClick={handleAddReminder}
                disabled={!reminderTitle.trim() || !reminderTime}
                className="btn-accent"
                style={{ width: '100%', justifyContent: 'center', marginTop: '8px', opacity: (reminderTitle.trim() && reminderTime) ? 1 : 0.5 }}
              >
                Add Schedule
              </button>
            </div>

            {/* List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
              {reminders.length === 0 ? (
                <div className="glass-card flex-center" style={{ height: '200px', flexDirection: 'column', color: 'var(--text-muted)', gap: '12px' }}>
                  <Bell size={32} style={{ color: 'rgba(255,255,255,0.1)' }} />
                  <span>No scheduled reminders active.</span>
                </div>
              ) : (
                reminders.map((r) => (
                  <div
                    key={r.id}
                    className="glass-card"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      opacity: r.completed ? 0.6 : 1,
                      padding: '16px 20px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <button
                        onClick={() => handleToggleReminder(r.id)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: r.completed ? 'var(--success)' : 'var(--text-muted)', display: 'flex' }}
                      >
                        {r.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                      </button>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{
                          fontSize: '14px',
                          color: '#fff',
                          fontWeight: 500,
                          textDecoration: r.completed ? 'line-through' : 'none'
                        }}>
                          {r.title}
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={10} />
                          {new Date(r.time).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteReminder(r.id)}
                      style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.2)', cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: TODOS */}
        {activeTab === 'todos' && (
          <div style={{ maxWidth: '640px', margin: '0 auto', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Input Form */}
            <div style={{ display: 'flex', gap: '12px' }}>
              <input
                type="text"
                placeholder="Add item to workspace checklist..."
                value={todoText}
                onChange={(e) => setTodoText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
                className="input-field"
              />
              <button
                onClick={handleAddTodo}
                className="btn-accent"
                style={{ padding: '0 16px', gap: '4px' }}
              >
                Add <Plus size={16} />
              </button>
            </div>

            {/* Checklist items */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {todos.length === 0 ? (
                <div className="glass-card flex-center" style={{ height: '200px', flexDirection: 'column', color: 'var(--text-muted)', gap: '12px' }}>
                  <CheckSquare size={32} style={{ color: 'rgba(255,255,255,0.1)' }} />
                  <span>No to-do checklist items.</span>
                </div>
              ) : (
                todos.map((t) => (
                  <div
                    key={t.id}
                    className="glass-card"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      opacity: t.completed ? 0.6 : 1
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        onClick={() => handleToggleTodo(t.id)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: t.completed ? 'var(--success)' : 'var(--text-muted)', display: 'flex' }}
                      >
                        {t.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                      </button>
                      <span style={{
                        fontSize: '13px',
                        color: '#fff',
                        textDecoration: t.completed ? 'line-through' : 'none'
                      }}>
                        {t.text}
                      </span>
                    </div>

                    <button
                      onClick={() => handleDeleteTodo(t.id)}
                      style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.2)', cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
