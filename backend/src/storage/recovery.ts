import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { sha256Hex } from "../xrpl/identity";

const RECORDS_PATH = path.resolve(process.cwd(), "data", "recovery.json");
const CHALLENGES_PATH = path.resolve(process.cwd(), "data", "recovery_challenges.json");
const CHALLENGE_TTL_SECONDS = 10 * 60;

type StoredCredential = {
  id: string;
  uri: string;
  hash: string;
};

export type RecoveryRecord = {
  refugeeIdHash: string;
  subject: string;
  createdAt: string;
  domainValue: string;
  credential: StoredCredential;
  lastRecoveredAt?: string;
  recoveredTo?: string;
};

type RecoveryChallenge = {
  id: string;
  refugeeIdHash: string;
  createdAt: string;
  expiresAt: string;
};

function isHex64(value: string) {
  return /^[A-Fa-f0-9]{64}$/.test(value);
}

export function normalizeRefugeeId(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("Recovery ID is required");
  }
  return isHex64(trimmed) ? trimmed.toUpperCase() : sha256Hex(trimmed).toUpperCase();
}

async function readStore<T>(filePath: string) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return {} as T;
  }
}

async function writeStore<T>(filePath: string, data: T) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

export async function registerRecovery(record: RecoveryRecord) {
  const data = await readStore<Record<string, RecoveryRecord>>(RECORDS_PATH);
  data[record.refugeeIdHash] = record;
  await writeStore(RECORDS_PATH, data);
}

export async function getRecoveryRecord(refugeeIdHash: string) {
  const data = await readStore<Record<string, RecoveryRecord>>(RECORDS_PATH);
  return data[refugeeIdHash] ?? null;
}

export async function updateRecoveryRecord(record: RecoveryRecord) {
  await registerRecovery(record);
}

export async function createRecoveryChallenge(refugeeIdHash: string) {
  const data = await readStore<Record<string, RecoveryChallenge>>(CHALLENGES_PATH);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_SECONDS * 1000);
  const challenge: RecoveryChallenge = {
    id: randomUUID(),
    refugeeIdHash,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
  data[challenge.id] = challenge;
  await writeStore(CHALLENGES_PATH, data);
  return challenge;
}

export async function consumeRecoveryChallenge(challengeId: string) {
  const data = await readStore<Record<string, RecoveryChallenge>>(CHALLENGES_PATH);
  const challenge = data[challengeId];
  if (!challenge) {
    throw new Error("Recovery challenge not found");
  }
  const expiresAt = new Date(challenge.expiresAt).getTime();
  if (Date.now() > expiresAt) {
    delete data[challengeId];
    await writeStore(CHALLENGES_PATH, data);
    throw new Error("Recovery challenge expired");
  }
  delete data[challengeId];
  await writeStore(CHALLENGES_PATH, data);
  return challenge;
}
