import { createHash, randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

const DATA_PATH = path.resolve(process.cwd(), "data", "assets.json");

export type PropertyAsset = {
  id: string;
  owner: string;
  label: string;
  preValueUsd: number;
  coordinates?: string;
  hash: string;
  uri: string;
  mintedAt: string;
  nftId?: string | null;
  txHash?: string | null;
  status: "minted" | "listed" | "sold";
};

export type SkillToken = {
  id: string;
  owner: string;
  issuer: string;
  currency: string;
  hours: number;
  hourlyRate: number;
  mintedAt: string;
  txHash?: string | null;
};

export type Listing = {
  id: string;
  assetType: "property" | "skill";
  tokenId: string;
  seller: string;
  priceXrp: string;
  createdAt: string;
  status: "listed" | "sold" | "cancelled";
  buyer?: string;
  saleTx?: string | null;
};

type AssetStore = {
  properties: Record<string, PropertyAsset>;
  skills: Record<string, SkillToken>;
  listings: Record<string, Listing>;
};

async function readStore(): Promise<AssetStore> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    return JSON.parse(raw) as AssetStore;
  } catch {
    return { properties: {}, skills: {}, listings: {} };
  }
}

async function writeStore(data: AssetStore) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}

export async function createPropertyAsset(params: {
  owner: string;
  label: string;
  preValueUsd: number;
  coordinates?: string;
}) {
  const id = randomUUID();
  const mintedAt = new Date().toISOString();
  const payload = {
    id,
    owner: params.owner,
    label: params.label,
    preValueUsd: params.preValueUsd,
    coordinates: params.coordinates ?? null,
    mintedAt,
  };
  const hash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const uri = `ipfs://mock/property/${id}`;

  const asset: PropertyAsset = {
    ...payload,
    hash,
    uri,
    status: "minted",
  };

  const store = await readStore();
  store.properties[id] = asset;
  await writeStore(store);
  return asset;
}

export async function updatePropertyAsset(
  id: string,
  patch: Partial<Pick<PropertyAsset, "nftId" | "txHash" | "status">>
) {
  const store = await readStore();
  const asset = store.properties[id];
  if (!asset) {
    throw new Error("Property asset not found");
  }
  store.properties[id] = { ...asset, ...patch };
  await writeStore(store);
  return store.properties[id];
}

export async function listPropertyAssets(owner?: string) {
  const store = await readStore();
  const assets = Object.values(store.properties);
  return owner ? assets.filter((asset) => asset.owner === owner) : assets;
}

export async function createSkillToken(params: {
  owner: string;
  issuer: string;
  currency: string;
  hours: number;
  hourlyRate: number;
}) {
  const id = randomUUID();
  const mintedAt = new Date().toISOString();
  const token: SkillToken = {
    id,
    owner: params.owner,
    issuer: params.issuer,
    currency: params.currency,
    hours: params.hours,
    hourlyRate: params.hourlyRate,
    mintedAt,
  };
  const store = await readStore();
  store.skills[id] = token;
  await writeStore(store);
  return token;
}

export async function updateSkillToken(id: string, patch: Partial<Pick<SkillToken, "txHash">>) {
  const store = await readStore();
  const token = store.skills[id];
  if (!token) {
    throw new Error("Skill token not found");
  }
  store.skills[id] = { ...token, ...patch };
  await writeStore(store);
  return store.skills[id];
}

export async function listSkillTokens(owner?: string) {
  const store = await readStore();
  const tokens = Object.values(store.skills);
  return owner ? tokens.filter((token) => token.owner === owner) : tokens;
}

export async function createListing(params: {
  assetType: "property" | "skill";
  tokenId: string;
  seller: string;
  priceXrp: string;
}) {
  const listing: Listing = {
    id: randomUUID(),
    assetType: params.assetType,
    tokenId: params.tokenId,
    seller: params.seller,
    priceXrp: params.priceXrp,
    createdAt: new Date().toISOString(),
    status: "listed",
  };
  const store = await readStore();
  store.listings[listing.id] = listing;
  await writeStore(store);
  return listing;
}

export async function updateListing(id: string, patch: Partial<Listing>) {
  const store = await readStore();
  const listing = store.listings[id];
  if (!listing) {
    throw new Error("Listing not found");
  }
  store.listings[id] = { ...listing, ...patch };
  await writeStore(store);
  return store.listings[id];
}

export async function listListings() {
  const store = await readStore();
  return Object.values(store.listings);
}
