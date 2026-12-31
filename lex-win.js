// lex-win.js — starts the window controller (winctl.py) next to Lex.
// Loaded from main.js with: require('./lex-win.js');
const { app } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

function envv(k, d) {
  for (const dir of ['.lexai', '.hermes']) {
    try {
      const t = fs.readFileSync(path.join(os.homedir(), dir, '.env'), 'utf8');
      const m = t.match(new RegExp('^\\s*(?:export\\s+)?' + k + '\\s*=\\s*(.*)$', 'm'));
      if (m) return m[1].trim().replace(/^["']|["']$/g, '');
    } catch (e) {}
  }
  return process.env[k] || d;
}

function launch(port) {
  const venvPy = path.join(os.homedir(), '.lex', 'venv', 'bin', 'python');
  const py = fs.existsSync(venvPy) ? venvPy : 'python3';
  fs.mkdirSync(path.join(os.homedir(), '.lex'), { recursive: true });
  const log = fs.openSync(path.join(os.homedir(), '.lex', 'winctl.log'), 'a');
  const child = spawn(py, [path.join(__dirname, 'winctl.py'), '--lex-pid', String(process.pid)], {
    detached: true,
    stdio: ['ignore', log, log],
    env: process.env,
  });
  child.unref();
}

function start() {
  if (['0', 'false', 'off'].includes(String(envv('LEX_WIN_ENABLED', '1')).toLowerCase())) return;
  const port = Number(envv('LEX_WIN_PORT', '8672'));
  // If it is already running, just tell it which process is Lex (so Lex's own windows are never moved).
  const body = JSON.stringify({ action: 'set_lex_pid', pid: process.pid });
  const req = http.request(
    { host: '127.0.0.1', port, path: '/win', method: 'POST', timeout: 800,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } },
    (res) => res.resume()
  );
  req.on('error', () => launch(port));
  req.on('timeout', () => req.destroy());
  req.end(body);
}

app.whenReady().then(start);
