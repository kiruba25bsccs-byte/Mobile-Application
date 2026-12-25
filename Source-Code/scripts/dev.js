const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT, 'backend');
const FRONTEND_DIR = path.join(ROOT, 'frontend');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const children = [];

function startService(name, cwd, args) {
  console.log(`[${name}] Starting in ${cwd}...`);
  const child = spawn(npmCmd, args, {
    cwd,
    stdio: 'pipe',
    shell: isWin,
    env: { ...process.env },
  });

  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) console.log(`[${name}] ${line}`);
    }
  });

  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) console.error(`[${name}] ${line}`);
    }
  });

  child.on('error', (err) => {
    console.error(`[${name}] Failed to start: ${err.message}`);
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      console.log(`[${name}] Stopped (signal ${signal}).`);
    } else if (code !== 0) {
      console.error(`[${name}] Exited with error code ${code}.`);
    } else {
      console.log(`[${name}] Exited cleanly.`);
    }
  });

  children.push(child);
  return child;
}

function shutdown() {
  console.log('\nStopping LectureLens backend and frontend...');
  for (const child of children) {
    if (!child.killed) {
      try {
        if (isWin && child.pid) {
          spawn('taskkill', ['/pid', String(child.pid), '/f', '/t'], {
            stdio: 'ignore',
          });
        } else {
          child.kill('SIGTERM');
        }
      } catch {
        // Ignore shutdown errors
      }
    }
  }
  setTimeout(() => process.exit(0), 500);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('===============================================');
console.log('  LectureLens Full-Stack Development Server');
console.log('  Backend : http://localhost:5000');
console.log('  Frontend: http://localhost:8081');
console.log('  Press Ctrl+C to stop both services.');
console.log('===============================================\n');

startService('backend', BACKEND_DIR, ['start']);
startService('frontend', FRONTEND_DIR, ['run', 'web']);
