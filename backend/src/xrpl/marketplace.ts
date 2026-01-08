import type { OfferCreate } from "xrpl";
import { Wallet, xrpToDrops } from "xrpl";
import { normalizeCurrency } from "./currency";
import { submitTx } from "./client";

export async function createIssuedTokenOffer(params: {
  seed: string;
  currency: string;
  issuer: string;
  amount: string;
  priceXrp: string;
}) {
  const wallet = Wallet.fromSeed(params.seed);
  const currency = normalizeCurrency(params.currency);
  const tx: OfferCreate = {
    TransactionType: "OfferCreate",
    Account: wallet.address,
    TakerPays: {
      currency,
      issuer: params.issuer,
      value: params.amount,
    },
    TakerGets: xrpToDrops(params.priceXrp),
  };
  const result = await submitTx(tx, wallet);
  return { result, account: wallet.address };
}
