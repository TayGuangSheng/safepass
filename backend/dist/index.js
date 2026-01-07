import express from "express";
import cors from "cors";
import { z } from "zod";
import { Wallet, dropsToXrp, rippleTimeToUnixTime, xrpToDrops } from "xrpl";
import { createAndFundWallet } from "./xrpl/wallet";
import { createTrustline, issueToken, sendIssuedToken } from "./xrpl/tokens";
import { issueIdentity } from "./xrpl/identity";
import { createEscrow, finishEscrow } from "./xrpl/escrow";
import { getClient, getNetworkUrl, submitTx, disconnectClient } from "./xrpl/client";
import { displayCurrency } from "./xrpl/currency";
import { addFamilyMember, createFamily, getFamiliesForAddress, getFamilyByIdOrCode, } from "./storage/families";
import { createRecoveryChallenge, consumeRecoveryChallenge, getRecoveryRecord, normalizeRefugeeId, updateRecoveryRecord, } from "./storage/recovery";
const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));
const extractHash = (result) => result?.result?.hash ?? null;
const asyncHandler = (handler) => (req, res) => handler(req, res).catch((error) => {
    console.error(error);
    res.status(500).json({ error: error.message ?? "Unexpected error" });
});
app.get("/health", asyncHandler(async (_req, res) => {
    res.json({ status: "ok", xrpl: getNetworkUrl() });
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
    const tx = {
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
            .array(z.object({
            address: z.string().min(1),
            label: z.string().optional(),
        }))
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
    const memberBalances = await Promise.all(family.members.map(async (member) => {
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
        }
        catch {
            return {
                address: member.address,
                label: member.label,
                balance: "0",
            };
        }
    }));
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
    const tx = {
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
        payments: z.array(z.object({
            destination: z.string().min(1),
            amount: z.string().min(1),
            currency: z.string().optional(),
            issuer: z.string().optional(),
        })),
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
        const tx = {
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
    const recoveryId = payload.recoveryId?.trim() ||
        `REC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const credential = {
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
