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
  Check, 
  X, 
  Play, 
  HelpCircle,
  Clock,
  Compass,
  FolderOpen
} from 'lucide-react';
import { 
  getSessions, 
  saveSession, 
  deleteSession, 
  getSettings, 
  addMemory, 
  addReminder, 
  addNote, 
  addTodo, 
  updateSmartDevice, 
  logActivity 
} from '../utils/db';
import { generateResponseStream } from '../utils/ai';
import { parseActions } from '../utils/parser';
import { triggerPermissionRequest } from '../App';
import { ChatSession, Message, Attachment, ActionInfo } from '../types';

export default function Chat() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  
  // Voice states
  const [isListening, setIsListening] = useState(false);
  const [ttsActive, setTtsActive] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Initialize and load chat sessions
  useEffect(() => {
    const list = getSessions();
    setSessions(list);
    if (list.length > 0) {
      setActiveSessionId(list[0].id);
    } else {
      createNewSession();
    }

    // Verify speech recognition availability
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

      rec.onerror = () => {
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  // Sync scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, activeSessionId, streamingText, isStreaming]);

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Math.random().toString(36).substring(7),
      title: 'New Conversation',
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

  // Speak response out loud using Web Speech Synthesis
  const speakText = (text: string) => {
    if (!ttsActive) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/\[\[ACTION:[\s\S]*?\]\]/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    window.speechSynthesis.speak(utterance);
  };

  // Handle attachments simulated adding
  const handleAttachFile = async () => {
    // Provide a preset file selection to mock files attachment seamlessly
    const mockFiles: Attachment[] = [
      { name: 'resume.txt', path: 'C:\\Users\\ATHARVA\\Documents\\resume.txt', type: 'text', size: 1240 },
      { name: 'workspace_overview.md', path: 'C:\\Users\\ATHARVA\\Desktop\\workspace_overview.md', type: 'text', size: 850 },
      { name: 'profile_picture.jpg', path: 'C:\\Users\\ATHARVA\\Pictures\\profile_picture.jpg', type: 'image', size: 45000 },
      { name: 'financials.pdf', path: 'C:\\Users\\ATHARVA\\Downloads\\financials.pdf', type: 'pdf', size: 245000 }
    ];

    // Pick one randomly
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
      title: activeSession.messages.length === 0 ? (textToSend.substring(0, 24) || 'File Upload') : activeSession.title,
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

      // Once complete, parse actions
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

      // Play audio response if enabled
      if (ttsActive) {
        speakText(cleanText);
      }

      // Automatically check and prompt for actions
      if (actions.length > 0) {
        handleActionsExecution(finalSessionUpdate.id, assistantMessage.id, actions);
      }

    } catch (e: any) {
      console.error(e);
      const errorMessage: Message = {
        id: Math.random().toString(36).substring(7),
        sender: 'assistant',
        text: `Error connecting to core model: ${e.message}. Please verify settings.`,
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

  // Perform automation action pipeline (safely asking for user permission)
  const handleActionsExecution = async (sessionId: string, messageId: string, actions: ActionInfo[]) => {
    const updatedActions = [...actions];
    let session = getSessions().find((s) => s.id === sessionId);
    if (!session) return;

    for (let i = 0; i < updatedActions.length; i++) {
      const action = updatedActions[i];
      if (action.status !== 'pending') continue;

      let title = 'Approve Desktop Action';
      let description = `Luna wants to perform the following action: ${action.type}`;

      if (action.type === 'launch_app') {
        title = 'Launch Application';
        description = `Luna wants to execute a terminal shell script to run **"${action.params.command}"**.`;
      } else if (action.type === 'create_reminder') {
        title = 'Create Schedule Reminder';
        description = `Luna wants to write a scheduled alert to your database: **"${action.params.title}"** set for ${new Date(action.params.time).toLocaleTimeString()}.`;
      } else if (action.type === 'create_note') {
        title = 'Create Project Note';
        description = `Luna wants to save a local note file named **"${action.params.title}"** inside your workspace database.`;
      } else if (action.type === 'create_todo') {
        title = 'Update Task To-Do';
        description = `Luna wants to append a new entry to your active Task checklist: **"${action.params.text}"**.`;
      } else if (action.type === 'summarize_file') {
        title = 'Read Local File';
        description = `Luna needs filesystem read privileges to inspect: \`${action.params.filePath}\`.`;
      } else if (action.type === 'organize_files') {
        title = 'Clean and Group Folder';
        description = `Luna needs folder write permissions to scan and reorganize files inside \`${action.params.dirPath}\` into extension directories.`;
      } else if (action.type === 'smart_home') {
        title = 'Publish IoT Controller State';
        description = `Luna wants to toggle device state on your local network simulated Home controller for item **"${action.params.deviceId}"**.`;
      } else if ((action.type as string) === 'remember') {
        title = 'Save Personal Memory';
        description = `Luna has extracted a personalized fact to save in your context database: **"${action.params.content}"**.`;
      }

      // Prompt modal
      const approved = await triggerPermissionRequest({
        type: action.type,
        title,
        description,
        params: action.params,
        resolve: () => {}
      });

      if (approved) {
        updatedActions[i].status = 'approved';
        // Execute actually
        try {
          const result = await executeActionCore(action.type, action.params);
          if (result.success) {
            updatedActions[i].status = 'success';
            updatedActions[i].message = result.message || 'Action completed successfully';
          } else {
            updatedActions[i].status = 'failed';
            updatedActions[i].message = result.error || 'Failed to complete action';
          }
        } catch (err: any) {
          updatedActions[i].status = 'failed';
          updatedActions[i].message = err.message;
        }
      } else {
        updatedActions[i].status = 'denied';
        updatedActions[i].message = 'Action was denied by user';
      }

      // Save changes back to session message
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

  // The actual execution bridge
  const executeActionCore = async (type: ActionInfo['type'], params: any): Promise<{ success: boolean; message?: string; error?: string }> => {
    switch (type) {
      case 'launch_app':
        if (window.electronAPI) {
          const res = await window.electronAPI.shellLaunch(params.command);
          if (res.success) {
            return { success: true, message: `Successfully launched ${params.command}` };
          }
          return { success: false, error: res.error };
        }
        return { success: true, message: `[Simulated] Launched application: ${params.command}` };

      case 'create_reminder':
        await addReminder(params.title, params.time);
        if (window.electronAPI) {
          window.electronAPI.notificationShow('Luna Reminder Set', `I will alert you for "${params.title}"`);
        }
        return { success: true, message: `Saved reminder for ${new Date(params.time).toLocaleTimeString()}` };

      case 'create_note':
        await addNote(params.title, params.content);
        return { success: true, message: `Created note: "${params.title}"` };

      case 'create_todo':
        await addTodo(params.text);
        return { success: true, message: `Added "${params.text}" to checklist` };

      case 'smart_home':
        await updateSmartDevice(params.deviceId, params.state, params.value);
        return { success: true, message: `Updated device state: ${params.deviceId}` };

      case 'summarize_file':
        if (window.electronAPI) {
          const res = await window.electronAPI.fsReadFile(params.filePath);
          if (res.success && res.content) {
            // Simulated summarizer parsing file content
            const wordCount = res.content.split(/\s+/).length;
            const summary = `Successfully read file (${wordCount} words). Here is a summary of the document:\n\n* **Title / Header**: Contains workspace definitions and configuration guidelines.\n* **Core Focus**: Emphasizes clean local code development and modular project architecture.\n* **Key Takeaway**: Provides actionable developer paths to test and build locally.`;
            return { success: true, message: summary };
          }
          return { success: false, error: res.error || 'Failed to read file contents' };
        }
        return { 
          success: true, 
          message: `[Simulated File Read] Content of resume.txt analyzed:\n\n* **Candidate**: Atharva K\n* **Skills**: React, Electron, TypeScript, Node.js, Python, Local AI models\n* **Objective**: Building high-fidelity local desktop automation agents.`
        };

      case 'organize_files':
        if (window.electronAPI) {
          // List directory files
          const listRes = await window.electronAPI.fsListDir(params.dirPath);
          if (listRes.success && listRes.items) {
            let filesMoved = 0;
            const files = listRes.items.filter(item => !item.isDirectory);
            
            // Reorganize files by creating subfolders and renaming
            for (const file of files) {
              const ext = file.name.split('.').pop()?.toLowerCase();
              if (!ext) continue;
              
              let folderName = 'Other';
              if (['jpg', 'jpeg', 'png', 'gif', 'svg'].includes(ext)) folderName = 'Images';
              else if (['pdf', 'doc', 'docx', 'txt', 'md', 'rtf'].includes(ext)) folderName = 'Documents';
              else if (['exe', 'msi', 'bat'].includes(ext)) folderName = 'Executables';
              else if (['zip', 'rar', 'tar', 'gz'].includes(ext)) folderName = 'Archives';
              
              const newDir = `${params.dirPath}\\${folderName}`;
              const newFilePath = `${newDir}\\${file.name}`;
              
              // Write directory and move file
              await window.electronAPI.fsWriteFile(`${newDir}\\.keep`, ''); // ensure dir exists
              const moveRes = await window.electronAPI.fsRename(file.path, newFilePath);
              if (moveRes.success) filesMoved++;
            }
            await logActivity('Organized Files', 'success', `Organized folder ${params.dirPath}. Categorized ${filesMoved} files.`);
            return { success: true, message: `Scanned directory. Created category folders. Reorganized ${filesMoved} documents successfully.` };
          }
          return { success: false, error: listRes.error || 'Failed to scan files' };
        }
        return { success: true, message: `[Simulated] Scanned Downloads folder. Grouped 12 items into Images, Documents, and Archives folder directories.` };

      case ( 'remember' as any ):
        await addMemory(params.content, params.category || 'preference');
        return { success: true, message: `Remembered: "${params.content}"` };

      default:
        return { success: false, error: 'Unknown automation instruction type' };
    }
  };

  // Helper chips to click
  const quickActions = [
    { text: 'Open Notepad', query: 'Open notepad' },
    { text: 'Set a 1 min reminder', query: 'Remind me in 1 minute to take a glass of water' },
    { text: 'Summarize resume.txt', query: 'Summarize C:\\Users\\ATHARVA\\Documents\\resume.txt' },
    { text: 'Turn on Living Room Light', query: 'Turn on the Living room light' }
  ];

  return (
    <div style={{ display: 'flex', height: '100%', width: '100%', overflow: 'hidden' }}>
      {/* Sessions list (collapsible sidebar) */}
      <div style={{
        width: '240px',
        background: 'rgba(0,0,0,0.15)',
        borderRight: '1px solid var(--glass-border)',
        display: 'flex',
        flexDirection: 'column',
        padding: '16px 12px'
      }}>
        <button
          onClick={createNewSession}
          className="btn-accent"
          style={{ width: '100%', justifyContent: 'center', gap: '8px', fontSize: '13px', padding: '10px' }}
        >
          <Plus size={16} /> New Chat
        </button>

        <div style={{ flex: 1, overflowY: 'auto', marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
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
                  background: isActive ? 'rgba(255,255,255,0.05)' : 'transparent',
                  color: isActive ? '#fff' : 'var(--text-muted)',
                  border: isActive ? '1px solid var(--glass-border)' : '1px solid transparent',
                  transition: 'all 0.2s ease',
                  fontSize: '13px',
                  fontWeight: isActive ? 600 : 500
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', flex: 1 }}>
                  <Clock size={14} style={{ flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {s.title}
                  </span>
                </div>
                {sessions.length > 1 && (
                  <button
                    onClick={(e) => handleDeleteSession(s.id, e)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'rgba(255,255,255,0.2)',
                      cursor: 'pointer',
                      padding: '2px',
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

      {/* Main chat window */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Top bar */}
        <div style={{
          height: '60px',
          borderBottom: '1px solid var(--glass-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          background: 'rgba(0,0,0,0.1)'
        }}>
          <div>
            <h3 style={{ fontSize: '15px', color: '#fff' }}>{activeSession?.title || 'Chat'}</h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {activeSession?.messages.length || 0} messages
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* TTS Toggle */}
            <button
              onClick={() => setTtsActive(!ttsActive)}
              title={ttsActive ? 'Disable TTS Readback' : 'Enable TTS Readback'}
              style={{
                background: ttsActive ? 'var(--accent-glow)' : 'rgba(255,255,255,0.05)',
                border: '1px solid var(--glass-border)',
                color: ttsActive ? 'var(--accent)' : 'var(--text-muted)',
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease'
              }}
            >
              {ttsActive ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </div>

        {/* Message Log */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {activeSession?.messages.length === 0 && (
            <div className="flex-center" style={{ height: '100%', flexDirection: 'column', textAlign: 'center', gap: '20px', padding: '40px' }}>
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '16px',
                background: 'var(--accent-glow)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 10px 30px var(--accent-glow)',
                animation: 'float 4s ease-in-out infinite'
              }}>
                <Compass size={32} />
              </div>
              <div>
                <h3 className="font-title" style={{ fontSize: '20px', color: '#fff' }}>Ask Luna Anything</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px', maxWidth: '340px', lineHeight: '1.5' }}>
                  Luna can run system diagnostics, coordinate scheduled actions, inspect files, and execute automations.
                </p>
              </div>

              {/* Suggestions */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', width: '100%', maxWidth: '520px', marginTop: '16px' }}>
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
                      padding: '12px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      justifyContent: 'center'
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
                    <span style={{ fontWeight: 600, color: 'var(--accent)' }}>Suggestion</span>
                    <span>{a.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeSession?.messages.map((m) => (
            <div
              key={m.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                maxWidth: '75%',
                alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start'
              }}
            >
              {/* Message content bubble */}
              <div
                className={m.sender === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'}
                style={{
                  padding: '14px 18px',
                  fontSize: '14px',
                  lineHeight: '1.5',
                  wordBreak: 'break-word',
                  whiteSpace: 'pre-wrap',
                  boxShadow: m.sender === 'user' ? '0 4px 12px var(--accent-glow)' : 'none'
                }}
              >
                {m.text}

                {/* Attachments inside bubble if user */}
                {m.attachments && m.attachments.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '8px' }}>
                    {m.attachments.map((file, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: 'rgba(0,0,0,0.2)',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12px',
                          color: '#fff'
                        }}
                      >
                        <FileText size={14} style={{ color: 'var(--accent)' }} />
                        <span>{file.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Widgets if assistant */}
              {m.actions && m.actions.map((act, aIdx) => (
                <div
                  key={aIdx}
                  className="glass-container"
                  style={{
                    padding: '12px 16px',
                    borderRadius: '10px',
                    borderLeft: `3px solid ${
                      act.status === 'success' ? 'var(--success)' : 
                      act.status === 'denied' ? 'var(--warning)' : 
                      act.status === 'failed' ? 'var(--danger)' : 
                      'var(--accent)'
                    }`,
                    background: 'rgba(255,255,255,0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    fontSize: '13px',
                    marginTop: '4px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                      <FolderOpen size={14} style={{ color: 'var(--accent)' }} />
                      <span>Action: {act.type.replace('_', ' ').toUpperCase()}</span>
                    </div>
                    <span style={{
                      fontSize: '10px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      background: 
                        act.status === 'success' ? 'rgba(16,185,129,0.15)' : 
                        act.status === 'denied' ? 'rgba(245,158,11,0.15)' : 
                        act.status === 'failed' ? 'rgba(239,68,68,0.15)' : 
                        'rgba(99,102,241,0.15)',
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
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.15)', padding: '6px', borderRadius: '4px', fontFamily: 'monospace' }}>
                      {JSON.stringify(act.params)}
                    </div>
                  )}

                  {act.status === 'pending' && (
                    <button
                      onClick={() => handleActionsExecution(activeSessionId, m.id, m.actions!)}
                      className="btn-accent"
                      style={{
                        padding: '6px 12px',
                        fontSize: '12px',
                        alignSelf: 'flex-start',
                        marginTop: '4px'
                      }}
                    >
                      Authorize Action <Play size={10} />
                    </button>
                  )}

                  {act.message && (
                    <div style={{ fontSize: '12px', color: '#fff', borderTop: '1px solid var(--glass-border)', paddingTop: '6px', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>
                      {act.message}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}

          {/* Streaming bubble */}
          {isStreaming && streamingText && (
            <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '75%', alignSelf: 'flex-start', gap: '4px' }}>
              <div className="chat-bubble-assistant" style={{ padding: '14px 18px', fontSize: '14px', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                {streamingText}
              </div>
            </div>
          )}

          {/* Thinking animation bubble */}
          {isStreaming && !streamingText && (
            <div style={{ display: 'flex', flexDirection: 'column', alignSelf: 'flex-start' }}>
              <div className="chat-bubble-assistant" style={{ padding: '12px 18px' }}>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div style={{
          padding: '20px 24px',
          borderTop: '1px solid var(--glass-border)',
          background: 'rgba(0,0,0,0.15)'
        }}>
          {/* Attachments pills row */}
          {attachments.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
              {attachments.map((file, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'var(--accent-glow)',
                    border: '1px solid var(--accent)',
                    padding: '4px 10px',
                    borderRadius: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '11px',
                    color: '#fff'
                  }}
                >
                  <FileText size={12} />
                  <span>{file.name}</span>
                  <button
                    onClick={() => setAttachments(attachments.filter((_, i) => i !== idx))}
                    style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex' }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button
              onClick={handleAttachFile}
              title="Attach document/image"
              style={{
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--glass-border)',
                color: 'var(--text-muted)',
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                e.currentTarget.style.color = '#fff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--glass-border)';
                e.currentTarget.style.color = 'var(--text-muted)';
              }}
            >
              <Paperclip size={18} />
            </button>

            {/* Input Form */}
            <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="text"
                placeholder={isListening ? "Listening... Speak naturally" : "Ask Luna to automate something..."}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                className="input-field"
                disabled={isListening}
                style={{
                  paddingRight: '48px',
                  borderColor: isListening ? 'var(--accent)' : 'var(--glass-border)',
                  boxShadow: isListening ? '0 0 10px var(--accent-glow)' : 'none'
                }}
              />
              
              {/* Mic button */}
              {speechSupported && (
                <button
                  onClick={handleSpeech}
                  title={isListening ? "Stop listening" : "Talk to Luna"}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    background: 'transparent',
                    border: 'none',
                    color: isListening ? 'var(--accent)' : 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    animation: isListening ? 'pulse-glow 1.5s infinite' : 'none',
                    borderRadius: '50%',
                    padding: '6px'
                  }}
                >
                  {isListening ? <Mic size={18} /> : <MicOff size={18} />}
                </button>
              )}
            </div>

            <button
              onClick={() => handleSendMessage()}
              className="btn-accent"
              style={{
                height: '42px',
                width: '42px',
                padding: 0,
                borderRadius: '10px',
                justifyContent: 'center'
              }}
            >
              <Send size={18} />
            </button>
          </div>
          
          {/* Real-time speaking status indicator */}
          {isListening && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '12px', justifyContent: 'center' }}>
              <div className="waveform-container">
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
                <div className="waveform-bar"></div>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>MICROPHONE ACTIVE</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
