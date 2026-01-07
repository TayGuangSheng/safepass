import { Wallet } from "xrpl";
import { getClient } from "./client";
export async function createAndFundWallet() {
    const client = await getClient();
    const funded = await client.fundWallet();
    const seed = funded.wallet.seed;
    if (!seed) {
        throw new Error("Funded wallet missing seed");
    }
    return {
        address: funded.wallet.address,
        seed,
        balance: String(funded.balance),
    };
}
export function walletFromSeed(seed) {
    return Wallet.fromSeed(seed);
}
