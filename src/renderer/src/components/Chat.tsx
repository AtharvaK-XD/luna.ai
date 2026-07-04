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
  logActivity,
  addMemory
} from '../utils/db';
import { generateResponseStream, generateSummary } from '../utils/ai';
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
      { name: 'overview.md', path: 'C:\\Users\\ATHARVA\\Desktop\\overview.md', type: 'text', size: 850 }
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
      title: activeSession.messages.length === 0 ? (textToSend.substring(0, 18) || 'Document Log') : activeSession.title,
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
        text: `Error connecting to local core: ${e.message}`,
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
            const summaryText = await generateSummary(res.content);
            return { success: true, message: summaryText };
          }
          return { success: false, error: res.error || 'Failed to read file' };
        }
        return { success: true, message: `Document resume.txt processed.` };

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
        await addMemory(params.content, params.category || 'preference');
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
    <div style={{ display: 'flex', flexDirection: 'row', flex: 1, height: '100%', overflow: 'hidden' }}>
      
      {/* Sidebar: Chat History List */}
      <div style={{
        width: '230px',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 16px',
        background: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-color)',
        justifyContent: 'space-between',
        height: '100%'
      }}>
        <div>
          <button
            onClick={createNewSession}
            className="btn-secondary"
            style={{ width: '100%', justifyContent: 'center', gap: '6px', fontSize: '12px', padding: '10px' }}
          >
            <Plus size={14} /> New Chat
          </button>

          <div style={{ 
            marginTop: '24px', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '4px', 
            maxHeight: '480px', 
            overflowY: 'auto' 
          }}>
            <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.5px', paddingLeft: '8px', textTransform: 'uppercase', marginBottom: '4px' }}>
              History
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
                    padding: '8px 10px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    background: isActive ? 'var(--btn-hover)' : 'transparent',
                    border: isActive ? '1px solid var(--border-color)' : '1px solid transparent',
                    color: isActive ? '#fff' : 'var(--text-muted)',
                    transition: 'all 0.15s ease',
                    fontSize: '13px',
                    fontWeight: isActive ? 500 : 400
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
                        color: 'rgba(255,255,255,0.15)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.15)')}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', borderTop: '1px solid var(--border-color)', paddingTop: '16px', color: 'var(--text-muted)', fontSize: '11px' }}>
          <Bot size={13} />
          <span>Local core operational</span>
        </div>
      </div>

      {/* Main Chat Workspace */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: 'var(--bg-main)' }}>
        
        {/* Top Header */}
        <div style={{
          height: '56px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          background: 'var(--bg-main)'
        }}>
          <div>
            <h3 style={{ fontSize: '13px', color: '#fff', fontWeight: 600 }}>{activeSession?.title || 'Companion'}</h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setTtsActive(!ttsActive)}
              title={ttsActive ? 'Disable TTS Readback' : 'Enable TTS Readback'}
              style={{
                background: ttsActive ? 'var(--btn-hover)' : 'transparent',
                border: '1px solid var(--border-color)',
                color: ttsActive ? 'var(--accent)' : 'var(--text-muted)',
                width: '32px',
                height: '32px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
            >
              {ttsActive ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          </div>
        </div>

        {/* Message Log */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '30px 40px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {activeSession?.messages.length === 0 && (
            <div className="flex-center" style={{ height: '100%', flexDirection: 'column', textAlign: 'center', gap: '16px', padding: '40px' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '8px',
                background: 'var(--btn-hover)',
                border: '1px solid var(--border-color)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Sparkles size={20} />
              </div>
              <div>
                <h3 className="font-title" style={{ fontSize: '18px', color: '#fff', fontWeight: 600 }}>Command Workspace</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px', maxWidth: '340px', lineHeight: '1.4' }}>
                  Luna acts as a quiet local thread on your OS, capable of note keeping and workspace automation.
                </p>
              </div>

              {/* Suggestions Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', width: '100%', maxWidth: '480px', marginTop: '12px' }}>
                {quickActions.map((a, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(a.query)}
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      background: 'var(--input-bg)',
                      color: 'var(--text-muted)',
                      fontSize: '12px',
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-color)',
                      outline: 'none',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--text-muted)';
                      e.currentTarget.style.color = '#fff';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border-color)';
                      e.currentTarget.style.color = 'var(--text-muted)';
                    }}
                  >
                    <span>{a.text}</span>
                    <ArrowRight size={13} style={{ color: 'var(--text-muted)' }} />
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
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: 'var(--btn-hover)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '13px',
                    flexShrink: 0
                  }}>
                    {aiInitial}
                  </div>
                )}

                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  maxWidth: '70%'
                }}>
                  <div
                    className={isUser ? 'chat-bubble-user' : 'chat-bubble-assistant'}
                    style={{
                      padding: isUser ? '10px 14px' : '0px 0px 8px 0px',
                      fontSize: '13px',
                      lineHeight: '1.6',
                      wordBreak: 'break-word',
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    {m.text}

                    {/* Attachments inside bubble */}
                    {m.attachments && m.attachments.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '8px' }}>
                        {m.attachments.map((file, idx) => (
                          <div
                            key={idx}
                            style={{
                              background: 'var(--btn-hover)',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '11px',
                              color: '#fff',
                              border: '1px solid var(--border-color)'
                            }}
                          >
                            <FileText size={12} style={{ color: 'var(--accent)' }} />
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
                      style={{
                        padding: '14px 16px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--input-bg)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        fontSize: '12px',
                        marginTop: '4px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#fff' }}>
                          <FolderOpen size={13} style={{ color: 'var(--text-muted)' }} />
                          <span>{act.type.replace('_', ' ').toUpperCase()}</span>
                        </div>
                        <span style={{
                          fontSize: '9px',
                          padding: '1px 5px',
                          borderRadius: '2px',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          background: 'var(--border-color)',
                          color: 'var(--text-muted)'
                        }}>
                          {act.status}
                        </span>
                      </div>

                      {act.params && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'var(--bg-main)', padding: '6px 10px', borderRadius: '4px', fontFamily: 'monospace', border: '1px solid var(--border-color)' }}>
                          {JSON.stringify(act.params)}
                        </div>
                      )}

                      {act.status === 'pending' && (
                        <button
                          onClick={() => handleActionsExecution(activeSessionId, m.id, m.actions!)}
                          className="btn-accent"
                          style={{
                            padding: '4px 10px',
                            fontSize: '11px',
                            alignSelf: 'flex-start',
                            marginTop: '2px',
                            borderRadius: '4px'
                          }}
                        >
                          Authorize Action
                        </button>
                      )}

                      {act.message && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', borderTop: '1px solid var(--border-color)', paddingTop: '6px', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>
                          {act.message}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* User Avatar on Right */}
                {isUser && (
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: 'var(--btn-hover)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '13px',
                    flexShrink: 0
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
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--btn-hover)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '13px',
                flexShrink: 0
              }}>
                {aiInitial}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '70%' }}>
                <div className="chat-bubble-assistant" style={{ padding: '0px 0px 8px 0px', fontSize: '13px', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                  {streamingText}
                </div>
              </div>
            </div>
          )}

          {isStreaming && !streamingText && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', width: '100%' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--btn-hover)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '13px',
                flexShrink: 0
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

        {/* Flat Input Bar */}
        <div style={{
          padding: '20px 40px',
          borderTop: '1px solid var(--border-color)',
          background: 'var(--bg-main)'
        }}>
          {attachments.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
              {attachments.map((file, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'var(--btn-hover)',
                    border: '1px solid var(--border-color)',
                    padding: '3px 8px',
                    borderRadius: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '11px',
                    color: '#fff'
                  }}
                >
                  <FileText size={11} />
                  <span>{file.name}</span>
                  <button
                    onClick={() => setAttachments(attachments.filter((_, i) => i !== idx))}
                    style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex' }}
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{
            display: 'flex',
            gap: '10px',
            alignItems: 'center',
            background: 'var(--input-bg)',
            border: '1px solid var(--border-color)',
            borderRadius: '4px',
            padding: '8px 12px',
            boxShadow: 'none'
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
                transition: 'color 0.15s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
            >
              <Paperclip size={16} />
            </button>

            <input
              type="text"
              placeholder={isListening ? "Listening... Speak naturally" : "Send a message..."}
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
                fontSize: '13px'
              }}
              disabled={isListening}
            />

            {speechSupported && (
              <button
                onClick={handleSpeech}
                title={isListening ? "Stop listening" : "Talk"}
                style={{
                  background: isListening ? 'var(--accent)' : 'transparent',
                  border: 'none',
                  color: isListening ? '#fff' : 'var(--text-muted)',
                  cursor: 'pointer',
                  width: '28px',
                  height: '28px',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease'
                }}
              >
                {isListening ? <Mic size={14} /> : <MicOff size={14} />}
              </button>
            )}

            <button
              onClick={() => handleSendMessage()}
              className="btn-accent"
              style={{
                height: '28px',
                width: '28px',
                padding: 0,
                borderRadius: '4px',
                justifyContent: 'center'
              }}
            >
              <Send size={12} />
            </button>
          </div>
          
          {isListening && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', justifyContent: 'center' }}>
              <div className="waveform-container">
                <div className="waveform-bar" style={{ height: '12px' }}></div>
                <div className="waveform-bar" style={{ height: '8px' }}></div>
                <div className="waveform-bar" style={{ height: '14px' }}></div>
                <div className="waveform-bar" style={{ height: '6px' }}></div>
              </div>
              <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 600 }}>MIC ACTIVE</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
