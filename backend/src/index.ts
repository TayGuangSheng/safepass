import express from "express";
import cors from "cors";
import { z } from "zod";
import type { Payment } from "xrpl";
import { Wallet, dropsToXrp, rippleTimeToUnixTime, xrpToDrops } from "xrpl";
import { promises as fs } from "fs";
import path from "path";
import { createAndFundWallet } from "./xrpl/wallet";
import { createTrustline, issueToken, sendIssuedToken } from "./xrpl/tokens";
import { issueIdentity } from "./xrpl/identity";
import { createEscrow, finishEscrow } from "./xrpl/escrow";
import { getClient, getNetworkUrl, submitTx, disconnectClient } from "./xrpl/client";
import { displayCurrency } from "./xrpl/currency";
import { mergeAccountDomain } from "./xrpl/domain";
import { mintNft, createNftSellOffer } from "./xrpl/nft";
import { createIssuedTokenOffer } from "./xrpl/marketplace";
import { setFamilySignerList } from "./xrpl/multisig";
import {
  addFamilyMember,
  createFamily,
  getFamiliesForAddress,
  getFamilyByIdOrCode,
} from "./storage/families";
import {
  createBankLink,
  getBankLinkByOwner,
  getBankLinkById,
  markBankConverted,
  markBankRedeemed,
} from "./storage/bank";
import {
  createPropertyAsset,
  updatePropertyAsset,
  listPropertyAssets,
  createSkillToken,
  updateSkillToken,
  listSkillTokens,
  createListing,
  updateListing,
  listListings,
} from "./storage/assets";
import { createSos, listSos, createVoucher, redeemVoucher } from "./storage/crisis";
import { saveLocationEscrow, getLocationEscrow } from "./storage/locationEscrows";
import {
  createRecoveryChallenge,
  consumeRecoveryChallenge,
  getRecoveryRecord,
  normalizeRefugeeId,
  updateRecoveryRecord,
} from "./storage/recovery";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const BOOT_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const DATA_DIR = path.resolve(process.cwd(), "data");

async function resetDataStore() {
  try {
    const entries = await fs.readdir(DATA_DIR);
    const targets = entries.filter((entry) => entry.endsWith(".json"));
    await Promise.all(targets.map((entry) => fs.unlink(path.join(DATA_DIR, entry))));
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code !== "ENOENT") {
      console.warn("Reset skipped:", err.message);
    }
  }
}

const extractHash = (result: unknown) =>
  (result as { result?: { hash?: string } })?.result?.hash ?? null;

const asyncHandler =
  (handler: (req: express.Request, res: express.Response) => Promise<void>) =>
  (req: express.Request, res: express.Response) =>
    handler(req, res).catch((error) => {
      console.error(error);
      res.status(500).json({ error: error.message ?? "Unexpected error" });
    });

app.get("/health", asyncHandler(async (_req, res) => {
  res.json({ status: "ok", xrpl: getNetworkUrl() });
}));

app.get("/meta/boot", asyncHandler(async (_req, res) => {
  res.json({ bootId: BOOT_ID, resetOnStart: process.env.RESET_ON_START !== "false" });
}));

app.post("/wallets", asyncHandler(async (_req, res) => {
  const wallet = await createAndFundWallet();
  res.json({ ...wallet, xrpl: getNetworkUrl() });
}));

app.post("/wallets/trustline", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    issuer: z.string().min(1),
    currency: z.string().min(1),
    limit: z.string().min(1).default("1000000"),
  });

  const payload = schema.parse(req.body);
  const result = await createTrustline(payload);
  res.json(result);
}));

app.post("/rlusd/issue", asyncHandler(async (req, res) => {
  const schema = z.object({
    issuerSeed: z.string().min(1),
    destination: z.string().min(1),
    currency: z.string().default("RLUSD"),
    amount: z.string().min(1),
  });

  const payload = schema.parse(req.body);
  const result = await issueToken(payload);
  res.json(result);
}));

