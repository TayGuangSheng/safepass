import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { sha256Hex } from "../xrpl/identity";
const RECORDS_PATH = path.resolve(process.cwd(), "data", "recovery.json");
const CHALLENGES_PATH = path.resolve(process.cwd(), "data", "recovery_challenges.json");
const CHALLENGE_TTL_SECONDS = 10 * 60;
function isHex64(value) {
    return /^[A-Fa-f0-9]{64}$/.test(value);
}
export function normalizeRefugeeId(value) {
    const trimmed = value.trim();
    if (!trimmed) {
        throw new Error("Recovery ID is required");
    }
    return isHex64(trimmed) ? trimmed.toUpperCase() : sha256Hex(trimmed).toUpperCase();
}
async function readStore(filePath) {
    try {
        const raw = await fs.readFile(filePath, "utf8");
        return JSON.parse(raw);
    }
    catch {
        return {};
    }
}
async function writeStore(filePath, data) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}
export async function registerRecovery(record) {
    const data = await readStore(RECORDS_PATH);
    data[record.refugeeIdHash] = record;
    await writeStore(RECORDS_PATH, data);
}
export async function getRecoveryRecord(refugeeIdHash) {
    const data = await readStore(RECORDS_PATH);
    return data[refugeeIdHash] ?? null;
}
export async function updateRecoveryRecord(record) {
    await registerRecovery(record);
}
export async function createRecoveryChallenge(refugeeIdHash) {
    const data = await readStore(CHALLENGES_PATH);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_SECONDS * 1000);
    const challenge = {
        id: randomUUID(),
        refugeeIdHash,
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
    };
    data[challenge.id] = challenge;
    await writeStore(CHALLENGES_PATH, data);
    return challenge;
}
export async function consumeRecoveryChallenge(challengeId) {
    const data = await readStore(CHALLENGES_PATH);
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
