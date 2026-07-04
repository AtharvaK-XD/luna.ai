const { spawn, execSync } = require('child_process');
const path = require('path');

console.log('Compiling Electron main process TypeScript...');
try {
  execSync('npx tsc -p tsconfig.main.json', { stdio: 'inherit' });
} catch (e) {
  console.error('Failed to compile main process TS:', e);
}

console.log('Starting Vite development server...');
const viteProcess = spawn('npx', ['vite', '--port', '5173', '--strictPort'], {
  shell: true,
  stdio: 'pipe',
  cwd: path.resolve(__dirname, '..')
});

let electronStarted = false;

// We also monitor stdout to wait for Vite's server to print its local URL
viteProcess.stdout.on('data', (data) => {
  const output = data.toString();
  console.log('[Vite]', output.trim());
  
  if ((output.includes('5173') || output.includes('localhost')) && !electronStarted) {
    electronStarted = true;
    console.log('Vite server is ready! Launching Electron...');
    
    // Give it a brief split-second to ensure socket binding is complete
    setTimeout(() => {
      const env = { ...process.env, LUNA_DEV_URL: 'http://localhost:5173' };
      const electronProcess = spawn('npx', ['electron', '.'], {
        shell: true,
        stdio: 'inherit',
        env
      });
      
      electronProcess.on('close', () => {
        console.log('Electron window closed. Shutting down dev servers...');
        viteProcess.kill();
        process.exit(0);
      });
    }, 500);
  }
});

viteProcess.stderr.on('data', (data) => {
  console.error('[Vite Error]', data.toString().trim());
});

process.on('SIGINT', () => {
  viteProcess.kill();
  process.exit(0);
});