app.post("/payments", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    destination: z.string().min(1),
    amount: z.string().min(1),
    currency: z.string().optional(),
    issuer: z.string().optional(),
  });

  const payload = schema.parse(req.body);

  if (payload.currency && payload.issuer) {
    const result = await sendIssuedToken({
      seed: payload.seed,
      destination: payload.destination,
      amount: payload.amount,
      currency: payload.currency,
      issuer: payload.issuer,
    });
    res.json(result);
    return;
  }

  const wallet = Wallet.fromSeed(payload.seed);
  const tx: Payment = {
    TransactionType: "Payment",
    Account: wallet.address,
    Destination: payload.destination,
    Amount: xrpToDrops(payload.amount),
  };

  const result = await submitTx(tx, wallet);
  res.json({ result, account: wallet.address });
}));

app.post("/identity/issue", asyncHandler(async (req, res) => {
  const schema = z.object({
    subjectSeed: z.string().min(1),
    refugeeId: z.string().min(1),
    credential: z.record(z.unknown()),
    issuer: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const result = await issueIdentity(payload);
  res.json(result);
}));

app.get("/accounts/:address", asyncHandler(async (req, res) => {
  const client = await getClient();
  const result = await client.request({
    command: "account_info",
    account: req.params.address,
    ledger_index: "validated",
  });
  res.json(result.result);
}));

app.get("/accounts/:address/balances", asyncHandler(async (req, res) => {
  const client = await getClient();
  const [info, lines] = await Promise.all([
    client.request({
      command: "account_info",
      account: req.params.address,
      ledger_index: "validated",
    }),
    client.request({
      command: "account_lines",
      account: req.params.address,
      ledger_index: "validated",
    }),
  ]);

  const issued = lines.result.lines.map((line) => ({
    currency: displayCurrency(line.currency),
    issuer: line.account,
    balance: line.balance,
  }));

  res.json({
    xrp: dropsToXrp(info.result.account_data.Balance),
    issued,
  });
}));

app.post("/families/create", asyncHandler(async (req, res) => {
  const schema = z.object({
    name: z.string().min(1),
    members: z
      .array(
        z.object({
          address: z.string().min(1),
          label: z.string().optional(),
        })
      )
      .optional(),
    spendingRules: z
      .object({
        dailyLimitXrp: z.number().nonnegative().optional(),
        memo: z.string().optional(),
      })
      .optional(),
  });

  const payload = schema.parse(req.body);
  const family = await createFamily(payload);
  res.json({ family });
}));

app.post("/families/add-member", asyncHandler(async (req, res) => {
  const schema = z.object({
    familyIdOrCode: z.string().min(1),
    address: z.string().min(1),
    label: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const family = await addFamilyMember(payload);
  res.json({ family });
}));

app.get("/families/by-address/:address", asyncHandler(async (req, res) => {
  const families = await getFamiliesForAddress(req.params.address);
  res.json({ families });
}));

app.get("/families/summary/:familyIdOrCode", asyncHandler(async (req, res) => {
  const family = await getFamilyByIdOrCode(req.params.familyIdOrCode);
  if (!family) {
    res.status(404).json({ error: "Family not found" });
    return;
  }

  const currency = req.query.currency ? String(req.query.currency) : "RLUSD";
  const issuer = req.query.issuer ? String(req.query.issuer) : null;
  const client = await getClient();

  const memberBalances = await Promise.all(
    family.members.map(async (member) => {
      try {
        const lines = await client.request({
          command: "account_lines",
          account: member.address,
          ledger_index: "validated",
        });
        const match = lines.result.lines.find((line) => {
          if (issuer && line.account !== issuer) {
            return false;
          }
          return displayCurrency(line.currency) === currency;
        });

        return {
          address: member.address,
          label: member.label,
          balance: match ? match.balance : "0",
        };
      } catch {
        return {
          address: member.address,
          label: member.label,
          balance: "0",
        };
      }
    })
  );

  const total = memberBalances.reduce((sum, entry) => sum + Number(entry.balance || 0), 0);

  res.json({
    family,
    currency,
    issuer,
    total: Number.isFinite(total) ? total : 0,
    members: memberBalances,
  });
}));

app.post("/families/transfer", asyncHandler(async (req, res) => {
  const schema = z.object({
    familyIdOrCode: z.string().min(1),
    seed: z.string().min(1),
    toAddress: z.string().min(1),
    amount: z.string().min(1),
    currency: z.string().optional(),
    issuer: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const family = await getFamilyByIdOrCode(payload.familyIdOrCode);
  if (!family) {
    res.status(404).json({ error: "Family not found" });
    return;
  }

  const sender = Wallet.fromSeed(payload.seed).address;
  const isSender = family.members.some((member) => member.address === sender);
  const isRecipient = family.members.some((member) => member.address === payload.toAddress);
  if (!isSender || !isRecipient) {
    res.status(403).json({ error: "Transfers allowed only within the family circle" });
    return;
  }

  if (payload.currency && payload.issuer) {
    const result = await sendIssuedToken({
      seed: payload.seed,
      destination: payload.toAddress,
      amount: payload.amount,
      currency: payload.currency,
      issuer: payload.issuer,
    });
    res.json({ result, account: sender });
    return;
  }

  const tx: Payment = {
    TransactionType: "Payment",
    Account: sender,
    Destination: payload.toAddress,
    Amount: xrpToDrops(payload.amount),
  };
  const result = await submitTx(tx, Wallet.fromSeed(payload.seed));
  res.json({ result, account: sender });
}));

app.post("/offline/payments", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    payments: z.array(
      z.object({
        destination: z.string().min(1),
        amount: z.string().min(1),
        currency: z.string().optional(),
        issuer: z.string().optional(),
      })
    ),
  });

  const payload = schema.parse(req.body);
  const results = [];

  for (const payment of payload.payments) {
    if (payment.currency && payment.issuer) {
      const result = await sendIssuedToken({
        seed: payload.seed,
        destination: payment.destination,
        amount: payment.amount,
        currency: payment.currency,
        issuer: payment.issuer,
      });
      results.push({
        type: "issued",
        destination: payment.destination,
        hash: extractHash(result.result),
      });
      continue;
    }

    const wallet = Wallet.fromSeed(payload.seed);
    const tx: Payment = {
      TransactionType: "Payment",
      Account: wallet.address,
      Destination: payment.destination,
      Amount: xrpToDrops(payment.amount),
    };
    const result = await submitTx(tx, wallet);
    results.push({
      type: "xrp",
      destination: payment.destination,
      hash: extractHash(result),
    });
  }

  res.json({ results });
}));

app.post("/bank/link", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    bankName: z.string().min(1),
    accountId: z.string().min(1),
    balanceUsd: z.number().positive(),
  });

  const payload = schema.parse(req.body);
  const owner = Wallet.fromSeed(payload.seed).address;
  const link = await createBankLink({
    owner,
    bankName: payload.bankName,
    accountId: payload.accountId,
    balanceUsd: payload.balanceUsd,
  });

  const domain = await mergeAccountDomain({
    seed: payload.seed,
    patch: {
      bank: {
        id: link.id,
        hash: link.hash,
      },
    },
  });

  res.json({
    link,
    domain: domain.domainValue,
    hash: extractHash(domain.result),
  });
}));

