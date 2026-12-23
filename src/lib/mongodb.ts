import dns from 'dns';
import { Collection, Db, MongoClient, ObjectId } from 'mongodb';
import { BoardAspectRatio } from '@/types/board';
import { DEFAULT_USER_PREFERENCES, UserPreferences } from '@/types/account';

export { DEFAULT_USER_PREFERENCES, type UserPreferences };

/** All sensitive PII fields are stored AES-256-GCM encrypted at rest */
export interface UserDoc {
  _id?: ObjectId;
  /** Keyed HMAC-SHA256 blind index of lowercase email */
  emailHash: string;
  /** AES-256-GCM encrypted email */
  emailEnc: string;
  /** AES-256-GCM encrypted full name */
  nameEnc: string;
  /** bcryptjs cost-12 salted password hash */
  passwordHash: string;
  /** Encrypted optional profile fields */
  bioEnc?: string;
  companyEnc?: string;
  locationEnc?: string;
  websiteEnc?: string;
  /** AES-256-GCM encrypted JSON UserPreferences */
  preferencesEnc: string;
  plan: 'creator' | 'pro';
  encryptionVersion: 'aes-256-gcm-v1';
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

/** Encrypted Cloud-Saved Board Project */
export interface CloudProjectDoc {
  _id?: ObjectId;
  userId: string;
  /** AES-256-GCM encrypted project display title */
  nameEnc: string;
  aspectRatio: BoardAspectRatio;
  itemCount: number;
  duration: number;
  /** AES-256-GCM encrypted serialized BoardProject JSON */
  payloadEnc: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Security & Audit Events */
export interface SecurityEventDoc {
  _id?: ObjectId;
  userId: string;
  action: 'signup' | 'login' | 'profile_update' | 'password_change' | 'project_saved';
  summary: string;
  createdAt: Date;
}

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var _mongoIndexesReady: boolean | undefined;
}

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in .env.local');
  }
  return uri;
}

/**
 * Converts a `mongodb+srv://` URI into a direct `mongodb://host1,host2,host3/...` URI
 * using DNS-over-HTTPS (Cloudflare / Google) as fallback if local UDP/TCP SRV DNS is blocked.
 */
async function resolveSrvUriViaDoH(srvUri: string): Promise<string> {
  const parsed = new URL(srvUri);
  const host = parsed.hostname;
  const srvName = `_mongodb._tcp.${host}`;

  const queryDoh = async (name: string, type: 'SRV' | 'TXT') => {
    const endpoints = [
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
      `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
    ];
    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          headers: { accept: 'application/dns-json' },
          cache: 'no-store',
        });
        if (!res.ok) continue;
        const json = (await res.json()) as { Answer?: { data: string }[] };
        if (json.Answer && json.Answer.length > 0) {
          return json.Answer.map((a) => a.data);
        }
      } catch {
        // try next DoH provider
      }
    }
    return [] as string[];
  };

  const srvAnswers = await queryDoh(srvName, 'SRV');
  if (srvAnswers.length === 0) {
    throw new Error(`Could not resolve SRV records for ${host}`);
  }

  // SRV record data format: "priority weight port target."
  const hosts = srvAnswers
    .map((line) => {
      const parts = line.trim().split(/\s+/);
      const port = parts[2] || '27017';
      const target = (parts[3] || '').replace(/\.$/, '');
      return target ? `${target}:${port}` : '';
    })
    .filter(Boolean);

  const txtAnswers = await queryDoh(host, 'TXT');
  const params = new URLSearchParams(parsed.search);
  for (const rawTxt of txtAnswers) {
    const cleaned = rawTxt.replace(/^"|"$/g, '');
    for (const pair of cleaned.split('&')) {
      const [k, v] = pair.split('=');
      if (k && v && !params.has(k)) params.set(k, v);
    }
  }
  if (!params.has('tls') && !params.has('ssl')) {
    params.set('tls', 'true');
  }

  const auth = parsed.username
    ? `${encodeURIComponent(decodeURIComponent(parsed.username))}:${encodeURIComponent(decodeURIComponent(parsed.password))}@`
    : '';
  const dbPath = parsed.pathname || '/';
  return `mongodb://${auth}${hosts.join(',')}${dbPath}?${params.toString()}`;
}

async function connectMongoInternal(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (uri.startsWith('mongodb+srv://')) {
    try {
      dns.setServers(['1.1.1.1', '8.8.8.8']);
    } catch {
      // ignore if unsupported in runtime
    }
  }

  try {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    return await client.connect();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (uri.startsWith('mongodb+srv://') && /querySrv|ECONNREFUSED|ETIMEOUT|ENOTFOUND/i.test(msg)) {
      const directUri = await resolveSrvUriViaDoH(uri);
      const fallbackClient = new MongoClient(directUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
      });
      return await fallbackClient.connect();
    }
    throw err;
  }
}

export async function getMongoClient(): Promise<MongoClient> {
  if (!globalThis._mongoClientPromise) {
    globalThis._mongoClientPromise = connectMongoInternal().catch((err) => {
      // Never cache a failed connection promise across requests
      globalThis._mongoClientPromise = undefined;
      throw err;
    });
  }
  return globalThis._mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB || 'tracemotion';
  const db = client.db(dbName);

  if (!globalThis._mongoIndexesReady) {
    globalThis._mongoIndexesReady = true;
    // Create indexes asynchronously on first boot (safe & idempotent)
    await Promise.all([
      db.collection('users').createIndex({ emailHash: 1 }, { unique: true }),
      db.collection('projects').createIndex({ userId: 1, updatedAt: -1 }),
      db.collection('security_events').createIndex({ userId: 1, createdAt: -1 }),
    ]).catch(() => {
      globalThis._mongoIndexesReady = false;
    });
  }

  return db;
}

export async function getUsersCollection(): Promise<Collection<UserDoc>> {
  const db = await getDb();
  return db.collection<UserDoc>('users');
}

export async function getProjectsCollection(): Promise<Collection<CloudProjectDoc>> {
  const db = await getDb();
  return db.collection<CloudProjectDoc>('projects');
}

export async function getSecurityEventsCollection(): Promise<Collection<SecurityEventDoc>> {
  const db = await getDb();
  return db.collection<SecurityEventDoc>('security_events');
}

export async function recordSecurityEvent(
  userId: string,
  action: SecurityEventDoc['action'],
  summary: string
): Promise<void> {
  try {
    const col = await getSecurityEventsCollection();
    await col.insertOne({
      userId,
      action,
      summary,
      createdAt: new Date(),
    });
  } catch {
    // Non-blocking audit log
  }
}
