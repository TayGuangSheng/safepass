
import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import dynamic from "next/dynamic";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";

type DemoWallet = {
  address: string;
  seed: string;
};

type DemoStorage = {
  wallets: {
    ngo: DemoWallet;
    refugee: DemoWallet;
  };
  escrow?: {
    finishAfterUnix?: number;
  };
  identity?: {
    refugeeId?: string;
  };
};

type BalanceLine = {
  currency: string;
  issuer: string;
  balance: string;
};

type BalanceResponse = {
  xrp: string;
  issued: BalanceLine[];
};

type BankLink = {
  id: string;
  bankName: string;
  accountId: string;
  balanceUsd: number;
  hash: string;
  status: string;
  convertedXrp?: string;
  proofNftId?: string | null;
};

type PropertyAsset = {
  id: string;
  label: string;
  preValueUsd: number;
  nftId?: string | null;
};

type SkillToken = {
  id: string;
  currency: string;
  hours: number;
  hourlyRate: number;
};

type Listing = {
  id: string;
  assetType: string;
  tokenId: string;
  priceXrp: string;
};

type WealthResult = {
  preservedXrp: number;
  preservedUsd: number;
  timeline: { month: number; localCurrency: number; xrpPreserved: number }[];
  allocation: { category: string; amountUsd: number }[];
};

type Voucher = {
  id: string;
  owner: string;
  amount: string;
  currency: string;
  status: string;
};

type FamilySummary = {
  currency: string;
  issuer: string | null;
  total: number;
  members: { address: string; label?: string; balance: string }[];
};

type LocationEscrow = {
  id: string;
  offerSequence: number | null;
  locationCondition: string;
};

type QueueItem = {
  id: string;
  type: "payment" | "sos";
  payload: Record<string, unknown>;
  createdAt: string;
};

const QRCodeSVG = dynamic(async () => (await import("qrcode.react")).QRCodeSVG, {
  ssr: false,
});
const MapContainer = dynamic(
  async () => (await import("react-leaflet")).MapContainer,
  { ssr: false }
);
const TileLayer = dynamic(async () => (await import("react-leaflet")).TileLayer, {
  ssr: false,
});
const CircleMarker = dynamic(
  async () => (await import("react-leaflet")).CircleMarker,
  { ssr: false }
);

const DEFAULT_BACKEND = "http://localhost:4000";
const STORAGE_KEY = "safepass_demo";
const ISSUER_KEY = "safepass_issuer";
const REG_KEY = "safepass_registered";
const SESSION_KEY = "safepass_community_session";
const QUEUE_KEY = "safepass_community_queue";

const tabs = [
  { id: "home", label: "Home" },
  { id: "banking", label: "Banking" },
  { id: "market", label: "Market" },
  { id: "family", label: "Family" },
  { id: "settings", label: "Settings" },
];

