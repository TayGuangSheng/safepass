import { Client } from "xrpl";
const XRPL_WS_URL = process.env.XRPL_WS_URL ?? "wss://s.devnet.rippletest.net:51233";
let client = null;
export function getNetworkUrl() {
    return XRPL_WS_URL;
}
export async function getClient() {
    if (client && client.isConnected()) {
        return client;
    }
    client = new Client(XRPL_WS_URL);
    await client.connect();
    return client;
}
export async function submitTx(tx, wallet) {
    const activeClient = await getClient();
    const prepared = await activeClient.autofill(tx);
    const signed = wallet.sign(prepared);
    return activeClient.submitAndWait(signed.tx_blob);
}
export async function disconnectClient() {
    if (client && client.isConnected()) {
        await client.disconnect();
    }
}
