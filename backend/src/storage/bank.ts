import { createHash, randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

const DATA_PATH = path.resolve(process.cwd(), "data", "bank-links.json");

export type BankLink = {
  id: string;
  owner: string;
  bankName: string;
  accountId: string;
  balanceUsd: number;
  verifiedAt: string;
  hash: string;
  status: "linked" | "converted" | "redeemed";
  convertedXrp?: string;
  conversionTx?: string | null;
  proofNftId?: string | null;
  proofTx?: string | null;
  redeemedAt?: string;
  redeemTx?: string | null;
};

type BankStore = {
  links: Record<string, BankLink>;
};

async function readStore(): Promise<BankStore> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    return JSON.parse(raw) as BankStore;
  } catch {
    return { links: {} };
  }
}

async function writeStore(data: BankStore) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}

export async function createBankLink(params: {
  owner: string;
  bankName: string;
  accountId: string;
  balanceUsd: number;
}) {
  const id = randomUUID();
  const verifiedAt = new Date().toISOString();
  const payload = {
    owner: params.owner,
    bankName: params.bankName,
    accountId: params.accountId,
    balanceUsd: params.balanceUsd,
    verifiedAt,
  };
  const hash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");

  const link: BankLink = {
    id,
    ...payload,
    hash,
    status: "linked",
  };

  const store = await readStore();
  store.links[id] = link;
  await writeStore(store);
  return link;
}

export async function getBankLinkByOwner(owner: string) {
  const store = await readStore();
  return Object.values(store.links).find((link) => link.owner === owner) ?? null;
}

export async function getBankLinkById(id: string) {
  const store = await readStore();
  return store.links[id] ?? null;
}

export async function markBankConverted(
  id: string,
  params: { convertedXrp: string; conversionTx?: string | null; proofNftId?: string | null; proofTx?: string | null }
) {
  const store = await readStore();
  const link = store.links[id];
  if (!link) {
    throw new Error("Bank link not found");
  }
  store.links[id] = {
    ...link,
    status: "converted",
    convertedXrp: params.convertedXrp,
    conversionTx: params.conversionTx ?? null,
    proofNftId: params.proofNftId ?? null,
    proofTx: params.proofTx ?? null,
  };
  await writeStore(store);
  return store.links[id];
}

export async function markBankRedeemed(id: string, params: { redeemTx?: string | null }) {
  const store = await readStore();
  const link = store.links[id];
  if (!link) {
    throw new Error("Bank link not found");
  }
  store.links[id] = {
    ...link,
    status: "redeemed",
    redeemedAt: new Date().toISOString(),
    redeemTx: params.redeemTx ?? null,
  };
  await writeStore(store);
  return store.links[id];
}
