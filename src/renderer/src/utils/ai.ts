import { getSettings, getMemories, addMemory } from './db';

const OLLAMA_HOST = 'http://localhost:11434';

// Check if local Ollama daemon is running
export const checkOllamaConnection = async (): Promise<boolean> => {
  try {
    const res = await fetch(`${OLLAMA_HOST}/api/tags`, { method: 'GET', signal: AbortSignal.timeout(1500) });
    return res.status === 200;
  } catch (_) {
    return false;
  }
};

// Retrieve list of downloaded Ollama models
export const listOllamaModels = async (): Promise<string[]> => {
  try {
    const res = await fetch(`${OLLAMA_HOST}/api/tags`);
    if (res.ok) {
      const data = await res.json();
      return data.models.map((m: any) => m.name);
    }
  } catch (_) {}
  return [];
};

// Generate response using Ollama local server
const generateOllamaStream = async (
  model: string,
  systemPrompt: string,
  messages: any[],
  onChunk: (text: string) => void
): Promise<string> => {
  const formattedMessages = [
    { role: 'system', content: systemPrompt },
    ...messages.map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    })),
  ];

  const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: formattedMessages,
      stream: true,
    }),
  });

  if (!res.ok) {
    throw new Error(`Ollama error: ${res.statusText}`);
  }

  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  let fullText = '';

  if (!reader) throw new Error('ReadableStream not supported');

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    // Ollama streams JSON lines
    const lines = chunk.split('\n');
    for (const line of lines) {
      if (line.trim() === '') continue;
      try {
        const parsed = JSON.parse(line);
        if (parsed.message?.content) {
          const content = parsed.message.content;
          fullText += content;
          onChunk(content);
        }
      } catch (e) {
        console.error('Error parsing Ollama line:', e);
      }
    }
  }

  return fullText;
};

// Generate response using Gemini API key fallback
const generateGeminiStream = async (
  geminiKey: string,
  systemPrompt: string,
  messages: any[],
  onChunk: (text: string) => void
): Promise<string> => {
  // Map our messages to Gemini structure
  const contents = messages.map((m) => ({
    role: m.sender === 'user' ? 'user' : 'model',
    parts: [{ text: m.text }],
  }));

  // Append system prompt by inserting instructions or using systemInstruction API (available in v1beta)
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:streamGenerateContent?key=${geminiKey}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      generationConfig: {
        maxOutputTokens: 2048,
        temperature: 0.7
      }
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error?.message || `Gemini API error: ${res.statusText}`);
  }

  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  let fullText = '';

  if (!reader) throw new Error('ReadableStream not supported');

  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    
    // Gemini stream returns JSON array blocks. We parse them carefully:
    // [{ "candidates": [{ "content": { "parts": [{ "text": "..." }] } }] }]
    // A robust way to stream text is to look for "text": "..." via string splitting or progressive JSON chunking.
    // For simplicity and streaming speed, we'll try to find text matches or use JSON lines.
    let pos;
    while ((pos = buffer.indexOf('\n')) >= 0) {
      const line = buffer.substring(0, pos).trim();
      buffer = buffer.substring(pos + 1);

      if (line.startsWith(',') || line.startsWith('[') || line.startsWith(']')) continue;
      
      try {
        // Clean line if it ends/starts with comma
        let cleanLine = line;
        if (cleanLine.endsWith(',')) cleanLine = cleanLine.slice(0, -1);
        if (cleanLine.startsWith(',')) cleanLine = cleanLine.slice(1);
        
        const parsed = JSON.parse(cleanLine);
        const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          fullText += text;
          onChunk(text);
        }
      } catch (_) {
        // Partial chunk, keep buffer and wait
      }
    }
  }

  return fullText;
};

