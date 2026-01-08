import type { NFTokenCreateOffer, NFTokenMint } from "xrpl";
import { Wallet, getNFTokenID, xrpToDrops } from "xrpl";
import { submitTx } from "./client";

const TRANSFERABLE_FLAG = 8;

function toHex(value: string) {
  return Buffer.from(value, "utf8").toString("hex").toUpperCase();
}

export async function mintNft(params: {
  seed: string;
  uri: string;
  taxon?: number;
  transferable?: boolean;
  memo?: Record<string, unknown>;
}) {
  const wallet = Wallet.fromSeed(params.seed);
  const tx: NFTokenMint = {
    TransactionType: "NFTokenMint",
    Account: wallet.address,
    URI: toHex(params.uri),
    NFTokenTaxon: params.taxon ?? 0,
    Flags: params.transferable ? TRANSFERABLE_FLAG : 0,
  };

  if (params.memo) {
    tx.Memos = [
      {
        Memo: {
          MemoData: toHex(JSON.stringify(params.memo)),
        },
      },
    ];
  }

  const result = await submitTx(tx, wallet);
  const nftId = getNFTokenID(result.result.meta as unknown);

  return {
    result,
    account: wallet.address,
    nftId: nftId ?? null,
  };
}

export async function createNftSellOffer(params: {
  seed: string;
  nftId: string;
  priceXrp: string;
}) {
  const wallet = Wallet.fromSeed(params.seed);
  const tx: NFTokenCreateOffer = {
    TransactionType: "NFTokenCreateOffer",
    Account: wallet.address,
    NFTokenID: params.nftId,
    Amount: xrpToDrops(params.priceXrp),
    Flags: 1, // sell offer
  };

  const result = await submitTx(tx, wallet);
  return { result, account: wallet.address };
}