app.post("/bank/trigger", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    linkId: z.string().optional(),
    conversionRateUsdPerXrp: z.number().positive().default(1),
    biometricCode: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const owner = Wallet.fromSeed(payload.seed).address;
  const link = payload.linkId
    ? await getBankLinkById(payload.linkId)
    : await getBankLinkByOwner(owner);

  if (!link) {
    res.status(404).json({ error: "Bank link not found" });
    return;
  }
  if (link.owner !== owner) {
    res.status(403).json({ error: "Bank link does not belong to this wallet" });
    return;
  }

  if (link.balanceUsd >= 10000) {
    const code = payload.biometricCode?.trim().toUpperCase();
    if (code !== "SAFE") {
      res.status(403).json({ error: "Biometric check required for high-value conversion" });
      return;
    }
  }

  const requestedXrp = link.balanceUsd / payload.conversionRateUsdPerXrp;
  const exchangeWallet = await createAndFundWallet();
  const exchangeBalance = Number(exchangeWallet.balance || 0);
  const sendableXrp = Math.max(exchangeBalance - 20, 1);
  const finalXrp = Math.min(requestedXrp, sendableXrp);
  const xrpAmount = Number.isFinite(finalXrp) ? finalXrp.toFixed(6) : "0";
  if (Number(xrpAmount) <= 0) {
    res.status(400).json({ error: "Exchange liquidity too low for conversion" });
    return;
  }

  const payment: Payment = {
    TransactionType: "Payment",
    Account: exchangeWallet.address,
    Destination: owner,
    Amount: xrpToDrops(xrpAmount),
  };
  const conversion = await submitTx(payment, Wallet.fromSeed(exchangeWallet.seed));

  const proof = await mintNft({
    seed: payload.seed,
    uri: `ipfs://mock/bank-proof/${link.id}`,
    transferable: true,
    memo: {
      bankName: link.bankName,
      balanceUsd: link.balanceUsd,
      verifiedAt: link.verifiedAt,
    },
  });

  const updated = await markBankConverted(link.id, {
    convertedXrp: xrpAmount,
    conversionTx: extractHash(conversion),
    proofNftId: proof.nftId,
    proofTx: extractHash(proof.result),
  });

  const domain = await mergeAccountDomain({
    seed: payload.seed,
    patch: {
      bank: {
        id: updated.id,
        hash: updated.hash,
        convertedXrp: updated.convertedXrp,
        proofNftId: updated.proofNftId,
        status: updated.status,
      },
    },
  });

  res.json({
    conversion: {
      xrpAmount,
      requestedXrp: Number(requestedXrp.toFixed(6)),
      hash: extractHash(conversion),
    },
    proof: {
      nftId: proof.nftId,
      hash: extractHash(proof.result),
    },
    link: updated,
    domain: domain.domainValue,
  });
}));

