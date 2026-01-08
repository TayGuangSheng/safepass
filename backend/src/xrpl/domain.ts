import type { AccountSet } from "xrpl";
import { Wallet } from "xrpl";
import { getClient, submitTx } from "./client";

function isAscii(value: string) {
  return /^[\x20-\x7E]*$/.test(value);
}

function toDomainHex(value: string) {
  if (!isAscii(value)) {
    throw new Error("Domain value must be ASCII");
  }
  if (Buffer.byteLength(value, "ascii") > 256) {
    throw new Error("Domain value too long for AccountSet");
  }
  const hex = Buffer.from(value, "ascii").toString("hex").toUpperCase();
  return hex;
}

function buildDomainValue(merged: Record<string, unknown>) {
  const primary = JSON.stringify(merged);
  if (Buffer.byteLength(primary, "ascii") <= 256) {
    return primary;
  }

  const compact: Record<string, unknown> = {};
  if (merged.rid) compact.rid = merged.rid;
  if (merged.hash) compact.hash = merged.hash;
  if (merged.cred) compact.cred = merged.cred;
  if (merged.bank && typeof merged.bank === "object") {
    const bank = merged.bank as Record<string, unknown>;
    compact.bank = {
      id: bank.id,
      hash: bank.hash,
      proof: bank.proofNftId ?? bank.proof,
      status: bank.status,
    };
  }

  const compactValue = JSON.stringify(compact);
  if (Buffer.byteLength(compactValue, "ascii") <= 256) {
    return compactValue;
  }

  const minimal: Record<string, unknown> = {};
  if (merged.rid) minimal.rid = merged.rid;
  if (merged.hash) minimal.hash = merged.hash;
  if (merged.bank && typeof merged.bank === "object") {
    const bank = merged.bank as Record<string, unknown>;
    minimal.bank = bank.id ?? bank.hash;
  }

  return JSON.stringify(minimal);
}

function fromDomainHex(hex?: string | null) {
  if (!hex) return null;
  try {
    const ascii = Buffer.from(hex, "hex").toString("ascii");
    return ascii;
  } catch {
    return null;
  }
}

export async function getAccountDomain(address: string) {
  const client = await getClient();
  const info = await client.request({
    command: "account_info",
    account: address,
    ledger_index: "validated",
  });
  const domainHex = info.result.account_data.Domain as string | undefined;
  const ascii = fromDomainHex(domainHex);
  if (!ascii) return { raw: domainHex ?? null, json: null };
  try {
    return { raw: domainHex ?? null, json: JSON.parse(ascii) as Record<string, unknown> };
  } catch {
    return { raw: domainHex ?? null, json: null };
  }
}

export async function mergeAccountDomain(params: {
  seed: string;
  patch: Record<string, unknown>;
}) {
  const wallet = Wallet.fromSeed(params.seed);
  const existing = await getAccountDomain(wallet.address);
  const base = existing.json ?? {};
  const merged = { ...base, ...params.patch };
  const domainValue = buildDomainValue(merged);
  const tx = {
    TransactionType: "AccountSet",
    Account: wallet.address,
    Domain: toDomainHex(domainValue),
  } satisfies AccountSet;
  const result = await submitTx(tx, wallet);
  return { result, domainValue, domain: merged };
}
