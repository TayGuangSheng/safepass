import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

const DATA_PATH = path.resolve(process.cwd(), "data", "families.json");

type FamilyMember = {
  address: string;
  label?: string;
  addedAt: string;
};

type FamilyMemberInput = {
  address: string;
  label?: string;
};

export type Family = {
  id: string;
  code: string;
  name: string;
  createdAt: string;
  members: FamilyMember[];
  spendingRules?: {
    dailyLimitXrp?: number;
    memo?: string;
  };
};

async function readStore() {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    return JSON.parse(raw) as Record<string, Family>;
  } catch {
    return {};
  }
}

async function writeStore(data: Record<string, Family>) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}

function makeCode(id: string) {
  return `FAM-${id.slice(0, 6).toUpperCase()}`;
}

export async function createFamily(params: {
  name: string;
  members?: FamilyMemberInput[];
  spendingRules?: { dailyLimitXrp?: number; memo?: string };
}) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const members =
    params.members?.map((member) => ({
      ...member,
      addedAt: new Date().toISOString(),
    })) ?? [];
  const family: Family = {
    id,
    code: makeCode(id),
    name: params.name,
    createdAt,
    members,
    spendingRules: params.spendingRules,
  };

  const data = await readStore();
  data[id] = family;
  await writeStore(data);
  return family;
}

export async function getFamilyByIdOrCode(idOrCode: string) {
  const data = await readStore();
  return (
    data[idOrCode] ??
    Object.values(data).find((entry) => entry.code === idOrCode) ??
    null
  );
}

export async function addFamilyMember(params: {
  familyIdOrCode: string;
  address: string;
  label?: string;
}) {
  const data = await readStore();
  const family =
    data[params.familyIdOrCode] ??
    Object.values(data).find((entry) => entry.code === params.familyIdOrCode);

  if (!family) {
    throw new Error("Family not found");
  }

  const exists = family.members.some((member) => member.address === params.address);
  if (!exists) {
    family.members.push({
      address: params.address,
      label: params.label,
      addedAt: new Date().toISOString(),
    });
  }

  data[family.id] = family;
  await writeStore(data);
  return family;
}

export async function getFamiliesForAddress(address: string) {
  const data = await readStore();
  return Object.values(data).filter((family) =>
    family.members.some((member) => member.address === address)
  );
}