app.post("/bank/redeem", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    linkId: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const owner = Wallet.fromSeed(payload.seed).address;
  const link = payload.linkId
    ? await getBankLinkById(payload.linkId)
    : await getBankLinkByOwner(owner);

  if (!link) {
    res.status(404).json({ error: "Bank link not found" });
    return;
  }
  if (link.owner !== owner) {
    res.status(403).json({ error: "Bank link does not belong to this wallet" });
    return;
  }

  const updated = await markBankRedeemed(link.id, { redeemTx: null });
  res.json({ link: updated });
}));

app.post("/assets/property/mint", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    label: z.string().min(1),
    preValueUsd: z.number().positive(),
    coordinates: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const owner = Wallet.fromSeed(payload.seed).address;
  const asset = await createPropertyAsset({
    owner,
    label: payload.label,
    preValueUsd: payload.preValueUsd,
    coordinates: payload.coordinates,
  });

  const minted = await mintNft({
    seed: payload.seed,
    uri: asset.uri,
    transferable: true,
    memo: {
      type: "property",
      label: asset.label,
      preValueUsd: asset.preValueUsd,
      coordinates: asset.coordinates,
    },
  });

  const updated = await updatePropertyAsset(asset.id, {
    nftId: minted.nftId,
    txHash: extractHash(minted.result),
    status: "minted",
  });

  res.json({ asset: updated, mint: minted });
}));