const tabOrder = tabs.map((tab) => tab.id);
const tabNotes: Record<string, string> = {
  home: "Start here: check balances, then pay or request support.",
  banking: "Link a bank first, then trigger conversion with SAFE for the demo.",
  market: "Tokenize assets first, then list them in the marketplace.",
  family: "Join a family code to share balances and approvals.",
  settings: "Manage recovery, biometrics, and app settings.",
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    let message = text || "Request failed";
    try {
      const parsed = JSON.parse(text) as { error?: string };
      if (parsed.error) {
        message = parsed.error;
      }
    } catch {
      // Keep raw text.
    }
    throw new Error(message);
  }
  return JSON.parse(text) as T;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const text = await response.text();
  if (!response.ok) {
    throw new Error(text || "Request failed");
  }
  return JSON.parse(text) as T;
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `queue-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isValidXrplAddress(value: string) {
  return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(value);
}

export default function CommunityMobile() {
  const router = useRouter();
  const activeTab = useMemo(() => {
    const routeTab = Array.isArray(router.query.tab)
      ? router.query.tab[0]
      : router.query.tab;
    if (routeTab && tabOrder.includes(routeTab)) return routeTab;
    return "home";
  }, [router.query.tab]);

  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND);
  const [demo, setDemo] = useState<DemoStorage | null>(null);
  const [balances, setBalances] = useState<BalanceResponse | null>(null);
  const [balanceNote, setBalanceNote] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activity, setActivity] = useState<string[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [pulling, setPulling] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loadNote, setLoadNote] = useState("");

  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [isAuthed, setIsAuthed] = useState(false);
  const [sessionError, setSessionError] = useState("");

  const [payTo, setPayTo] = useState("");
  const [payAmount, setPayAmount] = useState("5");
  const [payCurrency, setPayCurrency] = useState("XRP");
  const [payStatus, setPayStatus] = useState("");
  const [payDetails, setPayDetails] = useState("");
  const [paymentHistory, setPaymentHistory] = useState<
    { to: string; amount: string; currency: string; status: string; at: string }[]
  >([]);
  const [isSendingPayment, setIsSendingPayment] = useState(false);
  const [requestVisible, setRequestVisible] = useState(false);
  const [sosStatus, setSosStatus] = useState("");
  const [sosMessage, setSosMessage] = useState("Need help. Family displaced.");
  const sosTimer = useRef<NodeJS.Timeout | null>(null);
  const [isHoldingSos, setIsHoldingSos] = useState(false);

  const [bankName, setBankName] = useState("National Bank");
  const [accountId, setAccountId] = useState("ACCT-9988");
  const [balanceUsd, setBalanceUsd] = useState("50000");
  const [conversionRate, setConversionRate] = useState("1");
  const [biometricCode, setBiometricCode] = useState("");
  const [bankLink, setBankLink] = useState<BankLink | null>(null);
  const [bankStatus, setBankStatus] = useState("");
  const [isLinkingBank, setIsLinkingBank] = useState(false);
  const [isTriggeringBank, setIsTriggeringBank] = useState(false);
  const [isCalculatingWealth, setIsCalculatingWealth] = useState(false);

  const [propertyLabel, setPropertyLabel] = useState("Family Home");
  const [propertyValue, setPropertyValue] = useState("200000");
  const [propertyCoords, setPropertyCoords] = useState("31.5204,74.3587");
  const [propertyAssets, setPropertyAssets] = useState<PropertyAsset[]>([]);
  const [skillCurrency, setSkillCurrency] = useState("HOUR");
  const [skillHours, setSkillHours] = useState("120");
  const [skillRate, setSkillRate] = useState("15");
  const [issuerSeed, setIssuerSeed] = useState("");
  const [issuerAddress, setIssuerAddress] = useState("");
  const [skillTokens, setSkillTokens] = useState<SkillToken[]>([]);
  const [listAssetType, setListAssetType] = useState("property");
  const [listTokenId, setListTokenId] = useState("");
  const [listPrice, setListPrice] = useState("25");
  const [listAmount, setListAmount] = useState("10");
  const [listCurrency, setListCurrency] = useState("HOUR");
  const [listIssuer, setListIssuer] = useState("");
  const [listings, setListings] = useState<Listing[]>([]);
  const [wealthTotal, setWealthTotal] = useState("250000");
  const [inflationRate, setInflationRate] = useState("0.3");
  const [wealthMonths, setWealthMonths] = useState("12");
  const [wealthResult, setWealthResult] = useState<WealthResult | null>(null);
  const [wealthStatus, setWealthStatus] = useState("");
  const [voucherAmount, setVoucherAmount] = useState("20");
  const [voucherCurrency, setVoucherCurrency] = useState("XRP");
  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [voucherStatus, setVoucherStatus] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [language, setLanguage] = useState("English");

  const [familyCode, setFamilyCode] = useState("");
  const [familySummary, setFamilySummary] = useState<FamilySummary | null>(null);
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("5");
  const [familyStatus, setFamilyStatus] = useState("");
  const [guardianAddress, setGuardianAddress] = useState("");
  const [multisigStatus, setMultisigStatus] = useState("");
  const [remitAddress, setRemitAddress] = useState("");
  const [remitAmount, setRemitAmount] = useState("10");
  const [remitMemo, setRemitMemo] = useState("Family support");
  const [remitStatus, setRemitStatus] = useState("");
  const [escrowLocation, setEscrowLocation] = useState("Reunion camp gate");
  const [escrowAmount, setEscrowAmount] = useState("1");
  const [locationEscrow, setLocationEscrow] = useState<LocationEscrow | null>(null);
  const [locationMatch, setLocationMatch] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");

  const contentRef = useRef<HTMLDivElement | null>(null);
  const touchStart = useRef({ x: 0, y: 0 });
  const pullDistance = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      setDemo(JSON.parse(raw) as DemoStorage);
    } else {
      const regRaw = localStorage.getItem(REG_KEY);
      if (regRaw) {
        const reg = JSON.parse(regRaw) as { wallet: DemoWallet; identity?: { refugeeId?: string } };
        const issuerRaw = localStorage.getItem(ISSUER_KEY);
        const issuer = issuerRaw
          ? (JSON.parse(issuerRaw) as DemoWallet)
          : { address: "", seed: "" };
        const fallback: DemoStorage = {
          wallets: { ngo: issuer, refugee: reg.wallet },
          identity: { refugeeId: reg.identity?.refugeeId },
        };
        setDemo(fallback);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
      }
    }
    const issuerRaw = localStorage.getItem(ISSUER_KEY);
    if (issuerRaw) {
      const issuer = JSON.parse(issuerRaw) as { seed: string; address: string };
      setIssuerSeed(issuer.seed);
      setIssuerAddress(issuer.address);
      setListIssuer(issuer.address);
    }
    const queueRaw = localStorage.getItem(QUEUE_KEY);
    if (queueRaw) {
      setQueue(JSON.parse(queueRaw) as QueueItem[]);
    }
    const sessionRaw = localStorage.getItem(SESSION_KEY);
    if (sessionRaw) {
      const session = JSON.parse(sessionRaw) as { expiresAt: number };
      if (session.expiresAt > Date.now()) {
        setIsAuthed(true);
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  const loadFromRegistration = () => {
    if (typeof window === "undefined") return;
    const regRaw = localStorage.getItem(REG_KEY);
    if (!regRaw) {
      setLoadNote("No registration found. Register first at the kiosk.");
      return;
    }
    const reg = JSON.parse(regRaw) as { wallet: DemoWallet; identity?: { refugeeId?: string } };
    const issuerRaw = localStorage.getItem(ISSUER_KEY);
    const issuer = issuerRaw
      ? (JSON.parse(issuerRaw) as DemoWallet)
      : { address: "", seed: "" };
    const fallback: DemoStorage = {
      wallets: { ngo: issuer, refugee: reg.wallet },
      identity: { refugeeId: reg.identity?.refugeeId },
    };
    setDemo(fallback);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
    setLoadNote("Loaded registered wallet.");
  };

  useEffect(() => {
    if (!demo) return;
    if (activeTab === "home") {
      void refreshBalances();
    }
    if (activeTab === "market") {
      void refreshMarket();
    }
    if (activeTab === "family") {
      void refreshFamily();
    }
  }, [activeTab, demo]);

  useEffect(() => {
    if (isOnline) {
      void syncQueue();
    }
  }, [isOnline, queue]);

  const timeLeft = useMemo(() => {
    if (!demo?.escrow?.finishAfterUnix) return null;
    const msLeft = demo.escrow.finishAfterUnix * 1000 - Date.now();
    return msLeft;
  }, [demo]);

  const refreshBalances = async () => {
    if (!demo) {
      setBalanceNote("Load a community wallet first.");
      return;
    }
    setIsRefreshing(true);
    setBalanceNote("");
    try {
      const data = await getJson<BalanceResponse>(
        `${backendUrl}/accounts/${demo.wallets.refugee.address}/balances`
      );
      setBalances(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Refresh failed";
      setBalanceNote(message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const refreshMarket = async () => {
    if (!demo) return;
    const [props, skills, market] = await Promise.all([
      getJson<{ assets: PropertyAsset[] }>(
        `${backendUrl}/assets/property?owner=${demo.wallets.refugee.address}`
      ),
      getJson<{ tokens: SkillToken[] }>(
        `${backendUrl}/assets/skills?owner=${demo.wallets.refugee.address}`
      ),
      getJson<{ listings: Listing[] }>(`${backendUrl}/marketplace/listings`),
    ]);
    setPropertyAssets(props.assets);
    setSkillTokens(skills.tokens);
    setListings(market.listings);
  };

  const refreshFamily = async () => {
    if (!demo || !familyCode) return;
    const query = new URLSearchParams({ currency: "RLUSD" });
    if (demo.wallets.ngo?.address) {
      query.set("issuer", demo.wallets.ngo.address);
    }
    const data = await getJson<FamilySummary>(
      `${backendUrl}/families/summary/${familyCode}?${query.toString()}`
    );
    setFamilySummary(data);
  };

  const refreshHome = async () => {
    await refreshBalances();
  };
  const saveQueue = (items: QueueItem[]) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
    }
    setQueue(items);
  };

  const enqueue = (item: QueueItem) => {
    saveQueue([item, ...queue]);
  };

  const syncQueue = async () => {
    if (!isOnline || queue.length === 0) return;
    setIsSyncing(true);
    try {
      const items = [...queue].reverse();
      const failed: QueueItem[] = [];
      for (const item of items) {
        if (item.type === "payment") {
          const destination = String(item.payload.destination ?? "").trim();
          if (!isValidXrplAddress(destination)) {
            logActivity("Dropped queued payment with invalid address");
            continue;
          }
          const amount = String(item.payload.amount ?? "");
          const currency = String(item.payload.currency ?? "XRP");
          await postJson(`${backendUrl}/payments`, { ...item.payload, destination });
          setPaymentHistory((prev) => [
            {
              to: destination,
              amount,
              currency,
              status: "Sent",
              at: new Date().toLocaleTimeString(),
            },
            ...prev.filter(
              (entry) =>
                !(
                  entry.status === "Queued" &&
                  entry.to === destination &&
                  entry.amount === amount &&
                  entry.currency === currency
                )
            ),
          ]);
        }
        if (item.type === "sos") {
          await postJson(`${backendUrl}/crisis/sos`, item.payload);
        }
      }
      saveQueue(failed);
      logActivity(failed.length ? "Some queued actions failed" : "Synced queued actions");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sync failed";
      setSosStatus(message);
    } finally {
      setIsSyncing(false);
    }
  };

  const login = () => {
    if (!phone || !pin) {
      setSessionError("Enter phone and PIN.");
      return;
    }
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ expiresAt }));
    setIsAuthed(true);
    setSessionError("");
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setIsAuthed(false);
  };

  const logActivity = (entry: string) => {
    setActivity((prev) => [entry, ...prev].slice(0, 6));
  };

  const sendPayment = async () => {
    if (!demo) return;
    setPayStatus("");
    setPayDetails("");
    setIsSendingPayment(true);
    const destination = payTo.trim();
    if (!isValidXrplAddress(destination)) {
      setPayStatus("Enter a valid XRPL address (starts with r...).");
      setIsSendingPayment(false);
      return;
    }
    const payload: Record<string, unknown> = {
      seed: demo.wallets.refugee.seed,
      destination,
      amount: payAmount,
    };
    if (payCurrency === "RLUSD" && demo.wallets.ngo?.address) {
      payload.currency = "RLUSD";
      payload.issuer = demo.wallets.ngo.address;
    }

    if (!isOnline) {
      enqueue({
        id: makeId(),
        type: "payment",
        payload,
        createdAt: new Date().toISOString(),
      });
      setPayStatus("Queued for sync.");
      setPaymentHistory((prev) => [
        {
          to: destination,
          amount: payAmount,
          currency: payCurrency,
          status: "Queued",
          at: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
      logActivity(`Queued ${payAmount} ${payCurrency} payment`);
      setIsSendingPayment(false);
      return;
    }

    try {
      const result = await postJson(`${backendUrl}/payments`, payload);
      setPayStatus("Payment sent.");
      setPayDetails(JSON.stringify(result, null, 2));
      setPaymentHistory((prev) => [
        {
          to: destination,
          amount: payAmount,
          currency: payCurrency,
          status: "Sent",
          at: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
      logActivity(`Sent ${payAmount} ${payCurrency}`);
      await refreshBalances();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setPayStatus(message);
      setPayDetails(message);
    } finally {
      setIsSendingPayment(false);
    }
  };

  const handleSos = async () => {
    if (!demo) return;
    setSosStatus("Sending...");
    const payload = {
      from: demo.wallets.refugee.address,
      message: sosMessage,
    };
    if (!isOnline) {
      enqueue({ id: makeId(), type: "sos", payload, createdAt: new Date().toISOString() });
      setSosStatus("Queued for sync.");
      logActivity("Queued SOS");
      return;
    }
    try {
      await postJson(`${backendUrl}/crisis/sos`, payload);
      setSosStatus("SOS sent.");
      logActivity("Sent SOS");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setSosStatus(message);
    } finally {
      setIsHoldingSos(false);
    }
  };

  const startSosHold = () => {
    if (sosTimer.current) return;
    setIsHoldingSos(true);
    sosTimer.current = setTimeout(() => {
      void handleSos();
      sosTimer.current = null;
    }, 900);
  };

  const cancelSosHold = () => {
    if (sosTimer.current) {
      clearTimeout(sosTimer.current);
      sosTimer.current = null;
    }
    setIsHoldingSos(false);
  };

  const linkBank = async () => {
    if (!demo) return;
    setBankStatus("");
    setIsLinkingBank(true);
    try {
      const data = await postJson<{ link: BankLink }>(`${backendUrl}/bank/link`, {
        seed: demo.wallets.refugee.seed,
        bankName,
        accountId,
        balanceUsd: Number(balanceUsd),
      });
      setBankLink(data.link);
      setBankStatus("Bank linked.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setBankStatus(message);
    } finally {
      setIsLinkingBank(false);
    }
  };

  const triggerBank = async () => {
    if (!demo) return;
    setBankStatus("");
    setIsTriggeringBank(true);
    try {
      const data = await postJson<{ link?: BankLink }>(`${backendUrl}/bank/trigger`, {
        seed: demo.wallets.refugee.seed,
        linkId: bankLink?.id,
        conversionRateUsdPerXrp: Number(conversionRate),
        biometricCode: biometricCode || undefined,
      });
      if (data.link) setBankLink(data.link);
      setBankStatus("Converted to XRP.");
      logActivity("Bank escape triggered");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      if (message.includes("Biometric check required")) {
        setBankStatus("Biometric required for balances >= 10,000. Enter SAFE and retry.");
      } else {
        setBankStatus(message);
      }
    } finally {
      setIsTriggeringBank(false);
    }
  };

  const redeemBank = async () => {
    if (!demo) return;
    setBankStatus("");
    await postJson(`${backendUrl}/bank/redeem`, {
      seed: demo.wallets.refugee.seed,
      linkId: bankLink?.id,
    });
    setBankStatus("Redemption recorded.");
  };

  const mintProperty = async () => {
    if (!demo) return;
    const data = await postJson(`${backendUrl}/assets/property/mint`, {
      seed: demo.wallets.refugee.seed,
      label: propertyLabel,
      preValueUsd: Number(propertyValue),
      coordinates: propertyCoords || undefined,
    });
    logActivity("Minted property NFT");
    await refreshMarket();
    return data;
  };

  const mintSkill = async () => {
    if (!demo) return;
    if (!issuerSeed) {
      setIssuerSeed("");
      return;
    }
    await postJson(`${backendUrl}/assets/skills/mint`, {
      issuerSeed,
      ownerSeed: demo.wallets.refugee.seed,
      currency: skillCurrency,
      hours: Number(skillHours),
      hourlyRate: Number(skillRate),
    });
    logActivity("Issued skill tokens");
    await refreshMarket();
  };

  const listAsset = async () => {
    if (!demo) return;
    await postJson(`${backendUrl}/marketplace/list`, {
      assetType: listAssetType,
      tokenId: listTokenId,
      sellerSeed: demo.wallets.refugee.seed,
      priceXrp: listPrice,
      amount: listAssetType === "skill" ? listAmount : undefined,
      currency: listAssetType === "skill" ? listCurrency : undefined,
      issuer: listAssetType === "skill" ? listIssuer : undefined,
    });
    logActivity("Listed asset on marketplace");
    await refreshMarket();
  };

  const calculateWealth = async () => {
    setWealthStatus("");
    setIsCalculatingWealth(true);
    try {
      const result = await postJson<WealthResult>(`${backendUrl}/wealth/calculate`, {
        totalAssetsUsd: Number(wealthTotal),
        conversionRateUsdPerXrp: Number(conversionRate),
        inflationRateMonthly: Number(inflationRate),
        months: Number(wealthMonths),
      });
      setWealthResult(result);
      setWealthStatus("Wealth snapshot updated.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setWealthStatus(message);
    } finally {
      setIsCalculatingWealth(false);
    }
  };

  const createVoucher = async () => {
    if (!demo) return;
    setVoucherStatus("");
    if (!isOnline) {
      setVoucherStatus("Go online to issue a voucher.");
      return;
    }
    try {
      const result = await postJson<{ voucher: Voucher }>(`${backendUrl}/crisis/vouchers`, {
        owner: demo.wallets.refugee.address,
        amount: voucherAmount,
        currency: voucherCurrency,
      });
      setVoucher(result.voucher);
      setVoucherStatus("Voucher issued.");
      logActivity("Issued emergency voucher");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setVoucherStatus(message);
    }
  };

  const joinFamily = async () => {
    if (!demo || !familyCode) return;
    setFamilyStatus("");
    await postJson(`${backendUrl}/families/add-member`, {
      familyIdOrCode: familyCode,
      address: demo.wallets.refugee.address,
      label: "Member",
    });
    await refreshFamily();
    setFamilyStatus("Joined family.");
  };

  const transferFamily = async () => {
    if (!demo || !familyCode || !transferTo) return;
    setFamilyStatus("");
    const payload = {
      familyIdOrCode: familyCode,
      seed: demo.wallets.refugee.seed,
      toAddress: transferTo,
      amount: transferAmount,
      currency: "RLUSD",
      issuer: demo.wallets.ngo.address,
    };
    await postJson(`${backendUrl}/families/transfer`, payload);
    await refreshFamily();
    setFamilyStatus("Transfer sent.");
  };

  const setupMultisig = async () => {
    if (!demo || !guardianAddress) return;
    const result = await postJson(`${backendUrl}/families/multisig/setup`, {
      childSeed: demo.wallets.refugee.seed,
      guardianAddress,
      quorum: 2,
    });
    setMultisigStatus(JSON.stringify(result, null, 2));
  };

  const sendRemittance = async () => {
    if (!demo || !remitAddress) return;
    const result = await postJson(`${backendUrl}/remittance/send`, {
      seed: demo.wallets.refugee.seed,
      destination: remitAddress,
      amountXrp: remitAmount,
      memo: remitMemo || undefined,
    });
    setRemitStatus(JSON.stringify(result, null, 2));
  };

  const createLocationEscrow = async () => {
    if (!demo) return;
    const result = await postJson<{ escrow: LocationEscrow }>(
      `${backendUrl}/families/location-escrow/create`,
      {
        seed: demo.wallets.refugee.seed,
        destination: demo.wallets.refugee.address,
        amountXrp: escrowAmount,
        finishAfterSeconds: 3600,
        locationCondition: escrowLocation,
      }
    );
    setLocationEscrow(result.escrow);
    setLocationStatus("Location escrow created.");
  };

  const finishLocationEscrow = async () => {
    if (!demo || !locationEscrow) return;
    const result = await postJson(`${backendUrl}/families/location-escrow/finish`, {
      seed: demo.wallets.refugee.seed,
      escrowId: locationEscrow.id,
      locationMatch,
    });
    setLocationStatus(JSON.stringify(result, null, 2));
  };

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
    pullDistance.current = 0;
  };

  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    const dy = touch.clientY - touchStart.current.y;
    if (contentRef.current && contentRef.current.scrollTop <= 0 && dy > 0) {
      pullDistance.current = dy;
      setPulling(dy > 40);
    }
  };

  const onTouchEnd = async (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    if (pullDistance.current > 60) {
      await refreshHome();
    }
    setPulling(false);
    if (Math.abs(dx) > 60 && Math.abs(dy) < 40) {
      const currentIndex = tabOrder.indexOf(activeTab);
      const nextIndex = dx < 0 ? currentIndex + 1 : currentIndex - 1;
      const nextTab = tabOrder[nextIndex];
      if (nextTab) {
        void router.push(`/community/${nextTab}`);
      }
    }
  };

  const leafletHead = (
    <Head>
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      />
    </Head>
  );
  if (!isAuthed) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-10">
        {leafletHead}
        <div className="mx-auto max-w-md space-y-6 rounded-3xl bg-white p-6 shadow-xl">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.3em] text-muted">Community access</p>
            <h1 className="text-2xl font-semibold text-ink">Enter your phone + PIN.</h1>
            <p className="text-sm text-muted">Biometrics can be enabled later.</p>
          </div>
          <div className="space-y-3">
            <label className="text-xs uppercase tracking-[0.2em] text-muted">Phone</label>
            <input
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
            <label className="text-xs uppercase tracking-[0.2em] text-muted">PIN</label>
            <input
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              type="password"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
            />
            {sessionError ? <p className="text-xs text-red-600">{sessionError}</p> : null}
            <button
              className="w-full rounded-full bg-blue-600 py-2 text-sm font-semibold text-white"
              onClick={login}
            >
              Enter community portal
            </button>
            <Link className="block text-center text-sm text-blue-600" href="/">
              Back to portal selection
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      {leafletHead}
      <div className="mx-auto flex max-w-[480px] flex-col gap-4">
        <header className="flex items-center justify-between rounded-3xl bg-white px-4 py-3 shadow-sm">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted">Community</p>
            <h1 className="text-lg font-semibold text-ink capitalize">{activeTab}</h1>
            <p className="text-xs text-muted">{tabNotes[activeTab]}</p>
          </div>
          <div className="space-y-1 text-right text-xs text-muted">
            <p>{isOnline ? "Online" : "Offline"}</p>
            <button
              className="rounded-full border border-slate-200 px-3 py-1 text-xs"
              onClick={() => setIsOnline((prev) => !prev)}
            >
              Toggle
            </button>
          </div>
        </header>

        <div
          ref={contentRef}
          className="flex-1 space-y-4 pb-24"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {pulling ? (
            <div className="rounded-2xl bg-blue-50 px-4 py-2 text-center text-xs text-blue-600">
              Release to refresh
            </div>
          ) : null}

          {activeTab === "home" ? (
            <>
              {!demo ? (
                <section className="rounded-3xl bg-white p-4 shadow-sm">
                  <p className="text-xs uppercase tracking-[0.3em] text-muted">
                    No community wallet yet
                  </p>
                  <p className="mt-2 text-sm text-ink">
                    Register at the kiosk, then load the member here.
                  </p>
                  <button
                    className="mt-3 w-full rounded-full border border-blue-200 py-2 text-sm text-blue-700"
                    onClick={loadFromRegistration}
                  >
                    Load from registration
                  </button>
                  {loadNote ? <p className="mt-2 text-xs text-muted">{loadNote}</p> : null}
                </section>
              ) : null}
              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Suggested order</p>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between rounded-2xl bg-blue-50 px-3 py-2">
                    <span>1. Refresh balances</span>
                    <button
                      className="text-xs font-semibold text-blue-700"
                      onClick={refreshBalances}
                      disabled={isRefreshing}
                    >
                      {isRefreshing ? "Refreshing..." : "Refresh"}
                    </button>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl bg-blue-50 px-3 py-2">
                    <span>2. Link bank (Banking tab)</span>
                    <button
                      className="text-xs font-semibold text-blue-700"
                      onClick={() => router.push("/community/banking")}
                    >
                      Open
                    </button>
                  </div>
                  <div className="flex items-center justify-between rounded-2xl bg-blue-50 px-3 py-2">
                    <span>3. Join family code (Family tab)</span>
                    <button
                      className="text-xs font-semibold text-blue-700"
                      onClick={() => router.push("/community/family")}
                    >
                      Open
                    </button>
                  </div>
                </div>
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Balance</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-blue-50 p-3">
                    <p className="text-xs text-muted">XRP</p>
                    <p className="text-lg font-semibold text-ink">
                      {balances?.xrp ?? "--"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-blue-50 p-3">
                    <p className="text-xs text-muted">RLUSD</p>
                    <p className="text-lg font-semibold text-ink">
                      {balances?.issued.find((line) => line.currency === "RLUSD")?.balance ??
                        "--"}
                    </p>
                  </div>
                </div>
                <button
                  className="mt-3 w-full rounded-full border border-blue-200 py-2 text-sm text-blue-700"
                  onClick={refreshBalances}
                  disabled={isRefreshing}
                >
                  {isRefreshing ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600" />
                      Refreshing...
                    </span>
                  ) : (
                    "Refresh balances"
                  )}
                </button>
                {balanceNote ? <p className="mt-2 text-xs text-muted">{balanceNote}</p> : null}
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Quick actions</p>
                <p className="mt-1 text-xs text-muted">
                  Pay a merchant, show QR to request help, or hold for SOS.
                </p>
                <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
                  <button
                    className="rounded-2xl bg-blue-600 py-2 text-white"
                    onClick={() => setRequestVisible(false)}
                  >
                    Pay
                  </button>
                  <button
                    className="rounded-2xl border border-blue-200 py-2 text-blue-700"
                    onClick={() => setRequestVisible((prev) => !prev)}
                  >
                    Request
                  </button>
                  <button
                    className="rounded-2xl border border-orange-300 py-2 text-orange-600"
                    onPointerDown={startSosHold}
                    onPointerUp={cancelSosHold}
                    onPointerLeave={cancelSosHold}
                  >
                    Hold SOS
                  </button>
                </div>
                <div className="mt-4 space-y-3">
                  <label className="text-xs uppercase tracking-[0.2em] text-muted">
                    Send payment
                  </label>
                  <input
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="Recipient address"
                    value={payTo}
                    onChange={(event) => setPayTo(event.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={payAmount}
                      onChange={(event) => setPayAmount(event.target.value)}
                    />
                    <select
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={payCurrency}
                      onChange={(event) => setPayCurrency(event.target.value)}
                    >
                      <option value="XRP">XRP</option>
                      <option value="RLUSD">RLUSD</option>
                    </select>
                  </div>
                <button
                  className="w-full rounded-full bg-blue-600 py-2 text-sm font-semibold text-white"
                  onClick={sendPayment}
                  disabled={!payTo || isSendingPayment}
                >
                  {isSendingPayment ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-300 border-t-white" />
                      Sending...
                    </span>
                  ) : (
                    "Send payment"
                  )}
                </button>
                  {payStatus ? (
                    <p className="text-xs text-muted">{payStatus}</p>
                  ) : null}
                  {paymentHistory.length ? (
                    <div className="mt-3 rounded-2xl bg-blue-50 p-3 text-xs text-muted">
                      <p className="text-xs uppercase tracking-[0.2em] text-muted">
                        Payment history
                      </p>
                      <div className="mt-2 space-y-1">
                        {paymentHistory.slice(0, 4).map((entry, index) => (
                          <p key={`${entry.to}-${entry.at}-${index}`}>
                            {entry.amount} {entry.currency} →{" "}
                            {entry.to.slice(0, 6)}... ({entry.status} at {entry.at})
                          </p>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {payDetails ? (
                    <details className="mt-2 text-xs text-muted">
                      <summary className="cursor-pointer">View transaction details</summary>
                      <pre className="mt-2 max-h-40 overflow-auto rounded-xl bg-slate-900 p-3 text-[11px] text-slate-100">
                        {payDetails}
                      </pre>
                    </details>
                  ) : null}
                </div>
                {requestVisible && demo ? (
                  <div className="mt-4 rounded-2xl bg-blue-50 p-4 text-center">
                    <QRCodeSVG value={demo.wallets.refugee.address} size={140} />
                    <p className="mt-2 text-xs text-muted">Scan to send funds</p>
                  </div>
                ) : null}
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Aid release</p>
                <p className="mt-2 text-sm text-ink">
                  {timeLeft === null ? "--" : `Next in ${formatDuration(timeLeft)}`}
                </p>
                <p className="mt-1 text-xs text-muted">Escrow funds release automatically.</p>
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Crisis tools</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  SOS message
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={sosMessage}
                  onChange={(event) => setSosMessage(event.target.value)}
                />
                <button
                  className={`mt-3 w-full rounded-full py-2 text-sm ${
                    isHoldingSos
                      ? "bg-orange-500 text-white"
                      : "border border-orange-300 text-orange-600"
                  }`}
                  onPointerDown={startSosHold}
                  onPointerUp={cancelSosHold}
                  onPointerLeave={cancelSosHold}
                >
                  {isHoldingSos ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-ping rounded-full bg-white/80" />
                      Holding...
                    </span>
                  ) : (
                    "Hold to send SOS"
                  )}
                </button>
                {sosStatus ? <p className="mt-2 text-xs text-muted">{sosStatus}</p> : null}
                <button
                  className="mt-3 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                  onClick={syncQueue}
                  disabled={!isOnline || queue.length === 0 || isSyncing}
                >
                  {isSyncing ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-300 border-t-white" />
                      Syncing...
                    </span>
                  ) : (
                    `Sync queued actions (${queue.length})`
                  )}
                </button>
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">
                  Emergency voucher
                </p>
                <p className="mt-2 text-xs text-muted">
                  Generate a QR voucher for offline cash-out at aid points.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <input
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    value={voucherAmount}
                    onChange={(event) => setVoucherAmount(event.target.value)}
                  />
                  <select
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    value={voucherCurrency}
                    onChange={(event) => setVoucherCurrency(event.target.value)}
                  >
                    <option value="XRP">XRP</option>
                    <option value="RLUSD">RLUSD</option>
                  </select>
                </div>
                <button
                  className="mt-4 w-full rounded-full border border-orange-300 py-2 text-sm text-orange-600"
                  onClick={createVoucher}
                >
                  Create voucher
                </button>
                {voucher ? (
                  <div className="mt-3 rounded-2xl bg-orange-50 p-3 text-center">
                    <QRCodeSVG
                      value={JSON.stringify({
                        id: voucher.id,
                        amount: voucher.amount,
                        currency: voucher.currency,
                      })}
                      size={140}
                    />
                    <p className="mt-2 text-xs text-muted">Voucher ID: {voucher.id}</p>
                  </div>
                ) : null}
                {voucherStatus ? <p className="mt-2 text-xs text-muted">{voucherStatus}</p> : null}
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Recent activity</p>
                <div className="mt-3 space-y-2 text-sm text-muted">
                  {activity.length ? (
                    activity.map((entry, index) => (
                      <p key={`${entry}-${index}`}>{entry}</p>
                    ))
                  ) : (
                    <p>No recent actions yet.</p>
                  )}
                </div>
              </section>
            </>
          ) : null}
          {activeTab === "banking" ? (
            <>
              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Bank link</p>
                <p className="mt-1 text-xs text-blue-600">Step 1 of 3</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Bank name
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Account ID
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={accountId}
                  onChange={(event) => setAccountId(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Verified balance (USD)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={balanceUsd}
                  onChange={(event) => setBalanceUsd(event.target.value)}
                />
                <button
                  className="mt-4 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                  onClick={linkBank}
                  disabled={isLinkingBank}
                >
                  {isLinkingBank ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-300 border-t-white" />
                      Linking...
                    </span>
                  ) : (
                    "Link bank account"
                  )}
                </button>
                {bankLink ? (
                  <div className="mt-4 rounded-2xl bg-blue-50 p-3 text-sm">
                    <p className="text-xs text-muted">Bank hash</p>
                    <p className="break-all text-xs">{bankLink.hash}</p>
                    <p className="mt-2 text-xs text-muted">
                      Proof NFT: {bankLink.proofNftId ?? "-"}
                    </p>
                    <p className="mt-2 text-xs text-muted">Status: {bankLink.status}</p>
                  </div>
                ) : null}
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Crisis trigger</p>
                <p className="mt-1 text-xs text-blue-600">Step 2 of 3</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Conversion rate (USD/XRP)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={conversionRate}
                  onChange={(event) => setConversionRate(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Biometric code (demo: SAFE)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={biometricCode}
                  onChange={(event) => setBiometricCode(event.target.value)}
                  placeholder="SAFE"
                />
                <button
                  className="mt-4 w-full rounded-full bg-orange-500 py-2 text-sm text-white"
                  onClick={triggerBank}
                  disabled={isTriggeringBank}
                >
                  {isTriggeringBank ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-orange-200 border-t-white" />
                      Converting...
                    </span>
                  ) : (
                    "Convert to XRP + mint proof"
                  )}
                </button>
                <button
                  className="mt-3 w-full rounded-full border border-slate-200 py-2 text-sm text-slate-600"
                  onClick={redeemBank}
                >
                  Post-war redemption
                </button>
                {bankStatus ? <p className="mt-2 text-xs text-muted">{bankStatus}</p> : null}
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">
                  Wealth preservation
                </p>
                <p className="mt-1 text-xs text-blue-600">Step 3 of 3 (optional)</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Total assets (USD)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={wealthTotal}
                  onChange={(event) => setWealthTotal(event.target.value)}
                />
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-muted">
                      Inflation / month
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={inflationRate}
                      onChange={(event) => setInflationRate(event.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.2em] text-muted">
                      Months
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={wealthMonths}
                      onChange={(event) => setWealthMonths(event.target.value)}
                    />
                  </div>
                </div>
                <button
                  className="mt-4 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                  onClick={calculateWealth}
                  disabled={isCalculatingWealth}
                >
                  {isCalculatingWealth ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-300 border-t-white" />
                      Calculating...
                    </span>
                  ) : (
                    "Calculate preservation"
                  )}
                </button>
                {wealthStatus ? <p className="mt-2 text-xs text-muted">{wealthStatus}</p> : null}
                {wealthResult ? (
                  <div className="mt-3 rounded-2xl bg-blue-50 p-3 text-sm">
                    <p className="text-xs text-muted">Preserved XRP</p>
                    <p className="text-lg font-semibold text-ink">
                      {wealthResult.preservedXrp.toFixed(4)} XRP
                    </p>
                    <div className="mt-2 text-xs text-muted">
                      {wealthResult.allocation.map((item) => (
                        <p key={item.category}>
                          {item.category}: ${item.amountUsd}
                        </p>
                      ))}
                    </div>
                    {wealthResult.timeline.length ? (
                      <p className="mt-2 text-xs text-muted">
                        Month {wealthResult.timeline.length}: local $
                        {wealthResult.timeline[wealthResult.timeline.length - 1].localCurrency} vs
                        XRP ${wealthResult.timeline[wealthResult.timeline.length - 1].xrpPreserved}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </section>
            </>
          ) : null}

          {activeTab === "market" ? (
            <>
              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Property NFT</p>
                <p className="mt-1 text-xs text-blue-600">Step 1 of 2</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Property label
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={propertyLabel}
                  onChange={(event) => setPropertyLabel(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Pre-war value (USD)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={propertyValue}
                  onChange={(event) => setPropertyValue(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Coordinates
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={propertyCoords}
                  onChange={(event) => setPropertyCoords(event.target.value)}
                />
                <button
                  className="mt-4 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                  onClick={mintProperty}
                >
                  Mint property NFT
                </button>
                <div className="mt-3 space-y-2 text-sm text-muted">
                  {propertyAssets.length ? (
                    propertyAssets.map((asset) => (
                      <div key={asset.id} className="rounded-xl bg-blue-50 p-3">
                        <p className="text-sm text-ink">{asset.label}</p>
                        <p className="text-xs">NFT: {asset.nftId ?? "-"}</p>
                      </div>
                    ))
                  ) : (
                    <p>No property NFTs yet.</p>
                  )}
                </div>
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Skills</p>
                <p className="mt-1 text-xs text-blue-600">Step 2 of 2</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Issuer seed (aid partner)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={issuerSeed}
                  onChange={(event) => setIssuerSeed(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Token currency
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={skillCurrency}
                  onChange={(event) => setSkillCurrency(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Total hours
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={skillHours}
                  onChange={(event) => setSkillHours(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Hourly rate (USD)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={skillRate}
                  onChange={(event) => setSkillRate(event.target.value)}
                />
                <button
                  className="mt-4 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                  onClick={mintSkill}
                >
                  Issue skill tokens
                </button>
                <div className="mt-3 space-y-2 text-sm text-muted">
                  {skillTokens.length ? (
                    skillTokens.map((token) => (
                      <div key={token.id} className="rounded-xl bg-blue-50 p-3">
                        <p className="text-sm text-ink">{token.currency}</p>
                        <p className="text-xs">{token.hours} hours</p>
                      </div>
                    ))
                  ) : (
                    <p>No skill tokens yet.</p>
                  )}
                </div>
              </section>

              <details className="rounded-3xl bg-white p-4 shadow-sm">
                <summary className="cursor-pointer list-none text-sm font-semibold text-ink">
                  List on marketplace (optional)
                </summary>
                <p className="mt-2 text-xs text-muted">
                  Use this after you mint property or skill tokens.
                </p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Asset type
                </label>
                <select
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={listAssetType}
                  onChange={(event) => setListAssetType(event.target.value)}
                >
                  <option value="property">Property NFT</option>
                  <option value="skill">Skill token</option>
                </select>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Token / NFT ID
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={listTokenId}
                  onChange={(event) => setListTokenId(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Price (XRP)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={listPrice}
                  onChange={(event) => setListPrice(event.target.value)}
                />
                {listAssetType === "skill" ? (
                  <>
                    <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                      Token amount
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={listAmount}
                      onChange={(event) => setListAmount(event.target.value)}
                    />
                    <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                      Currency
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={listCurrency}
                      onChange={(event) => setListCurrency(event.target.value)}
                    />
                    <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                      Issuer
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={listIssuer}
                      onChange={(event) => setListIssuer(event.target.value)}
                    />
                  </>
                ) : null}
                <button
                  className="mt-4 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                  onClick={listAsset}
                >
                  List asset
                </button>
                <button
                  className="mt-3 w-full rounded-full border border-slate-200 py-2 text-sm text-slate-600"
                  onClick={refreshMarket}
                >
                  Refresh listings
                </button>
                <div className="mt-3 space-y-2 text-sm text-muted">
                  {listings.length ? (
                    listings.map((listing) => (
                      <div key={listing.id} className="rounded-xl bg-blue-50 p-3">
                        <p className="text-sm text-ink">{listing.assetType}</p>
                        <p className="text-xs">Price: {listing.priceXrp} XRP</p>
                      </div>
                    ))
                  ) : (
                    <p>No listings yet.</p>
                  )}
                </div>
              </details>
            </>
          ) : null}
          {activeTab === "family" ? (
            <>
              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Family circle</p>
                <p className="mt-1 text-xs text-blue-600">Step 1 of 2</p>
                <p className="mt-2 text-xs text-muted">
                  Use the family code from Aid Partner or Registration Desk.
                </p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Family code
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={familyCode}
                  onChange={(event) => setFamilyCode(event.target.value)}
                  placeholder="FAM-XXXXXX"
                />
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <button
                    className="rounded-full bg-blue-600 py-2 text-white"
                    onClick={joinFamily}
                    disabled={!familyCode}
                  >
                    Join family
                  </button>
                  <button
                    className="rounded-full border border-slate-200 py-2 text-slate-600"
                    onClick={refreshFamily}
                    disabled={!familyCode}
                  >
                    Refresh
                  </button>
                </div>
                {familyStatus ? <p className="mt-2 text-xs text-muted">{familyStatus}</p> : null}
                {familySummary ? (
                  <div className="mt-3 rounded-2xl bg-blue-50 p-3 text-sm">
                    <p className="text-xs text-muted">Household total</p>
                    <p className="text-lg font-semibold text-ink">
                      {familySummary.total.toFixed(2)} {familySummary.currency}
                    </p>
                    <div className="mt-2 space-y-1 text-xs text-muted">
                      {familySummary.members.map((member) => (
                        <p key={member.address}>
                          {member.label ?? "Member"}: {member.balance}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">
                  Transfer within family
                </p>
                <p className="mt-1 text-xs text-blue-600">Step 2 of 2</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Recipient
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={transferTo}
                  onChange={(event) => setTransferTo(event.target.value)}
                  placeholder="r..."
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Amount (RLUSD)
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={transferAmount}
                  onChange={(event) => setTransferAmount(event.target.value)}
                />
                <button
                  className="mt-4 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                  onClick={transferFamily}
                  disabled={!transferTo || !familyCode}
                >
                  Send transfer
                </button>
              </section>

              <details className="rounded-3xl bg-white p-4 shadow-sm">
                <summary className="cursor-pointer list-none text-sm font-semibold text-ink">
                  Advanced protections & location (optional)
                </summary>
                <div className="mt-3 space-y-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-muted">
                      Family location map
                    </p>
                    <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200">
                      <MapContainer
                        center={[31.5204, 74.3587]}
                        zoom={12}
                        scrollWheelZoom={false}
                        style={{ height: 180, width: "100%" }}
                      >
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        <CircleMarker
                          center={[31.5204, 74.3587]}
                          radius={6}
                          pathOptions={{ color: "#2563eb" }}
                        />
                      </MapContainer>
                    </div>
                    <p className="mt-2 text-xs text-muted">Location sharing is opt-in.</p>
                  </div>

                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-muted">
                      Guardian approvals
                    </p>
                    <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                      Guardian address
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={guardianAddress}
                      onChange={(event) => setGuardianAddress(event.target.value)}
                      placeholder="r..."
                    />
                    <button
                      className="mt-4 w-full rounded-full border border-slate-200 py-2 text-sm text-slate-600"
                      onClick={setupMultisig}
                    >
                      Require 2 signatures
                    </button>
                    {multisigStatus ? (
                      <pre className="mt-3 whitespace-pre-wrap text-xs text-muted">
                        {multisigStatus}
                      </pre>
                    ) : null}
                  </div>

                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-muted">
                      Cross-border remittance
                    </p>
                    <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                      Destination
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={remitAddress}
                      onChange={(event) => setRemitAddress(event.target.value)}
                      placeholder="r..."
                    />
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <input
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        value={remitAmount}
                        onChange={(event) => setRemitAmount(event.target.value)}
                        placeholder="Amount XRP"
                      />
                      <input
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        value={remitMemo}
                        onChange={(event) => setRemitMemo(event.target.value)}
                        placeholder="Memo"
                      />
                    </div>
                    <button
                      className="mt-4 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                      onClick={sendRemittance}
                      disabled={!remitAddress}
                    >
                      Send remittance
                    </button>
                    {remitStatus ? (
                      <pre className="mt-3 whitespace-pre-wrap text-xs text-muted">
                        {remitStatus}
                      </pre>
                    ) : null}
                  </div>

                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-muted">Reunion escrow</p>
                    <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                      Release location
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={escrowLocation}
                      onChange={(event) => setEscrowLocation(event.target.value)}
                    />
                    <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                      Amount (XRP)
                    </label>
                    <input
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      value={escrowAmount}
                      onChange={(event) => setEscrowAmount(event.target.value)}
                    />
                    <button
                      className="mt-4 w-full rounded-full border border-slate-200 py-2 text-sm text-slate-600"
                      onClick={createLocationEscrow}
                    >
                      Create location escrow
                    </button>
                    {locationEscrow ? (
                      <div className="mt-3 rounded-2xl bg-blue-50 p-3 text-sm">
                        <p className="text-xs text-muted">Condition</p>
                        <p className="text-sm text-ink">{locationEscrow.locationCondition}</p>
                      </div>
                    ) : null}
                    <label className="mt-3 flex items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={locationMatch}
                        onChange={(event) => setLocationMatch(event.target.checked)}
                      />
                      Location match confirmed
                    </label>
                    <button
                      className="mt-2 w-full rounded-full bg-blue-600 py-2 text-sm text-white"
                      onClick={finishLocationEscrow}
                      disabled={!locationEscrow}
                    >
                      Release escrow
                    </button>
                    {locationStatus ? (
                      <p className="mt-2 text-xs text-muted">{locationStatus}</p>
                    ) : null}
                  </div>
                </div>
              </details>
            </>
          ) : null}

          {activeTab === "settings" ? (
            <>
              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Profile & identity</p>
                <p className="mt-2 text-sm text-ink">
                  Wallet: {demo?.wallets.refugee.address ?? "--"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Recovery ID: {demo?.identity?.refugeeId ?? "--"}
                </p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Display name
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">Security</p>
                <label className="mt-3 flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={biometricEnabled}
                    onChange={(event) => setBiometricEnabled(event.target.checked)}
                  />
                  Enable biometric confirmations
                </label>
                <p className="mt-2 text-xs text-muted">
                  Biometric checks gate high-value transfers and bank conversions.
                </p>
                <button
                  className="mt-3 w-full rounded-full border border-slate-200 py-2 text-sm text-slate-600"
                  onClick={logout}
                >
                  Log out
                </button>
              </section>

              <section className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs uppercase tracking-[0.3em] text-muted">App settings</p>
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Backend URL
                </label>
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={backendUrl}
                  onChange={(event) => setBackendUrl(event.target.value)}
                />
                <label className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">
                  Language
                </label>
                <select
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                >
                  <option value="English">English</option>
                  <option value="Arabic">Arabic</option>
                  <option value="French">French</option>
                </select>
                <Link className="mt-3 block text-sm text-blue-600" href="/kiosk">
                  Go to registration / recovery desk
                </Link>
              </section>
            </>
          ) : null}
        </div>

        <nav className="fixed bottom-0 left-0 right-0 border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[480px] items-center justify-between px-4 py-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              const baseClass = active ? "text-blue-600" : "text-slate-400";
              const labelClass = active ? "text-blue-600" : "text-slate-500";
              return (
                <button
                  key={tab.id}
                  className="flex flex-col items-center gap-1 text-xs"
                  onClick={() => router.push(`/community/${tab.id}`)}
                >
                  <span className={`h-5 w-5 ${baseClass}`}>
                    {tab.id === "home" ? (
                      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                        <path
                          d="M4 11l8-6 8 6v8a1 1 0 01-1 1h-5v-5H10v5H5a1 1 0 01-1-1v-8z"
                          fill="currentColor"
                        />
                      </svg>
                    ) : null}
                    {tab.id === "banking" ? (
                      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                        <path
                          d="M4 10h16v8H4v-8zm2 0V7l6-3 6 3v3"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                    {tab.id === "market" ? (
                      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                        <path
                          d="M7 6h10l1.5 4H5.5L7 6zm-1 4h12l-1 10H7L6 10z"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                    {tab.id === "family" ? (
                      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                        <path
                          d="M4 10l8-6 8 6v9a1 1 0 01-1 1h-5v-5H10v5H5a1 1 0 01-1-1v-9z"
                          fill="currentColor"
                        />
                      </svg>
                    ) : null}
                    {tab.id === "settings" ? (
                      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                        <path
                          d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm8.5 3.5l-1.7-.4a6.6 6.6 0 00-.7-1.6l1-1.4-2-2-1.4 1a6.6 6.6 0 00-1.6-.7L12.5 3h-3l-.4 1.7a6.6 6.6 0 00-1.6.7l-1.4-1-2 2 1 1.4a6.6 6.6 0 00-.7 1.6L3 12.5v3l1.7.4a6.6 6.6 0 00.7 1.6l-1 1.4 2 2 1.4-1a6.6 6.6 0 001.6.7l.4 1.7h3l.4-1.7a6.6 6.6 0 001.6-.7l1.4 1 2-2-1-1.4a6.6 6.6 0 00.7-1.6l1.7-.4v-3z"
                          fill="currentColor"
                        />
                      </svg>
                    ) : null}
                  </span>
                  <span className={`text-[11px] ${labelClass}`}>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
