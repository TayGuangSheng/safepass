import type { SignerListSet } from "xrpl";
import { Wallet } from "xrpl";
import { submitTx } from "./client";

export async function setFamilySignerList(params: {
  childSeed: string;
  guardianAddress: string;
  childWeight?: number;
  guardianWeight?: number;
  quorum?: number;
}) {
  const childWallet = Wallet.fromSeed(params.childSeed);
  const childWeight = params.childWeight ?? 1;
  const guardianWeight = params.guardianWeight ?? 1;
  const quorum = params.quorum ?? 2;

  const tx: SignerListSet = {
    TransactionType: "SignerListSet",
    Account: childWallet.address,
    SignerQuorum: quorum,
    SignerEntries: [
      {
        SignerEntry: {
          Account: childWallet.address,
          SignerWeight: childWeight,
        },
      },
      {
        SignerEntry: {
          Account: params.guardianAddress,
          SignerWeight: guardianWeight,
        },
      },
    ],
  };

  const result = await submitTx(tx, childWallet);
  return { result, account: childWallet.address };
}
