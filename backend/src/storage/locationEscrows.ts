import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

const DATA_PATH = path.resolve(process.cwd(), "data", "location-escrows.json");

export type LocationEscrow = {
  id: string;
  owner: string;
  destination: string;
  amountXrp: string;
  finishAfter: number;
  offerSequence: number | null;
  locationCondition: string;
  createdAt: string;
  txHash?: string | null;
};

type Store = {
  escrows: Record<string, LocationEscrow>;
};

async function readStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    return JSON.parse(raw) as Store;
  } catch {
    return { escrows: {} };
  }
}

async function writeStore(data: Store) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}

export async function saveLocationEscrow(params: Omit<LocationEscrow, "id" | "createdAt">) {
  const escrow: LocationEscrow = {
    ...params,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const store = await readStore();
  store.escrows[escrow.id] = escrow;
  await writeStore(store);
  return escrow;
}

export async function getLocationEscrow(id: string) {
  const store = await readStore();
  return store.escrows[id] ?? null;
}
