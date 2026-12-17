import fs from 'node:fs';
import path from 'node:path';
import { MongoClient } from 'mongodb';

let client = null;
let db = null;
const state = {
  configured: false,
  status: 'not-configured',
  dbName: '',
  error: '',
  hydratedCount: 0,
  lastSyncAt: '',
};

export function loadDotEnv(rootDir) {
  try {
    const envPath = path.join(rootDir, '.env');
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!globalThis.process.env[key]) globalThis.process.env[key] = val;
    }
  } catch { /* non-fatal */ }
}

export function getMongoStatus() {
  return { ...state };
}

function classifyPath(dataDir, filePath) {
  const absData = path.resolve(dataDir);
  const absFile = path.resolve(filePath);
  const rel = path.relative(absData, absFile);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const parts = rel.split(path.sep);
  if (parts.length === 1 && (parts[0] === 'meta.json' || parts[0] === 'local-prefs.json')) {
    return { kind: 'meta', key: parts[0] };
  }
  if (parts.length === 2 && parts[1].endsWith('.json')) {
    return { kind: 'record', dir: parts[0], file: parts[1], id: `${parts[0]}/${parts[1]}` };
  }
  return null;
}

export async function initMongoAndHydrate(dataDir, dirs = []) {
  const env = globalThis.process?.env || {};
  const uri = String(env.MONGO_URI || env.MONGODB_URI || '').trim();
  if (!uri) {
    state.configured = false;
    state.status = 'not-configured';
    return state;
  }
  state.configured = true;
  state.status = 'connecting';
  try {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
    await client.connect();
    db = client.db();
    state.dbName = db.databaseName || '';
    state.status = 'connected';
    state.error = '';

    const recordsCol = db.collection('erp_records');
    const metaCol = db.collection('erp_meta');
    const allowedDirs = new Set(dirs);

    const [docs, metaDocs] = await Promise.all([
      recordsCol.find({}).toArray(),
      metaCol.find({}).toArray(),
    ]);

    let restored = 0;
    for (const d of docs) {
      if (!d?.dir || !d?.file || !allowedDirs.has(d.dir) || !d.data) continue;
      const targetDir = path.join(dataDir, d.dir);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, d.file), JSON.stringify(d.data, null, 2), 'utf-8');
      restored += 1;
    }

    for (const m of metaDocs) {
      if (!m?._id || !m.data) continue;
      if (m._id === 'meta.json' || m._id === 'local-prefs.json') {
        fs.writeFileSync(path.join(dataDir, m._id), JSON.stringify(m.data, null, 2), 'utf-8');
        restored += 1;
      }
    }

    // If MongoDB is fresh/empty, upload existing local files once as initial seed
    if (docs.length === 0 && metaDocs.length === 0) {
      const bulkRecords = [];
      for (const dirName of dirs) {
        const dirPath = path.join(dataDir, dirName);
        if (!fs.existsSync(dirPath)) continue;
        for (const f of fs.readdirSync(dirPath)) {
          if (!f.endsWith('.json')) continue;
          try {
            const parsed = JSON.parse(fs.readFileSync(path.join(dirPath, f), 'utf-8'));
            bulkRecords.push({ _id: `${dirName}/${f}`, dir: dirName, file: f, data: parsed, updatedAt: new Date().toISOString() });
          } catch { /* skip unreadable */ }
        }
      }
      if (bulkRecords.length) {
        await recordsCol.insertMany(bulkRecords, { ordered: false }).catch(() => {});
      }
      for (const metaFile of ['meta.json', 'local-prefs.json']) {
        const fp = path.join(dataDir, metaFile);
        if (!fs.existsSync(fp)) continue;
        try {
          const parsed = JSON.parse(fs.readFileSync(fp, 'utf-8'));
          await metaCol.updateOne(
            { _id: metaFile },
            { $set: { data: parsed, updatedAt: new Date().toISOString() } },
            { upsert: true }
          );
        } catch { /* skip */ }
      }
    }

    state.hydratedCount = restored;
    state.lastSyncAt = new Date().toISOString();
    console.log(`  MongoDB Atlas connected (db: ${state.dbName}, hydrated: ${restored} docs)`);
  } catch (err) {
    state.status = 'error';
    state.error = err?.message || 'MongoDB connection failed';
    db = null;
    console.warn(`  MongoDB connection warning (falling back to local disk): ${state.error}`);
  }
  return state;
}

export function syncWriteToMongo(dataDir, filePath, data) {
  if (!db) return;
  const info = classifyPath(dataDir, filePath);
  if (!info) return;
  const now = new Date().toISOString();
  if (info.kind === 'meta') {
    db.collection('erp_meta')
      .updateOne({ _id: info.key }, { $set: { data, updatedAt: now } }, { upsert: true })
      .then(() => { state.lastSyncAt = now; })
      .catch((err) => { state.error = err?.message || state.error; });
    return;
  }
  if (info.kind === 'record') {
    db.collection('erp_records')
      .updateOne({ _id: info.id }, { $set: { dir: info.dir, file: info.file, data, updatedAt: now } }, { upsert: true })
      .then(() => { state.lastSyncAt = now; })
      .catch((err) => { state.error = err?.message || state.error; });
  }
}

export function syncDeleteFromMongo(dataDir, filePath) {
  if (!db) return;
  const info = classifyPath(dataDir, filePath);
  if (!info || info.kind !== 'record') return;
  const now = new Date().toISOString();
  db.collection('erp_records')
    .deleteOne({ _id: info.id })
    .then(() => { state.lastSyncAt = now; })
    .catch((err) => { state.error = err?.message || state.error; });
}

