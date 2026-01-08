import { createHash } from "crypto";
import type { AccountSet } from "xrpl";
import { Wallet } from "xrpl";
import { submitTx } from "./client";
import { saveCredential } from "../storage/credentials";
import { registerRecovery } from "../storage/recovery";

function isHex64(value: string) {
  return /^[A-Fa-f0-9]{64}$/.test(value);
}

export function sha256Hex(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function toDomainHex(value: string) {
  if (!/^[\x20-\x7E]*$/.test(value)) {
    throw new Error("Domain value must be ASCII");
  }

  if (Buffer.byteLength(value, "ascii") > 256) {
    throw new Error("Domain value too long for AccountSet");
  }

  const hex = Buffer.from(value, "ascii").toString("hex");
  return hex;
}

export async function issueIdentity(params: {
  subjectSeed: string;
  refugeeId: string;
  credential: Record<string, unknown>;
  issuer?: string;
}) {
  const subjectWallet = Wallet.fromSeed(params.subjectSeed);
  const refugeeIdHash = isHex64(params.refugeeId)
    ? params.refugeeId.toUpperCase()
    : sha256Hex(params.refugeeId).toUpperCase();

  const stored = await saveCredential({
    subject: subjectWallet.address,
    issuer: params.issuer ?? "ngo-demo",
    credential: params.credential,
  });

  const domainValue = JSON.stringify({
    cred: stored.uri,
    hash: stored.hash,
    rid: refugeeIdHash,
  });

  const tx = {
    TransactionType: "AccountSet",
    Account: subjectWallet.address,
    Domain: toDomainHex(domainValue),
  } satisfies AccountSet;

  const result = await submitTx(tx, subjectWallet);
  await registerRecovery({
    refugeeIdHash,
    subject: subjectWallet.address,
    createdAt: new Date().toISOString(),
    domainValue,
    credential: stored,
  });

  return {
    result,
    subject: subjectWallet.address,
    refugeeIdHash,
    domainValue,
    credential: stored,
  };
}
