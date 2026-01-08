import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

const DATA_PATH = path.resolve(process.cwd(), "data", "crisis.json");

export type SosSignal = {
  id: string;
  from: string;
  message: string;
  createdAt: string;
};

export type Voucher = {
  id: string;
  owner: string;
  amount: string;
  currency: string;
  createdAt: string;
  status: "issued" | "redeemed";
};

type Store = {
  sos: Record<string, SosSignal>;
  vouchers: Record<string, Voucher>;
};

async function readStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    return JSON.parse(raw) as Store;
  } catch {
    return { sos: {}, vouchers: {} };
  }
}

async function writeStore(data: Store) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}

export async function createSos(params: { from: string; message: string }) {
  const signal: SosSignal = {
    id: randomUUID(),
    from: params.from,
    message: params.message,
    createdAt: new Date().toISOString(),
  };
  const store = await readStore();
  store.sos[signal.id] = signal;
  await writeStore(store);
  return signal;
}

export async function listSos() {
  const store = await readStore();
  return Object.values(store.sos).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createVoucher(params: {
  owner: string;
  amount: string;
  currency: string;
}) {
  const voucher: Voucher = {
    id: randomUUID(),
    owner: params.owner,
    amount: params.amount,
    currency: params.currency,
    createdAt: new Date().toISOString(),
    status: "issued",
  };
  const store = await readStore();
  store.vouchers[voucher.id] = voucher;
  await writeStore(store);
  return voucher;
}

export async function redeemVoucher(id: string) {
  const store = await readStore();
  const voucher = store.vouchers[id];
  if (!voucher) {
    throw new Error("Voucher not found");
  }
  store.vouchers[id] = { ...voucher, status: "redeemed" };
  await writeStore(store);
  return store.vouchers[id];
}
