import type { EscrowCreate, EscrowFinish } from "xrpl";
import { Wallet, xrpToDrops } from "xrpl";
import { getClient } from "./client";

const RIPPLE_EPOCH_SECONDS = 946684800;

function assertUInt32(value: number, label: string) {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new Error(`${label} must be an integer`);
  }
  if (value < 0 || value > 0xffffffff) {
    throw new Error(`${label} out of range for UInt32`);
  }
}

export async function createEscrow(params: {
  seed: string;
  destination: string;
  amountXrp: string;
  finishAfterSeconds: number;
  memo?: Record<string, unknown>;
}) {
  const wallet = Wallet.fromSeed(params.seed);
  const client = await getClient();
  const finishAfterSeconds = Math.trunc(params.finishAfterSeconds);
  if (!Number.isFinite(finishAfterSeconds) || finishAfterSeconds <= 0) {
    throw new Error("finishAfterSeconds must be a positive number");
  }
  const unixSeconds = Math.floor(Date.now() / 1000) + finishAfterSeconds;
  const finishAfter = unixSeconds - RIPPLE_EPOCH_SECONDS;
  assertUInt32(finishAfter, "FinishAfter");

  const tx: EscrowCreate = {
    TransactionType: "EscrowCreate",
    Account: wallet.address,
    Destination: params.destination,
    Amount: xrpToDrops(params.amountXrp),
    FinishAfter: finishAfter,
  };

  if (params.memo) {
    tx.Memos = [
      {
        Memo: {
          MemoData: Buffer.from(JSON.stringify(params.memo), "utf8")
            .toString("hex")
            .toUpperCase(),
        },
      },
    ];
  }

  const prepared = await client.autofill(tx);
  const signed = wallet.sign(prepared);
  const result = await client.submitAndWait(signed.tx_blob);
  const offerSequence = prepared.Sequence ?? null;

  return {
    result,
    account: wallet.address,
    offerSequence,
    finishAfter,
  };
}

export async function finishEscrow(params: {
  seed: string;
  owner: string;
  offerSequence: number;
}) {
  const wallet = Wallet.fromSeed(params.seed);
  const offerSequence = Math.trunc(params.offerSequence);
  assertUInt32(offerSequence, "OfferSequence");
  const tx: EscrowFinish = {
    TransactionType: "EscrowFinish",
    Account: wallet.address,
    Owner: params.owner,
    OfferSequence: offerSequence,
  };

  const client = await getClient();
  const prepared = await client.autofill(tx);
  const signed = wallet.sign(prepared);
  const result = await client.submitAndWait(signed.tx_blob);
  return { result, account: wallet.address };
}