app.get("/assets/property", asyncHandler(async (req, res) => {
  const owner = req.query.owner ? String(req.query.owner) : undefined;
  const assets = await listPropertyAssets(owner);
  res.json({ assets });
}));

app.post("/assets/skills/mint", asyncHandler(async (req, res) => {
  const schema = z.object({
    issuerSeed: z.string().min(1),
    ownerSeed: z.string().min(1),
    currency: z.string().min(1).default("HOUR"),
    hours: z.number().positive(),
    hourlyRate: z.number().positive(),
  });

  const payload = schema.parse(req.body);
  const issuerWallet = Wallet.fromSeed(payload.issuerSeed);
  const ownerWallet = Wallet.fromSeed(payload.ownerSeed);

  await createTrustline({
    seed: ownerWallet.seed,
    issuer: issuerWallet.address,
    currency: payload.currency,
    limit: String(payload.hours * 10),
  });

  const issue = await issueToken({
    issuerSeed: payload.issuerSeed,
    destination: ownerWallet.address,
    currency: payload.currency,
    amount: payload.hours.toFixed(2),
  });

  const token = await createSkillToken({
    owner: ownerWallet.address,
    issuer: issuerWallet.address,
    currency: payload.currency,
    hours: payload.hours,
    hourlyRate: payload.hourlyRate,
  });

  const updated = await updateSkillToken(token.id, { txHash: extractHash(issue.result) });
  res.json({ token: updated, issue });
}));

app.get("/assets/skills", asyncHandler(async (req, res) => {
  const owner = req.query.owner ? String(req.query.owner) : undefined;
  const tokens = await listSkillTokens(owner);
  res.json({ tokens });
}));

app.post("/marketplace/list", asyncHandler(async (req, res) => {
  const schema = z.object({
    assetType: z.enum(["property", "skill"]),
    tokenId: z.string().min(1),
    sellerSeed: z.string().min(1),
    priceXrp: z.string().min(1),
    amount: z.string().optional(),
    currency: z.string().optional(),
    issuer: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const seller = Wallet.fromSeed(payload.sellerSeed);

  let txHash: string | null = null;
  if (payload.assetType === "property") {
    const offer = await createNftSellOffer({
      seed: payload.sellerSeed,
      nftId: payload.tokenId,
      priceXrp: payload.priceXrp,
    });
    txHash = extractHash(offer.result);
  } else {
    if (!payload.currency || !payload.issuer || !payload.amount) {
      res.status(400).json({ error: "currency, issuer, and amount required for skill listing" });
      return;
    }
    const offer = await createIssuedTokenOffer({
      seed: payload.sellerSeed,
      currency: payload.currency,
      issuer: payload.issuer,
      amount: payload.amount,
      priceXrp: payload.priceXrp,
    });
    txHash = extractHash(offer.result);
  }

  const listing = await createListing({
    assetType: payload.assetType,
    tokenId: payload.tokenId,
    seller: seller.address,
    priceXrp: payload.priceXrp,
  });

  const updated = await updateListing(listing.id, { saleTx: txHash });
  res.json({ listing: updated });
}));

app.get("/marketplace/listings", asyncHandler(async (_req, res) => {
  const listings = await listListings();
  res.json({ listings });
}));

app.post("/families/multisig/setup", asyncHandler(async (req, res) => {
  const schema = z.object({
    childSeed: z.string().min(1),
    guardianAddress: z.string().min(1),
    quorum: z.number().int().min(2).default(2),
  });

  const payload = schema.parse(req.body);
  const result = await setFamilySignerList({
    childSeed: payload.childSeed,
    guardianAddress: payload.guardianAddress,
    quorum: payload.quorum,
  });
  res.json(result);
}));

app.post("/families/location-escrow/create", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    destination: z.string().min(1),
    amountXrp: z.string().min(1),
    finishAfterSeconds: z.number().int().min(60),
    locationCondition: z.string().min(1),
  });

  const payload = schema.parse(req.body);
  const escrow = await createEscrow({
    ...payload,
    memo: {
      locationCondition: payload.locationCondition,
      type: "family-location-escrow",
    },
  });
  const record = await saveLocationEscrow({
    owner: Wallet.fromSeed(payload.seed).address,
    destination: payload.destination,
    amountXrp: payload.amountXrp,
    finishAfter: escrow.finishAfter,
    offerSequence: escrow.offerSequence,
    locationCondition: payload.locationCondition,
    txHash: extractHash(escrow.result),
  });
  res.json({ escrow: record, txHash: extractHash(escrow.result) });
}));

