import { createHash, randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
const DATA_PATH = path.resolve(process.cwd(), "data", "credentials.json");
async function readStore() {
    try {
        const raw = await fs.readFile(DATA_PATH, "utf8");
        return JSON.parse(raw);
    }
    catch {
        return {};
    }
}
async function writeStore(data) {
    await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
    await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}
export async function saveCredential(params) {
    const id = randomUUID();
    const issuedAt = new Date().toISOString();
    const payload = {
        id,
        subject: params.subject,
        issuer: params.issuer,
        issuedAt,
        credential: params.credential,
    };
    const hash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
    const data = await readStore();
    data[id] = { ...payload, hash };
    await writeStore(data);
    return {
        id,
        uri: `local:credentials/${id}`,
        hash,
    };
}
