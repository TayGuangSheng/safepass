import type { Payment, TrustSet } from "xrpl";
import { Wallet } from "xrpl";
import { submitTx } from "./client";
import { normalizeCurrency } from "./currency";

export async function createTrustline(params: {
  seed: string;
  issuer: string;
  currency: string;
  limit: string;
}) {
  const wallet = Wallet.fromSeed(params.seed);
  const currency = normalizeCurrency(params.currency);
  const tx: TrustSet = {
    TransactionType: "TrustSet",
    Account: wallet.address,
    LimitAmount: {
      currency,
      issuer: params.issuer,
      value: params.limit,
    },
  };

  const result = await submitTx(tx, wallet);
  return { result, account: wallet.address };
}

export async function issueToken(params: {
  issuerSeed: string;
  destination: string;
  currency: string;
  amount: string;
}) {
  const issuerWallet = Wallet.fromSeed(params.issuerSeed);
  const currency = normalizeCurrency(params.currency);
  const tx: Payment = {
    TransactionType: "Payment",
    Account: issuerWallet.address,
    Destination: params.destination,
    Amount: {
      currency,
      issuer: issuerWallet.address,
      value: params.amount,
    },
  };

  const result = await submitTx(tx, issuerWallet);
  return { result, issuer: issuerWallet.address };
}

export async function sendIssuedToken(params: {
  seed: string;
  destination: string;
  currency: string;
  issuer: string;
  amount: string;
}) {
  const senderWallet = Wallet.fromSeed(params.seed);
  const currency = normalizeCurrency(params.currency);
  const tx: Payment = {
    TransactionType: "Payment",
    Account: senderWallet.address,
    Destination: params.destination,
    Amount: {
      currency,
      issuer: params.issuer,
      value: params.amount,
    },
  };

  const result = await submitTx(tx, senderWallet);
  return { result, account: senderWallet.address };
}