app.post("/families/location-escrow/finish", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    escrowId: z.string().min(1),
    locationMatch: z.boolean(),
  });

  const payload = schema.parse(req.body);
  if (!payload.locationMatch) {
    res.status(403).json({ error: "Location condition not met yet" });
    return;
  }
  const record = await getLocationEscrow(payload.escrowId);
  if (!record || record.offerSequence === null) {
    res.status(404).json({ error: "Escrow record not found" });
    return;
  }
  const result = await finishEscrow({
    seed: payload.seed,
    owner: record.owner,
    offerSequence: record.offerSequence,
  });
  res.json({ result, escrow: record });
}));

app.post("/remittance/send", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    destination: z.string().min(1),
    amountXrp: z.string().min(1),
    memo: z.string().optional(),
  });

  const payload = schema.parse(req.body);
  const wallet = Wallet.fromSeed(payload.seed);
  const tx: Payment = {
    TransactionType: "Payment",
    Account: wallet.address,
    Destination: payload.destination,
    Amount: xrpToDrops(payload.amountXrp),
    Memos: payload.memo
      ? [
          {
            Memo: {
              MemoData: Buffer.from(payload.memo, "utf8").toString("hex").toUpperCase(),
            },
          },
        ]
      : undefined,
  };
  const result = await submitTx(tx, wallet);
  res.json({ result, account: wallet.address });
}));

app.post("/wealth/calculate", asyncHandler(async (req, res) => {
  const schema = z.object({
    totalAssetsUsd: z.number().nonnegative(),
    conversionRateUsdPerXrp: z.number().positive(),
    inflationRateMonthly: z.number().nonnegative().default(0.3),
    months: z.number().int().min(1).max(24).default(12),
    allocation: z
      .record(z.number().nonnegative())
      .optional()
      .default({ housing: 0.4, business: 0.3, education: 0.3 }),
  });

  const payload = schema.parse(req.body);
  const preservedXrp = payload.totalAssetsUsd / payload.conversionRateUsdPerXrp;
  const timeline = Array.from({ length: payload.months }).map((_, index) => {
    const localValue = payload.totalAssetsUsd * Math.pow(1 + payload.inflationRateMonthly, index);
    const xrpValue = preservedXrp * payload.conversionRateUsdPerXrp;
    return {
      month: index + 1,
      localCurrency: Number(localValue.toFixed(2)),
      xrpPreserved: Number(xrpValue.toFixed(2)),
    };
  });

  const allocation = Object.entries(payload.allocation).map(([category, share]) => ({
    category,
    amountUsd: Number((payload.totalAssetsUsd * share).toFixed(2)),
  }));

  res.json({
    preservedXrp: Number(preservedXrp.toFixed(6)),
    preservedUsd: payload.totalAssetsUsd,
    timeline,
    allocation,
  });
}));

app.post("/crisis/sos", asyncHandler(async (req, res) => {
  const schema = z.object({
    from: z.string().min(1),
    message: z.string().min(1),
  });
  const payload = schema.parse(req.body);
  const signal = await createSos(payload);
  res.json({ signal });
}));

app.get("/crisis/sos", asyncHandler(async (_req, res) => {
  const signals = await listSos();
  res.json({ signals });
}));

