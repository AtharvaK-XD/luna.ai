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

  const handleAddReminder = async () => {
    if (!reminderTitle.trim() || !reminderTime) return;
    await addReminder(reminderTitle.trim(), reminderTime);
    setReminderTitle('');
    setReminderTime('');
  };

  const handleToggleReminder = async (id: string) => {
    await toggleReminder(id);
  };

  const handleDeleteReminder = async (id: string) => {
    await deleteReminder(id);
  };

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
    <div style={{ padding: '30px', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '24px', background: 'var(--bg-main)' }}>
      
      {/* Title Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{
          width: '32px',
          height: '32px',
          borderRadius: '4px',
          background: 'var(--btn-hover)',
          border: '1px solid var(--border-color)',
          color: 'var(--accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <CheckSquare size={16} />
        </div>
        <div>
          <h2 className="font-title" style={{ fontSize: '18px', color: '#fff', fontWeight: 600 }}>Task Center</h2>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Workspace notes, reminders, and checklist items.</p>
        </div>
      </div>

      {/* Navigation tabs */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid var(--border-color)',
        gap: '20px',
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
                gap: '6px',
                padding: '10px 2px',
                fontSize: '13px',
                fontWeight: isActive ? 600 : 500,
                borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                transition: 'all 0.15s ease',
                fontFamily: 'inherit'
              }}
            >
              <Icon size={14} />
              {tab.label}
              <span style={{
                fontSize: '9px',
                background: isActive ? 'var(--accent)' : 'var(--border-color)',
                color: isActive ? 'var(--accent-text)' : 'var(--text-muted)',
                padding: '1px 5px',
                borderRadius: '3px',
                fontWeight: 600,
                marginLeft: '4px'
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
          <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: '24px', height: '100%' }}>
            
            {/* Notes List Column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderRight: '1px solid var(--border-color)', paddingRight: '20px', overflowY: 'auto' }}>
              <button
                onClick={handleCreateNewNoteBtn}
                className="btn-secondary"
                style={{ width: '100%', justifyContent: 'center', fontSize: '12px', padding: '8px' }}
              >
                <Plus size={12} /> New Note
              </button>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px' }}>
                {notes.map((n) => {
                  const isSelected = n.id === activeNoteId;
                  return (
                    <div
                      key={n.id}
                      onClick={() => selectNote(n)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        background: isSelected ? 'var(--btn-hover)' : 'transparent',
                        border: isSelected ? '1px solid var(--border-color)' : '1px solid transparent',
                        transition: 'all 0.15s ease',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '13px', fontWeight: 500, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '80%' }}>
                          {n.title || 'Untitled'}
                        </span>
                        <button
                          onClick={(e) => handleDeleteNote(n.id, e)}
                          style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.15)', cursor: 'pointer' }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                          onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.15)')}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {n.content || 'Empty note content...'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Note Editor Area */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                {activeNoteId ? (
                  <h3 style={{ fontSize: '15px', color: '#fff', fontWeight: 600 }}>{noteTitle || 'Untitled Note'}</h3>
                ) : (
                  <input
                    type="text"
                    placeholder="New Note Title..."
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="input-field"
                    style={{ maxWidth: '300px', padding: '8px 12px' }}
                  />
                )}

                <button
                  onClick={handleSaveNote}
                  className="btn-accent"
                  style={{ gap: '6px', padding: '8px 14px' }}
                >
                  <Save size={14} /> Save Note
                </button>
              </div>

              <textarea
                placeholder="Start drafting note contents..."
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                className="input-field"
                style={{
                  flex: 1,
                  background: 'var(--input-bg)',
                  padding: '14px',
                  resize: 'none',
                  fontSize: '13px',
                  lineHeight: '1.6',
                  borderRadius: '4px'
                }}
              />
            </div>
          </div>
        )}

        {/* TAB 2: REMINDERS */}
        {activeTab === 'reminders' && (
          <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '24px', height: '100%', overflowY: 'auto' }}>
            
            {/* Form */}
            <div style={{ 
              padding: '20px', 
              display: 'flex', 
              flexDirection: 'column', 
              gap: '14px', 
              alignSelf: 'start',
              border: '1px solid var(--border-color)',
              background: 'var(--input-bg)',
              borderRadius: '4px'
            }}>
              <h3 style={{ fontSize: '14px', color: '#fff', fontWeight: 600 }}>Schedule Reminder</h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Reminder Title</label>
                <input
                  type="text"
                  placeholder="e.g. Code Review"
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  className="input-field"
                  style={{ padding: '8px 12px' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Target Time</label>
                <input
                  type="datetime-local"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="input-field"
                  style={{ colorScheme: 'dark', cursor: 'pointer', padding: '8px 12px' }}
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto' }}>
              {reminders.length === 0 ? (
                <div style={{ height: '140px', border: '1px dashed var(--border-color)', borderRadius: '4px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: '8px' }}>
                  <Bell size={24} style={{ color: 'var(--border-color)' }} />
                  <span style={{ fontSize: '12px' }}>No scheduled reminders active.</span>
                </div>
              ) : (
                reminders.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      opacity: r.completed ? 0.6 : 1,
                      padding: '12px 16px',
                      border: '1px solid var(--border-color)',
                      borderRadius: '4px',
                      background: 'var(--bg-sidebar)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        onClick={() => handleToggleReminder(r.id)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: r.completed ? 'var(--success)' : 'var(--text-muted)', display: 'flex' }}
                      >
                        {r.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                      </button>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{
                          fontSize: '13px',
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
                      style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.15)', cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.15)')}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: TODOS */}
        {activeTab === 'todos' && (
          <div style={{ maxWidth: '600px', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Input Form */}
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                placeholder="Add item to checklist..."
                value={todoText}
                onChange={(e) => setTodoText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
                className="input-field"
                style={{ padding: '8px 12px' }}
              />
              <button
                onClick={handleAddTodo}
                className="btn-secondary"
                style={{ padding: '0 14px', gap: '4px' }}
              >
                Add <Plus size={14} />
              </button>
            </div>

            {/* Checklist items */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {todos.length === 0 ? (
                <div style={{ height: '140px', border: '1px dashed var(--border-color)', borderRadius: '4px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: '8px' }}>
                  <CheckSquare size={24} style={{ color: 'var(--border-color)' }} />
                  <span style={{ fontSize: '12px' }}>No to-do checklist items.</span>
                </div>
              ) : (
                todos.map((t) => (
                  <div
                    key={t.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      border: '1px solid var(--border-color)',
                      borderRadius: '4px',
                      background: 'var(--bg-sidebar)',
                      opacity: t.completed ? 0.6 : 1
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button
                        onClick={() => handleToggleTodo(t.id)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: t.completed ? 'var(--success)' : 'var(--text-muted)', display: 'flex' }}
                      >
                        {t.completed ? <CheckCircle2 size={16} /> : <Circle size={16} />}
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
                      style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.15)', cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.15)')}
                    >
                      <Trash2 size={13} />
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
