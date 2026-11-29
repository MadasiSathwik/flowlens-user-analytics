import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

const apiPort = process.env.E2E_API_PORT || '4010';
const clientPort = process.env.E2E_CLIENT_PORT || '5179';

const WINDOWS_MONGOD_PATHS = [
  'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
];

function findMongod() {
  for (const p of WINDOWS_MONGOD_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  return 'mongod';
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close();
        reject(new Error('No free port'));
        return;
      }
      const { port } = addr;
      srv.close(() => resolve(port));
    });
  });
}

function waitForPort(port, timeoutMs = 20_000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const sock = net.connect(port, '127.0.0.1', () => {
        sock.destroy();
        resolve();
      });
      sock.on('error', () => {
        sock.destroy();
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`Timeout waiting for port ${port}`));
          return;
        }
        setTimeout(probe, 200);
      });
    };
    probe();
  });
}

const children = [];
let tempDbDir = null;

function cleanup() {
  for (const child of children) {
    try {
      child.kill();
    } catch {
      // ignore
    }
  }
  if (tempDbDir) {
    setTimeout(() => {
      try {
        fs.rmSync(tempDbDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }, 400);
  }
}

process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});

async function main() {
  let mongoUri = process.env.TEST_MONGODB_URI;
  if (!mongoUri) {
    const mongoPort = await getFreePort();
    tempDbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowlens-e2e-mongo-'));
    const mongod = spawn(
      findMongod(),
      ['--dbpath', tempDbDir, '--port', String(mongoPort), '--bind_ip', '127.0.0.1'],
      { stdio: 'ignore' }
    );
    children.push(mongod);
    await waitForPort(mongoPort);
    mongoUri = `mongodb://127.0.0.1:${mongoPort}/flowlens_e2e`;
  }

  const serverEntry = path.join(rootDir, 'server', 'dist', 'server.js');
  const serverProc = spawn(process.execPath, [serverEntry], {
    cwd: path.join(rootDir, 'server'),
    env: {
      ...process.env,
      PORT: apiPort,
      NODE_ENV: 'test',
      MONGODB_URI: mongoUri,
      CORS_ORIGINS: `http://127.0.0.1:${clientPort},http://localhost:${clientPort}`,
      TRACKER_ALLOW_ALL_ORIGINS: 'true',
      LOG_LEVEL: 'silent',
    },
    stdio: 'inherit',
  });
  children.push(serverProc);
  await waitForPort(Number(apiPort));

  const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
  const clientProc = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', clientPort, '--strictPort'],
    {
      cwd: path.join(rootDir, 'client'),
      env: {
        ...process.env,
        VITE_PROXY_TARGET: `http://127.0.0.1:${apiPort}`,
      },
      stdio: 'inherit',
    }
  );
  children.push(clientProc);
  await waitForPort(Number(clientPort));
}

main().catch((err) => {
  console.error(err);
  cleanup();
  process.exit(1);
});