app.post("/crisis/vouchers", asyncHandler(async (req, res) => {
  const schema = z.object({
    owner: z.string().min(1),
    amount: z.string().min(1),
    currency: z.string().min(1).default("XRP"),
  });
  const payload = schema.parse(req.body);
  const voucher = await createVoucher(payload);
  res.json({ voucher });
}));

app.post("/crisis/vouchers/:id/redeem", asyncHandler(async (req, res) => {
  const voucher = await redeemVoucher(req.params.id);
  res.json({ voucher });
}));

app.post("/onboarding/register", asyncHandler(async (req, res) => {
  const schema = z.object({
    name: z.string().min(1),
    familyName: z.string().optional(),
    familySize: z.coerce.number().int().min(1).optional(),
    recoveryId: z.string().optional(),
    issuerAddress: z.string().optional(),
    currency: z.string().min(1).default("RLUSD"),
  });

  const payload = schema.parse(req.body);
  const wallet = await createAndFundWallet();
  const recoveryId =
    payload.recoveryId?.trim() ||
    `REC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const credential: Record<string, unknown> = {
    type: "CommunityRegistration",
    name: payload.name,
    issuedAt: new Date().toISOString(),
  };

  if (payload.familyName) {
    credential.familyName = payload.familyName;
  }
  if (payload.familySize) {
    credential.familySize = payload.familySize;
  }

  const identity = await issueIdentity({
    subjectSeed: wallet.seed,
    refugeeId: recoveryId,
    credential,
    issuer: "registration-desk",
  });

  let trustline = null;
  if (payload.issuerAddress) {
    trustline = await createTrustline({
      seed: wallet.seed,
      issuer: payload.issuerAddress,
      currency: payload.currency,
      limit: "100000",
    });
  }

  let family = null;
  if (payload.familyName) {
    family = await createFamily({
      name: payload.familyName,
      members: [{ address: wallet.address, label: "Primary member" }],
    });
  }

  res.json({
    wallet,
    identity: {
      refugeeId: recoveryId,
      refugeeIdHash: identity.refugeeIdHash,
      domainValue: identity.domainValue,
      credential: identity.credential,
    },
    trustline: trustline
      ? { hash: extractHash(trustline.result), account: trustline.account }
      : null,
    family,
  });
}));

app.post("/recovery/start", asyncHandler(async (req, res) => {
  const schema = z.object({
    recoveryId: z.string().min(1),
  });

  const payload = schema.parse(req.body);
  const refugeeIdHash = normalizeRefugeeId(payload.recoveryId);
  const record = await getRecoveryRecord(refugeeIdHash);
  if (!record) {
    res.status(404).json({ error: "Recovery ID not found" });
    return;
  }

  const challenge = await createRecoveryChallenge(refugeeIdHash);
  res.json({
    challengeId: challenge.id,
    expiresAt: challenge.expiresAt,
  });
}));

app.post("/recovery/complete", asyncHandler(async (req, res) => {
  const schema = z.object({
    challengeId: z.string().min(1),
    biometricCode: z.string().min(1),
  });

  const payload = schema.parse(req.body);
  if (payload.biometricCode.trim().toUpperCase() !== "SAFE") {
    res.status(403).json({ error: "Biometric check failed" });
    return;
  }

  const challenge = await consumeRecoveryChallenge(payload.challengeId);
  const record = await getRecoveryRecord(challenge.refugeeIdHash);
  if (!record) {
    res.status(404).json({ error: "Recovery record missing" });
    return;
  }

  const newWallet = await createAndFundWallet();
  const identity = await issueIdentity({
    subjectSeed: newWallet.seed,
    refugeeId: record.refugeeIdHash,
    credential: {
      type: "RecoveredIdentity",
      previousHash: record.credential.hash,
      recoveredAt: new Date().toISOString(),
      note: "recovered-identity",
    },
    issuer: "recovery-station",
  });

  await updateRecoveryRecord({
    ...record,
    subject: newWallet.address,
    lastRecoveredAt: new Date().toISOString(),
    recoveredTo: newWallet.address,
    domainValue: identity.domainValue,
    credential: identity.credential,
  });

  res.json({
    wallet: newWallet,
    identity: {
      refugeeIdHash: identity.refugeeIdHash,
      domainValue: identity.domainValue,
      credential: identity.credential,
    },
  });
}));

app.post("/demo/setup", asyncHandler(async (req, res) => {
  const schema = z.object({
    amount: z.string().min(1).default("50"),
    escrowXrp: z.string().min(1).default("1"),
    escrowSeconds: z.number().int().min(10).default(60),
    currency: z.string().min(1).default("RLUSD"),
    refugeeId: z.string().min(1).default("family-4-aminah"),
    credential: z.record(z.unknown()).optional(),
  });

  const payload = schema.parse(req.body ?? {});
  const amount = payload.amount ?? "50";
  const escrowXrp = payload.escrowXrp ?? "1";
  const escrowSeconds = payload.escrowSeconds ?? 60;
  const currency = payload.currency ?? "RLUSD";
  const refugeeId = payload.refugeeId ?? "family-4-aminah";
  const credential = payload.credential ?? {
    type: "RefugeeFamily",
    size: 4,
    note: "demo-credential",
  };

  const ngo = await createAndFundWallet();
  const refugee = await createAndFundWallet();

  const trustline = await createTrustline({
    seed: refugee.seed,
    issuer: ngo.address,
    currency,
    limit: "100000",
  });

  const rlusdIssue = await issueToken({
    issuerSeed: ngo.seed,
    destination: refugee.address,
    amount,
    currency,
  });

  const escrow = await createEscrow({
    seed: ngo.seed,
    destination: refugee.address,
    amountXrp: escrowXrp,
    finishAfterSeconds: escrowSeconds,
  });

  const identity = await issueIdentity({
    subjectSeed: refugee.seed,
    refugeeId,
    credential,
    issuer: "ngo-demo",
  });

  res.json({
    network: getNetworkUrl(),
    wallets: {
      ngo,
      refugee,
    },
    trustline: {
      hash: extractHash(trustline.result),
      account: trustline.account,
    },
    rlusdIssue: {
      hash: extractHash(rlusdIssue.result),
      issuer: rlusdIssue.issuer,
      currency,
      amount,
    },
    escrow: {
      hash: extractHash(escrow.result),
      offerSequence: escrow.offerSequence,
      finishAfter: escrow.finishAfter,
      finishAfterUnix: rippleTimeToUnixTime(escrow.finishAfter),
      amountXrp: escrowXrp,
    },
    identity: {
      hash: extractHash(identity.result),
      refugeeId,
      refugeeIdHash: identity.refugeeIdHash,
      domainValue: identity.domainValue,
      credential: identity.credential,
    },
  });
}));

app.post("/escrow/create", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    destination: z.string().min(1),
    amountXrp: z.string().min(1),
    finishAfterSeconds: z.number().int().min(1),
  });

  const payload = schema.parse(req.body);
  const result = await createEscrow(payload);
  res.json(result);
}));

app.post("/escrow/finish", asyncHandler(async (req, res) => {
  const schema = z.object({
    seed: z.string().min(1),
    owner: z.string().min(1),
    offerSequence: z.number().int().min(1),
  });

  const payload = schema.parse(req.body);
  const result = await finishEscrow(payload);
  res.json(result);
}));

const port = process.env.PORT ? Number(process.env.PORT) : 4000;

async function main() {
  if (process.env.RESET_ON_START !== "false") {
    await resetDataStore();
  }
  await getClient();

  const server = app.listen(port, () => {
    console.log(`SafePass+ backend listening on ${port}`);
  });

  const shutdown = async () => {
    await disconnectClient();
    server.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

void main();