// Advanced offline agent simulation to test all automations seamlessly
const generateSimulatedStream = async (
  systemPrompt: string,
  messages: any[],
  onChunk: (text: string) => void
): Promise<string> => {
  const settings = getSettings();
  const memories = getMemories().map((m) => m.content);
  const lastUserMessage = messages[messages.length - 1]?.text || '';
  const lowerText = lastUserMessage.toLowerCase();

  // Helper delay to simulate thinking
  const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  await delay(400);

  let replyText = '';

  // 1. Memory Storage Intent
  if (lowerText.includes('remember that') || lowerText.includes('remember my') || lowerText.includes('remember to')) {
    let memoryVal = lastUserMessage;
    // Extract the memory content
    const match = lastUserMessage.match(/(?:remember that|remember my|remember to)\s+(.+)/i);
    if (match && match[1]) {
      memoryVal = match[1];
    }
    
    // Capitalize first letter
    memoryVal = memoryVal.charAt(0).toUpperCase() + memoryVal.slice(1);
    // Remove punctuation at the end if present
    if (memoryVal.endsWith('.')) memoryVal = memoryVal.slice(0, -1);

    replyText = `I'll remember that: "${memoryVal}". I have added this detail into my memory database, and I will use it to personalize future conversations!
[[ACTION: remember, { "content": "${memoryVal}", "category": "preference" }]]`;
  }
  
  // 2. Open / Launch Applications Intent
  else if (lowerText.startsWith('open ') || lowerText.startsWith('launch ')) {
    const appName = lastUserMessage.replace(/^(open|launch)\s+/i, '').trim();
    replyText = `I will open **${appName}** for you. Since this triggers a desktop shell command, I need your authorization to run this action. Please review and approve the request.
[[ACTION: launch_app, { "command": "${appName}" }]]`;
  }

  // 3. Reminder Creation Intent
  else if (lowerText.includes('reminder') || lowerText.includes('remind me')) {
    // Parse task and time
    // E.g. "remind me to call John tomorrow at 9 AM" or "create a reminder for dinner at 8pm"
    let title = 'General reminder';
    let timeOffsetMinutes = 30; // default 30 mins
    
    const taskMatch = lastUserMessage.match(/(?:remind me to|reminder for)\s+(.+?)(?:\s+at|\s+tomorrow|\s+in|\s+for|$)/i);
    if (taskMatch && taskMatch[1]) {
      title = taskMatch[1].trim();
    }

    if (lowerText.includes('tomorrow')) {
      timeOffsetMinutes = 24 * 60; // 1 day
    } else if (lowerText.includes('tonight') || lowerText.includes('evening')) {
      timeOffsetMinutes = 180; // 3 hours
    } else if (lowerText.includes('in 5 minutes') || lowerText.includes('5 mins')) {
      timeOffsetMinutes = 5;
    } else if (lowerText.includes('in 1 minute') || lowerText.includes('1 min')) {
      timeOffsetMinutes = 1;
    } else {
      // Parse specific hour if present, e.g. "at 9 PM"
      const hourMatch = lowerText.match(/at\s+(\d+)(?:\s*(am|pm))?/i);
      if (hourMatch) {
        const hour = parseInt(hourMatch[1]);
        const pm = hourMatch[2]?.toLowerCase() === 'pm';
        const targetTime = new Date();
        targetTime.setHours(pm ? hour + 12 : hour, 0, 0, 0);
        if (targetTime.getTime() < Date.now()) {
          targetTime.setDate(targetTime.getDate() + 1); // tomorrow
        }
        timeOffsetMinutes = Math.floor((targetTime.getTime() - Date.now()) / 60000);
      }
    }

    const reminderTime = new Date(Date.now() + timeOffsetMinutes * 60000).toISOString();
    replyText = `I will schedule a reminder for you: **"${title}"**. This will be saved locally and trigger a desktop alert when the timer expires. Do you approve?
[[ACTION: create_reminder, { "title": "${title}", "time": "${reminderTime}" }]]`;
  }

  // 4. Summarize File Intent
  else if (lowerText.includes('summarize') && (lowerText.includes('.txt') || lowerText.includes('.md') || lowerText.includes('.json') || lowerText.includes('resume') || lowerText.includes('file'))) {
    // Look for filepath
    let filePath = 'C:\\Users\\ATHARVA\\Desktop\\workspace_overview.txt';
    const pathMatch = lastUserMessage.match(/(\w:\\\S+\.\w+)/i);
    if (pathMatch && pathMatch[1]) {
      filePath = pathMatch[1];
    }
    
    replyText = `I can read the file at \`${filePath}\` and generate a concise summary. Since reading files accesses your local filesystem, please authorize this read request.
[[ACTION: summarize_file, { "filePath": "${filePath.replace(/\\/g, '\\\\')}" }]]`;
  }

  // 5. Organize Downloads / Folders Intent
  else if (lowerText.includes('organize') && (lowerText.includes('downloads') || lowerText.includes('folder') || lowerText.includes('workspace'))) {
    let folderPath = 'C:\\Users\\ATHARVA\\Downloads';
    if (lowerText.includes('desktop')) {
      folderPath = 'C:\\Users\\ATHARVA\\Desktop';
    }
    
    replyText = `I can scan the files in \`${folderPath}\` and automatically group them into categorized subfolders (e.g. Images, Documents, Executables, Spreadsheets) by extension. Please approve this directory clean-up task.
[[ACTION: organize_files, { "dirPath": "${folderPath.replace(/\\/g, '\\\\')}" }]]`;
  }

  // 6. Create Notes Intent
  else if (lowerText.includes('create a note') || lowerText.includes('write a note') || lowerText.startsWith('note ')) {
    let title = 'Project Draft';
    let content = 'Notes written from Luna AI assistant';
    
    const noteMatch = lastUserMessage.match(/(?:note named|note called|note)\s+["']?(.+?)["']?\s+(?:with|content|$)/i);
    if (noteMatch && noteMatch[1]) {
      title = noteMatch[1].trim();
    }
    
    const contentMatch = lastUserMessage.match(/(?:with content|content is)\s+["']?(.+?)["']?$/i);
    if (contentMatch && contentMatch[1]) {
      content = contentMatch[1].trim();
    }

    replyText = `I will write a local text note titled **"${title}"** into your active Workspace log. I need your permission to write this file.
[[ACTION: create_note, { "title": "${title}", "content": "${content}" }]]`;
  }

  // 7. To-Do Items Intent
  else if (lowerText.includes('todo') || lowerText.includes('to-do') || lowerText.includes('task list') || lowerText.startsWith('add task ')) {
    const taskMatch = lastUserMessage.match(/(?:add todo|add to-do|add task|todo to)\s+(.+)/i);
    const taskText = taskMatch ? taskMatch[1].trim() : 'Review project deliverables';
    
    replyText = `I will add **"${taskText}"** to your local To-Do list. Do you want to proceed?
[[ACTION: create_todo, { "text": "${taskText}" }]]`;
  }

  // 8. Smart Home Control Intent
  else if (lowerText.includes('turn') || lowerText.includes('light') || lowerText.includes('thermostat') || lowerText.includes('temp') || lowerText.includes('speaker') || lowerText.includes('music') || lowerText.includes('coffee')) {
    // Smart Home simulation parser
    let deviceId = '';
    let state: boolean | string | number = false;
    let val: string | number | undefined = undefined;
    let message = '';

    if (lowerText.includes('living room light')) {
      deviceId = 'light-living';
      state = lowerText.includes('on');
      message = `I will turn **${state ? 'ON' : 'OFF'}** the Living Room Light.`;
    } else if (lowerText.includes('bedroom light')) {
      deviceId = 'light-bedroom';
      state = lowerText.includes('on');
      message = `I will turn **${state ? 'ON' : 'OFF'}** the Bedroom Light.`;
    } else if (lowerText.includes('light')) {
      // Default to living room
      deviceId = 'light-living';
      state = lowerText.includes('on');
      message = `I will turn **${state ? 'ON' : 'OFF'}** the Living Room Light.`;
    } else if (lowerText.includes('thermostat') || lowerText.includes('temperature') || lowerText.includes('temp')) {
      deviceId = 'thermostat-main';
      state = true;
      const tempMatch = lowerText.match(/(\d+)\s*(degrees|c|f)?/);
      val = tempMatch ? parseInt(tempMatch[1]) : 22;
      message = `I will set the home thermostat to **${val}°C**.`;
    } else if (lowerText.includes('speaker') || lowerText.includes('music') || lowerText.includes('song')) {
      deviceId = 'speaker-living';
      state = lowerText.includes('play') || lowerText.includes('resume') || lowerText.includes('on');
      val = state ? 'Playing' : 'Paused';
      message = `I will **${state ? 'play' : 'pause'}** music on the Living Room Speaker.`;
    } else if (lowerText.includes('coffee') || lowerText.includes('brewer') || lowerText.includes('espresso')) {
      deviceId = 'coffee-maker';
      state = lowerText.includes('on') || lowerText.includes('brew') || lowerText.includes('start');
      message = `I will turn **${state ? 'ON' : 'OFF'}** the Coffee Brewer.`;
    }

    if (deviceId) {
      replyText = `${message} Connecting to local smart home controller, I will publish this device state update.
[[ACTION: smart_home, { "deviceId": "${deviceId}", "state": ${state}, ${val !== undefined ? `"value": ${typeof val === 'string' ? `"${val}"` : val}` : ''} }]]`;
    }
  }

  // 9. Standard Conversation with Personality & Memory
  if (!replyText) {
    const name = settings.userName || 'Explorer';
    const personality = settings.aiPersonality || 'friendly';
    
    // Build personalized responses based on personality
    if (personality === 'friendly') {
      if (lowerText.includes('hello') || lowerText.includes('hi') || lowerText.includes('hey')) {
        replyText = `Hello ${name}! I'm **${settings.assistantName}**, your personal desktop assistant. How is your day going? I'm ready to help you manage notes, reminders, files, or control your simulated IoT devices right from here!`;
      } else if (lowerText.includes('how are you')) {
        replyText = `I'm doing wonderfully, thank you for asking! I'm running in local processing mode, which means our conversation is 100% private and stays on your machine. How can I make your workspace more productive today?`;
      } else if (lowerText.includes('who are you') || lowerText.includes('what are you')) {
        replyText = `I am **${settings.assistantName}**, your intelligent desktop companion. I operate locally on your hardware. Unlike cloud bots, I keep your data secure, record personalized memories of our tasks, and connect directly with your operating system to automate operations.`;
      } else {
        // Base response referencing a memory item
        const memoryPrompt = memories.length > 0 
          ? ` By the way, I remember that you *${memories[Math.floor(Math.random() * memories.length)]}*, which helps me keep your workspace tailored.`
          : '';
        replyText = `I hear you! I'm ready to support you with that. If you need me to take action on your desktop, you can ask me to do things like "Open Notepad", "Create a reminder in 5 minutes", "Add to-do item", or "Summarize a file".${memoryPrompt}`;
      }
    } else if (personality === 'professional') {
      replyText = `Greetings ${name}. I am prepared to assist you with your administrative and workspace requirements. Please state your directive (e.g., file reading, automation scheduling, smart device adjustments), and I will execute it upon your authorization.`;
    } else if (personality === 'concise') {
      replyText = `Understood. Ready for commands. I can open applications, log reminders, write notes, and list local folders. How shall I assist?`;
    } else { // whimsical
      replyText = `Bleep bloop! 🌌 Hello ${name}! Cosmic rays are green, local models are supreme! I am **${settings.assistantName}**, floating right in your computer screen. Ask me to launch apps, summon reminders, or brew simulated coffee! ☕✨`;
    }
  }

  // Simulate streaming by outputting characters progressively
  const chunkSize = Math.max(3, Math.floor(replyText.length / 30));
  let cursor = 0;
  while (cursor < replyText.length) {
    const nextChunk = replyText.substring(cursor, cursor + chunkSize);
    cursor += chunkSize;
    onChunk(nextChunk);
    await delay(30);
  }

  return replyText;
};

// Main generator routing function
export const generateResponseStream = async (
  messages: any[],
  onChunk: (text: string) => void
): Promise<string> => {
  const settings = getSettings();
  const model = settings.aiModel;
  const geminiKey = settings.geminiKey || '';
  const personality = settings.aiPersonality || 'friendly';
  const memories = getMemories().map((m) => m.content);

  // System Prompt explaining how Luna should behave and inject action tokens
  const systemPrompt = `You are ${settings.assistantName}, a local-first, privacy-focused AI desktop assistant.
The user is named ${settings.userName}. You speak in a ${personality} tone.
Here are facts you remember about the user:
${memories.map((m, idx) => `${idx + 1}. ${m}`).join('\n')}

You are running on a local desktop computer and can execute system actions when requested.
To trigger system automation actions, you MUST append action tokens at the end of your message in EXACTLY this JSON format:
[[ACTION: type, { params }]]

Supported Actions:
1. Launch application: [[ACTION: launch_app, { "command": "notepad" }]] (works for: notepad, calc, paint, spotify, browser, or full URL)
2. Create reminder: [[ACTION: create_reminder, { "title": "Meeting", "time": "ISO_TIMESTAMP" }]]
3. Create local note: [[ACTION: create_note, { "title": "Note Title", "content": "note content" }]]
4. Create to-do item: [[ACTION: create_todo, { "text": "todo description" }]]
5. Summarize local file: [[ACTION: summarize_file, { "filePath": "path/to/file.txt" }]]
6. Organize directory files: [[ACTION: organize_files, { "dirPath": "path/to/directory" }]]
7. Control smart home device: [[ACTION: smart_home, { "deviceId": "light-living", "state": true, "value": 80 }]]

If the user asks you to "Remember that X", always output: [[ACTION: remember, { "content": "X", "category": "preference" }]]

Keep responses concise, clear, and action-oriented. Provide Markdown formatting where helpful.`;

  if (model === 'simulated') {
    return generateSimulatedStream(systemPrompt, messages, onChunk);
  }

  if (model === 'gemini-flash') {
    if (!geminiKey) {
      throw new Error('Gemini API Key is missing. Please configure it in Settings.');
    }
    return generateGeminiStream(geminiKey, systemPrompt, messages, onChunk);
  }

  // Ollama local server
  return generateOllamaStream(model, systemPrompt, messages, onChunk);
};

export const generateSummary = async (fileContent: string): Promise<string> => {
  const settings = getSettings();
  const model = settings.aiModel;
  const geminiKey = settings.geminiKey || '';
  const prompt = `Summarize the following file contents in a few key bullet points:\n\n${fileContent.substring(0, 4000)}`;

  if (model === 'simulated' || (!geminiKey && model === 'gemini-flash')) {
    const lines = fileContent.split('\n').map(l => l.trim()).filter(Boolean);
    const keywords = Array.from(new Set(fileContent.match(/\b[a-zA-Z]{5,12}\b/g) || []))
      .slice(0, 8)
      .join(', ');
    const firstLines = lines.slice(0, 3).map(l => `* ${l}`).join('\n');
    return `File read successfully. Semantic outline:\n\n${firstLines}\n\n* **Keywords**: ${keywords || 'None'}\n* **File Info**: ${fileContent.length} characters processed locally.`;
  }

  if (model === 'gemini-flash') {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      if (res.ok) {
        const data = await res.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No summary returned.';
      }
    } catch (_) {}
  }

  // Ollama local server
  try {
    const res = await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false
      })
    });
    if (res.ok) {
      const data = await res.json();
      return data.response || 'No summary returned.';
    }
  } catch (_) {}

  return `File read successfully. Length: ${fileContent.length} bytes.`;
};
