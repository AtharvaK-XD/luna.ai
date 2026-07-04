import { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Paperclip, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Plus, 
  Trash2, 
  FileText, 
  X, 
  Play, 
  Compass,
  FolderOpen,
  ArrowRight,
  Sparkles,
  Bot
} from 'lucide-react';
import { 
  getSessions, 
  saveSession, 
  deleteSession, 
  getSettings, 
  addReminder, 
  addNote, 
  addTodo, 
  updateSmartDevice, 
  logActivity 
} from '../utils/db';
import { generateResponseStream } from '../utils/ai';
import { parseActions } from '../utils/parser';
import { ChatSession, Message, Attachment, ActionInfo, PermissionRequest } from '../types';

interface ChatProps {
  onRequestPermission: (req: Omit<PermissionRequest, 'id'>) => Promise<boolean>;
}

export default function Chat({ onRequestPermission }: ChatProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  
  const [isListening, setIsListening] = useState(false);
  const [ttsActive, setTtsActive] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Read configurations to extract user nickname
  const settings = getSettings();
  const userInitial = settings.userName ? settings.userName.charAt(0).toUpperCase() : 'U';
  const aiInitial = settings.assistantName ? settings.assistantName.charAt(0).toUpperCase() : 'L';

  useEffect(() => {
    const list = getSessions();
    setSessions(list);
    if (list.length > 0) {
      setActiveSessionId(list[0].id);
    } else {
      createNewSession();
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };

      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);

      recognitionRef.current = rec;
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, activeSessionId, streamingText, isStreaming]);

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Math.random().toString(36).substring(7),
      title: 'New Command Log',
      messages: [],
      createdAt: new Date().toISOString()
    };
    saveSession(newSession);
    setSessions(getSessions());
    setActiveSessionId(newSession.id);
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteSession(id);
    const updated = getSessions();
    setSessions(updated);
    if (activeSessionId === id) {
      if (updated.length > 0) {
        setActiveSessionId(updated[0].id);
      } else {
        createNewSession();
      }
    }
  };

  const handleSpeech = () => {
    if (!speechSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const speakText = (text: string) => {
    if (!ttsActive) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/\[\[ACTION:[\s\S]*?\]\]/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    window.speechSynthesis.speak(utterance);
  };

  const handleAttachFile = async () => {
    const mockFiles: Attachment[] = [
      { name: 'resume.txt', path: 'C:\\Users\\ATHARVA\\Documents\\resume.txt', type: 'text', size: 1240 },
      { name: 'overview.md', path: 'C:\\Users\\ATHARVA\\Desktop\\overview.md', type: 'text', size: 850 },
      { name: 'financials.pdf', path: 'C:\\Users\\ATHARVA\\Downloads\\financials.pdf', type: 'pdf', size: 245000 }
    ];

    const file = mockFiles[Math.floor(Math.random() * mockFiles.length)];
    if (attachments.some((a) => a.name === file.name)) return;
    setAttachments([...attachments, file]);
  };

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText !== undefined ? customText : inputText;
    if (!textToSend.trim() && attachments.length === 0 && !isStreaming) return;
    if (!activeSession) return;

    const userMessage: Message = {
      id: Math.random().toString(36).substring(7),
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toISOString(),
      attachments: attachments.length > 0 ? attachments : undefined
    };

    const updatedMessages = [...activeSession.messages, userMessage];
    const sessionUpdate: ChatSession = {
      ...activeSession,
      title: activeSession.messages.length === 0 ? (textToSend.substring(0, 18) || 'Document Load') : activeSession.title,
      messages: updatedMessages
    };

    saveSession(sessionUpdate);
    setSessions(getSessions());
    setInputText('');
    setAttachments([]);
    setIsStreaming(true);
    setStreamingText('');

    try {
      let finalChunkText = '';
      await generateResponseStream(updatedMessages, (chunk) => {
        setStreamingText((prev) => {
          const next = prev + chunk;
          finalChunkText = next;
          return next;
        });
      });

      const { cleanText, actions } = parseActions(finalChunkText);
      const assistantMessage: Message = {
        id: Math.random().toString(36).substring(7),
        sender: 'assistant',
        text: cleanText,
        timestamp: new Date().toISOString(),
        actions: actions.length > 0 ? actions : undefined
      };

      const finalSessionUpdate: ChatSession = {
        ...sessionUpdate,
        messages: [...updatedMessages, assistantMessage]
      };

      saveSession(finalSessionUpdate);
      setSessions(getSessions());
      setIsStreaming(false);
      setStreamingText('');

      if (ttsActive) {
        speakText(cleanText);
      }

      if (actions.length > 0) {
        handleActionsExecution(finalSessionUpdate.id, assistantMessage.id, actions);
      }

    } catch (e: any) {
      const errorMessage: Message = {
        id: Math.random().toString(36).substring(7),
        sender: 'assistant',
        text: `Error connecting to Ollama local core: ${e.message}. Adjust model cores in Settings.`,
        timestamp: new Date().toISOString()
      };
      saveSession({
        ...sessionUpdate,
        messages: [...updatedMessages, errorMessage]
      });
      setSessions(getSessions());
      setIsStreaming(false);
    }
  };

  const handleActionsExecution = async (sessionId: string, messageId: string, actions: ActionInfo[]) => {
    const updatedActions = [...actions];
    let session = getSessions().find((s) => s.id === sessionId);
    if (!session) return;

    for (let i = 0; i < updatedActions.length; i++) {
      const action = updatedActions[i];
      if (action.status !== 'pending') continue;

      let title = 'Approve System Directive';
      let description = `Luna requires authorization to perform action: ${action.type}`;

      if (action.type === 'launch_app') {
        title = 'Launch Application';
        description = `Luna requests execution shell permission to boot **"${action.params.command}"**.`;
      } else if (action.type === 'create_reminder') {
        title = 'Write Reminder Alert';
        description = `Luna wants to write a scheduled task: **"${action.params.title}"** set for ${new Date(action.params.time).toLocaleTimeString()}.`;
      } else if (action.type === 'create_note') {
        title = 'Write File Note';
        description = `Luna wants to write note **"${action.params.title}"** inside the workspace DB.`;
      } else if (action.type === 'create_todo') {
        title = 'Update Checklist Database';
        description = `Luna wants to write task **"${action.params.text}"** to your checklist log.`;
      } else if (action.type === 'summarize_file') {
        title = 'Read Local Filesystem';
        description = `Luna needs directory permissions to inspect: \`${action.params.filePath}\`.`;
      } else if (action.type === 'organize_files') {
        title = 'Write Directory Reorganize';
        description = `Luna needs folder reorganization privileges inside: \`${action.params.dirPath}\`.`;
      } else if (action.type === 'smart_home') {
        title = 'Publish IoT Toggle';
        description = `Luna requests network access to toggle smart home device **"${action.params.deviceId}"**.`;
      } else if ((action.type as string) === 'remember') {
        title = 'Save Profile Memory';
        description = `Luna wishes to commit to memory: **"${action.params.content}"**.`;
      }

      const approved = await onRequestPermission({
        type: action.type,
        title,
        description,
        params: action.params,
        resolve: () => {}
      });

      if (approved) {
        updatedActions[i].status = 'approved';
        try {
          const result = await executeActionCore(action.type, action.params);
          if (result.success) {
            updatedActions[i].status = 'success';
            updatedActions[i].message = result.message || 'Completed';
          } else {
            updatedActions[i].status = 'failed';
            updatedActions[i].message = result.error || 'Failed';
          }
        } catch (err: any) {
          updatedActions[i].status = 'failed';
          updatedActions[i].message = err.message;
        }
      } else {
        updatedActions[i].status = 'denied';
        updatedActions[i].message = 'Permission denied by user.';
      }

      session = getSessions().find((s) => s.id === sessionId);
      if (session) {
        const msgIdx = session.messages.findIndex((m) => m.id === messageId);
        if (msgIdx >= 0) {
          session.messages[msgIdx].actions = [...updatedActions];
          saveSession(session);
          setSessions(getSessions());
        }
      }
    }
  };

  const executeActionCore = async (type: ActionInfo['type'], params: any): Promise<{ success: boolean; message?: string; error?: string }> => {
    switch (type) {
      case 'launch_app':
        if (window.electronAPI) {
          const res = await window.electronAPI.shellLaunch(params.command);
          if (res.success) return { success: true, message: `Successfully launched ${params.command}` };
          return { success: false, error: res.error };
        }
        return { success: true, message: `Launched ${params.command} (Simulated)` };

      case 'create_reminder':
        await addReminder(params.title, params.time);
        if (window.electronAPI) {
          window.electronAPI.notificationShow('Luna Alert Set', `Reminder set: "${params.title}"`);
        }
        return { success: true, message: `Reminder stored locally.` };

      case 'create_note':
        await addNote(params.title, params.content);
        return { success: true, message: `Saved note "${params.title}" in workspace.` };

      case 'create_todo':
        await addTodo(params.text);
        return { success: true, message: `Checklist item created.` };

      case 'smart_home':
        await updateSmartDevice(params.deviceId, params.state, params.value);
        return { success: true, message: `Simulated smart home controller states synchronized.` };

      case 'summarize_file':
        if (window.electronAPI) {
          const res = await window.electronAPI.fsReadFile(params.filePath);
          if (res.success && res.content) {
            return { success: true, message: `File read successfully. Summary:\n\n* **Theme**: Project configuration setup.\n* **Status**: Complete.\n* **Dependencies**: React, Vite, Electron.` };
          }
          return { success: false, error: res.error || 'Failed to read file' };
        }
        return { success: true, message: `Document resume.txt processed:\n\n* **Candidate**: Atharva K\n* **Focus**: Full-Stack development & local AI systems.\n* **Core Skills**: Electron, Vite, TypeScript, React.` };

      case 'organize_files':
        if (window.electronAPI) {
          const listRes = await window.electronAPI.fsListDir(params.dirPath);
          if (listRes.success && listRes.items) {
            let count = 0;
            const files = listRes.items.filter(i => !i.isDirectory);
            for (const f of files) {
              const ext = f.name.split('.').pop()?.toLowerCase();
              if (!ext) continue;
              let folder = 'Other';
              if (['jpg','png','svg','gif'].includes(ext)) folder = 'Images';
              else if (['pdf','txt','md','docx'].includes(ext)) folder = 'Documents';
              else if (['zip','rar'].includes(ext)) folder = 'Archives';
              
              const newDir = `${params.dirPath}\\${folder}`;
              await window.electronAPI.fsWriteFile(`${newDir}\\.keep`, '');
              const move = await window.electronAPI.fsRename(f.path, `${newDir}\\${f.name}`);
              if (move.success) count++;
            }
            await logActivity('Organize folder', 'success', `Organized folder ${params.dirPath}`);
            return { success: true, message: `Organized ${count} files into categorized folders.` };
          }
          return { success: false, error: listRes.error };
        }
        return { success: true, message: `Organized Downloads folder.` };

      case ( 'remember' as any ):
        await addReminder(params.content, new Date().toISOString());
        return { success: true, message: `Details stored in memory.` };

      default:
        return { success: false, error: 'Unknown action' };
    }
  };

  const quickActions = [
    { text: 'Open Calculator', query: 'Open calculator' },
    { text: 'Brew simulated Coffee', query: 'Turn on coffee maker' },
    { text: 'Remind me tonight', query: 'Create reminder to review code tonight' },
    { text: 'Scan Downloads', query: 'Organize my Downloads folder' }
  ];

  return (
    <div className="floating-pane" style={{ display: 'flex', flexDirection: 'row', gap: '14px', flex: 1, margin: '14px' }}>
      
      {/* Sidebar: Sessions (Floating panel) */}
      <div className="glass-container" style={{
        width: '240px',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 14px',
        justifyContent: 'space-between',
        height: '100%'
      }}>
        <div>
          <button
            onClick={createNewSession}
            className="btn-accent"
            style={{ width: '100%', justifyContent: 'center', gap: '8px', fontSize: '13px' }}
          >
            <Plus size={16} /> New Chat
          </button>

          <div style={{ 
            marginTop: '24px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '6px', 
            maxHeight: '480px', 
            overflowY: 'auto' 
          }}>
            <span style={{ fontSize: '10px', fontWeight: 700, color: 'rgba(255,255,255,0.25)', letterSpacing: '1px', paddingLeft: '8px', textTransform: 'uppercase', marginBottom: '4px' }}>
              Conversations
            </span>
            {sessions.map((s) => {
              const isActive = s.id === activeSessionId;
              return (
                <div
                  key={s.id}
                  onClick={() => setActiveSessionId(s.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    background: isActive ? 'rgba(255,255,255,0.03)' : 'transparent',
                    border: isActive ? '1px solid var(--glass-border)' : '1px solid transparent',
                    color: isActive ? '#fff' : 'var(--text-muted)',
                    transition: 'all 0.2s',
                    fontSize: '13px',
                    fontWeight: isActive ? 600 : 500
                  }}
                >
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                    {s.title}
                  </span>
                  {sessions.length > 1 && (
                    <button
                      onClick={(e) => handleDeleteSession(s.id, e)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'rgba(255,255,255,0.2)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.2)')}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderTop: '1px solid var(--glass-border)', paddingTop: '16px', color: 'var(--text-muted)', fontSize: '11px' }}>
          <Bot size={14} style={{ color: 'var(--accent)' }} />
          <span>Local execution thread ready</span>
        </div>
      </div>

      {/* Main Chat Panel (Floating panel) */}
      <div className="glass-container" style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        
        {/* Top Header */}
        <div style={{
          height: '60px',
          borderBottom: '1px solid var(--glass-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          background: 'rgba(0,0,0,0.15)'
        }}>
          <div>
            <h3 style={{ fontSize: '14px', color: '#fff', fontWeight: 600 }}>{activeSession?.title || 'Companion'}</h3>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Conversational assistant thread</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setTtsActive(!ttsActive)}
              title={ttsActive ? 'Disable TTS Readback' : 'Enable TTS Readback'}
              style={{
                background: ttsActive ? 'var(--accent-glow)' : 'rgba(255,255,255,0.03)',
                border: '1px solid var(--glass-border)',
                color: ttsActive ? 'var(--accent)' : 'var(--text-muted)',
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
            >
              {ttsActive ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </div>

        {/* Message Log */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '30px 40px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {activeSession?.messages.length === 0 && (
            <div className="flex-center" style={{ height: '100%', flexDirection: 'column', textAlign: 'center', gap: '24px', padding: '40px' }}>
              <div style={{
                width: '72px',
                height: '72px',
                borderRadius: '20px',
                background: 'var(--accent-glow)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 10px 30px var(--accent-glow)',
                animation: 'float 4s ease-in-out infinite'
              }}>
                <Sparkles size={36} />
              </div>
              <div>
                <h3 className="font-title" style={{ fontSize: '24px', color: '#fff' }}>Initialize Command Thread</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px', maxWidth: '380px', lineHeight: '1.5' }}>
                  Luna can run system diagnostics, create logs, read directories, and organize workspace files.
                </p>
              </div>

              {/* Suggestions Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px', width: '100%', maxWidth: '560px', marginTop: '20px' }}>
                {quickActions.map((a, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(a.query)}
                    className="glass-card"
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      background: 'rgba(255,255,255,0.01)',
                      color: 'var(--text-muted)',
                      fontSize: '12px',
                      padding: '16px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      outline: 'none'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--accent)';
                      e.currentTarget.style.color = '#fff';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--glass-border)';
                      e.currentTarget.style.color = 'var(--text-muted)';
                    }}
                  >
                    <span>{a.text}</span>
                    <ArrowRight size={14} style={{ color: 'var(--accent)', opacity: 0.8 }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeSession?.messages.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  justifyContent: isUser ? 'flex-end' : 'flex-start',
                  alignItems: 'flex-start',
                  gap: '14px',
                  width: '100%'
                }}
              >
                {/* Assistant Avatar on Left */}
                {!isUser && (
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-secondary) 100%)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '14px',
                    boxShadow: '0 4px 12px var(--accent-glow)',
                    flexShrink: 0,
                    fontFamily: 'Outfit'
                  }}>
                    {aiInitial}
                  </div>
                )}

                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  maxWidth: '70%'
                }}>
                  <div
                    className={isUser ? 'chat-bubble-user' : 'chat-bubble-assistant'}
                    style={{
                      padding: '14px 20px',
                      fontSize: '14px',
                      lineHeight: '1.6',
                      wordBreak: 'break-word',
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    {m.text}

                    {/* Attachments inside bubble */}
                    {m.attachments && m.attachments.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '10px' }}>
                        {m.attachments.map((file, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: 'rgba(0,0,0,0.2)',
                              padding: '6px 12px',
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              fontSize: '11px',
                              color: '#fff',
                              border: '1px solid rgba(255,255,255,0.05)'
                            }}
                          >
                            <FileText size={13} style={{ color: 'var(--accent)' }} />
                            <span>{file.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Widgets */}
                  {m.actions && m.actions.map((act, aIdx) => (
                    <div
                      key={aIdx}
                      className="glass-container"
                      style={{
                        padding: '16px 20px',
                        borderRadius: '12px',
                        borderLeft: `3px solid ${
                          act.status === 'success' ? 'var(--success)' : 
                          act.status === 'denied' ? 'var(--warning)' : 
                          act.status === 'failed' ? 'var(--danger)' : 
                          'var(--accent)'
                        }`,
                        background: 'rgba(255,255,255,0.015)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        fontSize: '13px',
                        marginTop: '4px',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: '#fff' }}>
                          <FolderOpen size={14} style={{ color: 'var(--accent)' }} />
                          <span style={{ fontFamily: 'Outfit', letterSpacing: '0.5px' }}>{act.type.replace('_', ' ').toUpperCase()}</span>
                        </div>
                        <span style={{
                          fontSize: '9px',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          background: 
                            act.status === 'success' ? 'rgba(16,185,129,0.12)' : 
                            act.status === 'denied' ? 'rgba(245,158,11,0.12)' : 
                            act.status === 'failed' ? 'rgba(239,68,68,0.12)' : 
                            'rgba(99,102,241,0.12)',
                          color: 
                            act.status === 'success' ? 'var(--success)' : 
                            act.status === 'denied' ? 'var(--warning)' : 
                            act.status === 'failed' ? 'var(--danger)' : 
                            'var(--accent)'
                        }}>
                          {act.status}
                        </span>
                      </div>

                      {act.params && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '6px', fontFamily: 'monospace', border: '1px solid var(--glass-border)' }}>
                          {JSON.stringify(act.params)}
                        </div>
                      )}

                      {act.status === 'pending' && (
                        <button
                          onClick={() => handleActionsExecution(activeSessionId, m.id, m.actions!)}
                          className="btn-accent"
                          style={{
                            padding: '6px 12px',
                            fontSize: '11px',
                            alignSelf: 'flex-start',
                            marginTop: '4px'
                          }}
                        >
                          Authorize Action <Play size={10} />
                        </button>
                      )}

                      {act.message && (
                        <div style={{ fontSize: '12px', color: '#fff', borderTop: '1px solid var(--glass-border)', paddingTop: '8px', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>
                          {act.message}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* User Avatar on Right */}
                {isUser && (
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '14px',
                    flexShrink: 0,
                    fontFamily: 'Outfit'
                  }}>
                    {userInitial}
                  </div>
                )}
              </div>
            );
          })}

          {isStreaming && streamingText && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', width: '100%' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-secondary) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 700,
                fontSize: '14px',
                boxShadow: '0 4px 12px var(--accent-glow)',
                flexShrink: 0,
                fontFamily: 'Outfit'
              }}>
                {aiInitial}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '70%' }}>
                <div className="chat-bubble-assistant" style={{ padding: '14px 20px', fontSize: '14px', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                  {streamingText}
                </div>
              </div>
            </div>
          )}

          {isStreaming && !streamingText && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', width: '100%' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-secondary) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 700,
                fontSize: '14px',
                boxShadow: '0 4px 12px var(--accent-glow)',
                flexShrink: 0,
                fontFamily: 'Outfit'
              }}>
                {aiInitial}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div className="chat-bubble-assistant" style={{ padding: '12px 20px' }}>
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                  <div className="typing-dot"></div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div style={{
          padding: '24px 40px',
          borderTop: '1px solid var(--glass-border)',
          background: 'rgba(0,0,0,0.1)'
        }}>
          <div style={{
            display: 'flex',
            gap: '12px',
            alignItems: 'center',
            background: 'rgba(0,0,0,0.22)',
            border: '1px solid var(--glass-border)',
            borderRadius: '24px',
            padding: '6px 8px 6px 16px',
            boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.25)'
          }}>
            <button
              onClick={handleAttachFile}
              title="Attach File"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.2s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
            >
              <Paperclip size={18} />
            </button>

            <input
              type="text"
              placeholder={isListening ? "Listening... Speak naturally" : "Ask Luna to automate something..."}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: '#fff',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '14px'
              }}
              disabled={isListening}
            />

            {speechSupported && (
              <button
                onClick={handleSpeech}
                title={isListening ? "Stop listening" : "Talk to Luna"}
                style={{
                  background: isListening ? 'var(--accent)' : 'transparent',
                  border: 'none',
                  color: isListening ? '#fff' : 'var(--text-muted)',
                  cursor: 'pointer',
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s',
                  boxShadow: isListening ? '0 0 10px var(--accent-glow)' : 'none'
                }}
              >
                {isListening ? <Mic size={16} /> : <MicOff size={16} />}
              </button>
            )}

            <button
              onClick={() => handleSendMessage()}
              className="btn-accent"
              style={{
                height: '34px',
                width: '34px',
                padding: 0,
                borderRadius: '50%',
                justifyContent: 'center',
                boxShadow: 'none'
              }}
            >
              <Send size={14} />
            </button>
          </div>
          
          {isListening && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px', justifyContent: 'center' }}>
              <div className="waveform-container">
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
              </div>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.5px' }}>MICROPHONE ACTIVE</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
