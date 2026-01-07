import { Wallet } from "xrpl";
import { submitTx } from "./client";
import { normalizeCurrency } from "./currency";
export async function createTrustline(params) {
    const wallet = Wallet.fromSeed(params.seed);
    const currency = normalizeCurrency(params.currency);
    const tx = {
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
export async function issueToken(params) {
    const issuerWallet = Wallet.fromSeed(params.issuerSeed);
    const currency = normalizeCurrency(params.currency);
    const tx = {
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
export async function sendIssuedToken(params) {
    const senderWallet = Wallet.fromSeed(params.seed);
    const currency = normalizeCurrency(params.currency);
    const tx = {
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
