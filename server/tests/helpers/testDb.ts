import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { EventModel } from '../../src/models/Event.js';

function buildIsolatedUri(baseUri: string): string {
  const parsed = new URL(baseUri);
  const baseDb = parsed.pathname.replace(/^\/+/, '') || 'flowlens_test';
  const suffix = randomUUID().replace(/-/g, '').slice(0, 12);
  parsed.pathname = `/${baseDb}_${suffix}`;
  return parsed.toString();
}

export interface TestDbHandle {
  uri: string;
  stop: () => Promise<void>;
}

const WINDOWS_MONGOD_PATHS = [
  'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
];

function findLocalMongodBinary(): string | null {
  for (const candidate of WINDOWS_MONGOD_PATHS) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        server.close();
        reject(new Error('Could not allocate free port'));
        return;
      }
      const { port } = addr;
      server.close(() => resolve(port));
    });
  });
}

function waitForPort(port: number, timeoutMs = 15_000): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const socket = net.connect(port, '127.0.0.1', () => {
        socket.destroy();
        resolve();
      });
      socket.on('error', () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`Timed out waiting for mongod on port ${port}`));
          return;
        }
        setTimeout(check, 150);
      });
    };
    check();
  });
}

export async function startTestDatabase(): Promise<TestDbHandle> {
  if (process.env.TEST_MONGODB_URI) {
    const isolatedUri = buildIsolatedUri(process.env.TEST_MONGODB_URI);
    await connectDatabase(isolatedUri);
    await EventModel.createIndexes();
    return {
      uri: isolatedUri,
      stop: async () => {
        if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
          await mongoose.connection.dropDatabase();
        }
        await disconnectDatabase();
      },
    };
  }

  const localBinary = findLocalMongodBinary();
  if (localBinary) {
    const port = await getFreePort();
    const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowlens-test-mongo-'));
    const child: ChildProcess = spawn(
      localBinary,
      ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1'],
      { stdio: 'ignore' }
    );

    await waitForPort(port);
    const uri = `mongodb://127.0.0.1:${port}/flowlens_test`;
    await connectDatabase(uri);
    await EventModel.createIndexes();

    return {
      uri,
      stop: async () => {
        await disconnectDatabase();
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 2000);
          child.once('close', () => {
            clearTimeout(timer);
            resolve();
          });
          child.kill();
        });
        try {
          fs.rmSync(dbDir, {
            recursive: true,
            force: true,
            maxRetries: 6,
            retryDelay: 100,
          });
        } catch {
          // Best-effort temp directory cleanup on Windows
        }
      },
    };
  }

  const memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await connectDatabase(uri);
  await EventModel.createIndexes();

  return {
    uri,
    stop: async () => {
      await disconnectDatabase();
      await memoryServer.stop();
    },
  };
}

