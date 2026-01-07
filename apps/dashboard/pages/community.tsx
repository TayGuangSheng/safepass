import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

type WalletInfo = {
  address: string;
  seed: string;
  balance: string;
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

type DemoResponse = {
  wallets: {
    ngo: WalletInfo;
    refugee: WalletInfo;
  };
  escrow: {
    offerSequence: number | null;
    finishAfterUnix: number;
  };
  identity?: {
    refugeeId?: string;
    refugeeIdHash?: string;
  };
};

type Family = {
  id: string;
  code: string;
  name: string;
  members: { address: string; label?: string }[];
};

type FamilySummary = {
  family: Family;
  currency: string;
  issuer: string | null;
  total: number;
  members: { address: string; label?: string; balance: string }[];
};

type OfflinePayment = {
  id: string;
  destination: string;
  amount: string;
  currency: string;
  issuer?: string;
  createdAt: string;
};

type IconProps = { className?: string };

const IconWallet = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M4 7a3 3 0 013-3h10a3 3 0 013 3v1H7a2 2 0 000 4h13v5a3 3 0 01-3 3H7a3 3 0 01-3-3V7zm15 6h-3a1 1 0 100 2h3v-2z"
      fill="currentColor"
    />
  </svg>
);

const IconFamily = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M4 10l8-6 8 6v9a1 1 0 01-1 1h-5v-5H10v5H5a1 1 0 01-1-1v-9z"
      fill="currentColor"
    />
  </svg>
);

const IconTransfer = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M7 7h10l-2.5-2.5M17 17H7l2.5 2.5"
      stroke="currentColor"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconPay = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M4 6h16a2 2 0 012 2v1H2V8a2 2 0 012-2zm-2 6h20v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4zm5 2h4"
      fill="currentColor"
    />
  </svg>
);

const IconClock = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 4a8 8 0 100 16 8 8 0 000-16zm1 4v5l3 2"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const QRCodeSVG = dynamic(async () => (await import("qrcode.react")).QRCodeSVG, {
  ssr: false,
});

const DEFAULT_BACKEND = "http://localhost:4000";
const EXPLORER_BASE = "https://devnet.xrpl.org";
const STORAGE_KEY = "safepass_demo";
const OFFLINE_KEY = "safepass_offline_payments";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(text || "Request failed");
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
  return `offline-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function Community() {
  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND);
  const [displayName, setDisplayName] = useState("");
  const [entered, setEntered] = useState(false);
  const [demo, setDemo] = useState<DemoResponse | null>(null);
  const [balances, setBalances] = useState<BalanceResponse | null>(null);
  const [claimStatus, setClaimStatus] = useState<string>("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [families, setFamilies] = useState<Family[]>([]);
  const [familyCode, setFamilyCode] = useState("");
  const [familyError, setFamilyError] = useState<string | null>(null);
  const [familySummary, setFamilySummary] = useState<FamilySummary | null>(null);
  const [selectedFamily, setSelectedFamily] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("5");
  const [transferStatus, setTransferStatus] = useState("");
  const [offlineMode, setOfflineMode] = useState(false);
  const [merchantAddress, setMerchantAddress] = useState("");
  const [offlineAmount, setOfflineAmount] = useState("5");
  const [offlineQueue, setOfflineQueue] = useState<OfflinePayment[]>([]);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(OFFLINE_KEY);
    if (raw) {
      setOfflineQueue(JSON.parse(raw) as OfflinePayment[]);
    }
  }, []);

  const timeLeft = useMemo(() => {
    if (!demo) return null;
    const msLeft = demo.escrow.finishAfterUnix * 1000 - now;
    return msLeft;
  }, [demo, now]);

  const ledgerRlusd = useMemo(() => {
    const value = balances?.issued.find((line) => line.currency === "RLUSD")?.balance;
    const amount = Number(value ?? 0);
    return Number.isFinite(amount) ? amount : 0;
  }, [balances]);

  const queuedRlusd = useMemo(() => {
    const total = offlineQueue.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    return Number.isFinite(total) ? total : 0;
  }, [offlineQueue]);

  const availableRlusd = Math.max(ledgerRlusd - queuedRlusd, 0);

  const refreshBalances = async (address?: string) => {
    const target = address ?? demo?.wallets.refugee.address;
    if (!target) return;
    const data = await getJson<BalanceResponse>(`${backendUrl}/accounts/${target}/balances`);
    setBalances(data);
  };

  const loadFromStorage = () => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setLoadError("No aid setup yet. Ask an aid partner to run the demo first.");
      return;
    }
    setLoadError(null);
    const parsed = JSON.parse(raw) as DemoResponse;
    setDemo(parsed);
    void refreshBalances(parsed.wallets.refugee.address);
    void fetchFamilies(parsed.wallets.refugee.address);
  };

  const fetchFamilies = async (address: string) => {
    try {
      const data = await getJson<{ families: Family[] }>(
        `${backendUrl}/families/by-address/${address}`
      );
      setFamilies(data.families);
      if (data.families.length && !selectedFamily) {
        setSelectedFamily(data.families[0].code);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setFamilyError(message);
    }
  };

  const refreshFamilySummary = async (code?: string) => {
    if (!code) return;
    try {
      const issuer = demo?.wallets.ngo.address;
      const query = new URLSearchParams({ currency: "RLUSD" });
      if (issuer) {
        query.set("issuer", issuer);
      }
      const data = await getJson<FamilySummary>(
        `${backendUrl}/families/summary/${code}?${query.toString()}`
      );
      setFamilySummary(data);
      if (!transferTo && data.members.length) {
        setTransferTo(data.members[0].address);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setFamilyError(message);
    }
  };

  const joinFamily = async () => {
    if (!demo || !familyCode) return;
    setFamilyError(null);
    try {
      const data = await postJson<{ family: Family }>(`${backendUrl}/families/add-member`, {
        familyIdOrCode: familyCode,
        address: demo.wallets.refugee.address,
        label: displayName || "Member",
      });
      setFamilies((prev) => {
        const others = prev.filter((family) => family.id !== data.family.id);
        return [...others, data.family];
      });
      setSelectedFamily(data.family.code);
      setFamilyCode("");
      void refreshFamilySummary(data.family.code);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setFamilyError(message);
    }
  };

  const transferWithinFamily = async () => {
    if (!demo || !selectedFamily || !transferTo) return;
    setTransferStatus("Sending...");
    try {
      const payload = {
        familyIdOrCode: selectedFamily,
        seed: demo.wallets.refugee.seed,
        toAddress: transferTo,
        amount: transferAmount,
        currency: "RLUSD",
        issuer: demo.wallets.ngo.address,
      };
      const result = await postJson(`${backendUrl}/families/transfer`, payload);
      setTransferStatus(JSON.stringify(result, null, 2));
      await refreshBalances(demo.wallets.refugee.address);
      await refreshFamilySummary(selectedFamily);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setTransferStatus(JSON.stringify({ error: message }, null, 2));
    }
  };

  const claimEscrow = async () => {
    if (!demo || !demo.escrow.offerSequence) return;
    setClaimStatus("Claiming...");
    try {
      const result = await postJson(`${backendUrl}/escrow/finish`, {
        seed: demo.wallets.refugee.seed,
        owner: demo.wallets.ngo.address,
        offerSequence: demo.escrow.offerSequence,
      });
      setClaimStatus(JSON.stringify(result, null, 2));
      await refreshBalances(demo.wallets.refugee.address);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setClaimStatus(JSON.stringify({ error: message }, null, 2));
    }
  };

  const saveOfflineQueue = (queue: OfflinePayment[]) => {
    if (typeof window === "undefined") return;
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(queue));
    setOfflineQueue(queue);
  };

  const createOfflinePayment = () => {
    if (!merchantAddress || !offlineAmount) return;
    setOfflineError(null);
    const amountValue = Number(offlineAmount);
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setOfflineError("Enter a valid amount.");
      return;
    }
    if (!balances) {
      setOfflineError("Load balances before creating offline payments.");
      return;
    }
    if (amountValue > availableRlusd) {
      setOfflineError("Not enough available RLUSD. Reduce the amount.");
      return;
    }
    const payment: OfflinePayment = {
      id: makeId(),
      destination: merchantAddress,
      amount: offlineAmount,
      currency: "RLUSD",
      issuer: demo?.wallets.ngo.address,
      createdAt: new Date().toISOString(),
    };
    saveOfflineQueue([payment, ...offlineQueue]);
    setMerchantAddress("");
  };

  const syncOfflinePayments = async () => {
    if (!demo || offlineQueue.length === 0) return;
    setClaimStatus("Syncing offline payments...");
    try {
      const result = await postJson(`${backendUrl}/offline/payments`, {
        seed: demo.wallets.refugee.seed,
        payments: offlineQueue.map((payment) => ({
          destination: payment.destination,
          amount: payment.amount,
          currency: payment.currency,
          issuer: payment.issuer,
        })),
      });
      setClaimStatus(JSON.stringify(result, null, 2));
      saveOfflineQueue([]);
      await refreshBalances(demo.wallets.refugee.address);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setClaimStatus(JSON.stringify({ error: message }, null, 2));
    }
  };

  if (!entered) {
    return (
      <div className="page">
        <header className="header">
          <div>
            <p className="kicker">Community Portal</p>
            <h1>Welcome. Your aid stays with you.</h1>
            <p className="subline">
              Log in to see balances, pay at aid points, and claim scheduled aid.
            </p>
          </div>
        </header>

        <section className="login">
          <label>Preferred name</label>
          <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
          <label>Access phrase (demo only)</label>
          <input placeholder="Optional" />
          <button
            className="primary"
            onClick={() => setEntered(true)}
            disabled={!displayName}
          >
            Enter portal
          </button>
          <Link className="secondary" href="/">
            Back to portal selection
          </Link>
        </section>

        <style jsx global>{`
          @import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&display=swap");

          :root {
            --ink: #0b1b2c;
            --muted: #546678;
            --card: #ffffff;
            --accent: #f59e0b;
            --accent-dark: #b45309;
            --sea: #0ea5e9;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            font-family: "Space Grotesk", sans-serif;
            background: radial-gradient(circle at top, #fff7ed 0%, #e0f2fe 35%, #e2e8f0 70%);
            color: var(--ink);
          }
        `}</style>

        <style jsx>{`
          .page {
            min-height: 100vh;
            padding: 48px 40px 60px;
          }

          .header {
            max-width: 640px;
            margin-bottom: 28px;
          }

          h1 {
            font-size: 34px;
            margin: 8px 0 12px;
          }

          .kicker {
            text-transform: uppercase;
            letter-spacing: 0.22em;
            font-size: 12px;
            margin: 0;
            color: var(--muted);
          }

          .subline {
            color: var(--muted);
            margin: 0;
          }

          .login {
            background: var(--card);
            border-radius: 20px;
            padding: 24px;
            max-width: 420px;
            display: grid;
            gap: 12px;
            box-shadow: 0 18px 50px rgba(15, 23, 42, 0.08);
          }

          label {
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.12em;
            color: var(--muted);
          }

          input {
            width: 100%;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 10px 12px;
          }

          button {
            border: none;
            border-radius: 999px;
            padding: 10px 16px;
            font-weight: 600;
            cursor: pointer;
          }

          .primary {
            background: var(--accent);
            color: var(--ink);
          }

          .secondary {
            background: transparent;
            border: 1px solid var(--sea);
            color: var(--sea);
            text-decoration: none;
            text-align: center;
            padding: 10px 16px;
            border-radius: 999px;
            font-weight: 600;
          }

          button:disabled {
            opacity: 0.6;
            cursor: not-allowed;
          }

          @media (max-width: 720px) {
            .page {
              padding: 32px 24px 48px;
            }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="kicker">Community Portal</p>
          <h1>Welcome, {displayName}.</h1>
          <p className="subline">
            Your wallet is yours. Use this page to check balances, pay, and claim aid.
          </p>
        </div>
        <div className="backend">
          <label>Backend URL</label>
          <input
            value={backendUrl}
            onChange={(event) => setBackendUrl(event.target.value)}
          />
          <button className="primary" onClick={loadFromStorage}>
            Load latest aid setup
          </button>
          <label className="toggle">
            <input
              type="checkbox"
              checked={offlineMode}
              onChange={(event) => setOfflineMode(event.target.checked)}
            />
            Offline mode
          </label>
          {loadError ? <p className="error">{loadError}</p> : null}
        </div>
      </header>

      <main className="grid">
        <section className="panel">
          <div className="panel-head">
            <IconWallet className="icon" />
            <h2>Your wallet</h2>
          </div>
          <p className="label">Address</p>
          <p className="mono">{demo?.wallets.refugee.address ?? "-"}</p>
          <p className="label">Seed (demo only)</p>
          <p className="mono">{demo?.wallets.refugee.seed ?? "-"}</p>
          <p className="label">Recovery ID</p>
          <p className="mono">{demo?.identity?.refugeeId ?? "-"}</p>
          {demo?.wallets.refugee.address ? (
            <a
              className="link"
              href={`${EXPLORER_BASE}/accounts/${demo.wallets.refugee.address}`}
              target="_blank"
              rel="noreferrer"
            >
              View on XRPL explorer
            </a>
          ) : null}
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconFamily className="icon" />
            <h2>Family circle</h2>
          </div>
          <p>Join your family code to share a household balance.</p>
          <label>Family code</label>
          <input
            value={familyCode}
            onChange={(event) => setFamilyCode(event.target.value)}
            placeholder="FAM-XXXXXX"
          />
          <button className="primary" onClick={joinFamily} disabled={!demo || !familyCode}>
            Join family
          </button>
          {familyError ? <p className="error">{familyError}</p> : null}
          {families.length ? (
            <ul className="list">
              {families.map((family) => (
                <li key={family.id}>
                  {family.name} ({family.code})
                </li>
              ))}
            </ul>
          ) : (
            <p>No family groups yet.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconTransfer className="icon" />
            <h2>Family balance + transfers</h2>
          </div>
          <label>Active family</label>
          <select
            value={selectedFamily}
            onChange={(event) => {
              setSelectedFamily(event.target.value);
              void refreshFamilySummary(event.target.value);
            }}
          >
            <option value="">Select family</option>
            {families.map((family) => (
              <option key={family.id} value={family.code}>
                {family.name} ({family.code})
              </option>
            ))}
          </select>
          <button className="ghost" onClick={() => refreshFamilySummary(selectedFamily)}>
            Refresh family total
          </button>
          {familySummary ? (
            <div className="family-summary">
              <p className="total">Total RLUSD: {familySummary.total.toFixed(2)}</p>
              <ul className="list">
                {familySummary.members.map((member) => (
                  <li key={member.address}>
                    {member.label ?? "Member"}: {member.balance}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p>No family summary yet.</p>
          )}
          <label>Send to family member</label>
          <select value={transferTo} onChange={(event) => setTransferTo(event.target.value)}>
            <option value="">Select member</option>
            {familySummary?.members.map((member) => (
              <option key={member.address} value={member.address}>
                {member.label ?? member.address}
              </option>
            ))}
          </select>
          <label>Amount (RLUSD)</label>
          <input
            value={transferAmount}
            onChange={(event) => setTransferAmount(event.target.value)}
          />
          <button
            className="primary"
            onClick={transferWithinFamily}
            disabled={!transferTo || !selectedFamily}
          >
            Transfer within family
          </button>
          {transferStatus ? <pre className="result">{transferStatus}</pre> : null}
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconWallet className="icon" />
            <h2>Balances</h2>
          </div>
          <button className="ghost" onClick={() => refreshBalances()}>
            Refresh balances
          </button>
          <div className="balance">
            <p>XRP: {balances?.xrp ?? "-"}</p>
            <p>
              RLUSD: {
                balances?.issued.find((line) => line.currency === "RLUSD")?.balance ??
                "-"
              }
            </p>
          </div>
        </section>

        {offlineMode ? (
          <section className="panel">
            <div className="panel-head">
              <IconPay className="icon" />
              <h2>Offline payment QR</h2>
            </div>
            <p>
              Show this QR at a distribution point. It syncs once the network returns.
            </p>
            <label>Merchant address</label>
            <input
              value={merchantAddress}
              onChange={(event) => setMerchantAddress(event.target.value)}
              placeholder="r..."
            />
            <label>Amount (RLUSD)</label>
            <input
              value={offlineAmount}
              onChange={(event) => setOfflineAmount(event.target.value)}
            />
            <button className="primary" onClick={createOfflinePayment} disabled={!demo}>
              Create offline payment
            </button>
            <div className="balance">
              <p>Ledger RLUSD: {balances ? ledgerRlusd.toFixed(2) : "-"}</p>
              <p>Reserved offline: {queuedRlusd.toFixed(2)}</p>
              <p>Available now: {balances ? availableRlusd.toFixed(2) : "-"}</p>
            </div>
            {offlineError ? <p className="error">{offlineError}</p> : null}
            {merchantAddress && demo?.wallets.refugee.address ? (
              <div className="qr">
                <QRCodeSVG
                  value={JSON.stringify({
                    from: demo.wallets.refugee.address,
                    to: merchantAddress,
                    amount: offlineAmount,
                    currency: "RLUSD",
                  })}
                  size={144}
                />
              </div>
            ) : null}
            <div className="offline-list">
              <h3>Pending offline payments</h3>
              {offlineQueue.length ? (
                <ul className="list">
                  {offlineQueue.map((payment) => (
                    <li key={payment.id}>
                      {payment.amount} RLUSD → {payment.destination}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No offline payments queued.</p>
              )}
              <button className="ghost" onClick={syncOfflinePayments} disabled={!demo}>
                Sync when online
              </button>
            </div>
          </section>
        ) : (
          <section className="panel muted-panel">
            <div className="panel-head">
              <IconPay className="icon" />
              <h2>Offline payments</h2>
            </div>
            <p>
              Turn on Offline mode to generate QR payments without internet access.
            </p>
          </section>
        )}

        <section className="panel">
          <div className="panel-head">
            <IconClock className="icon" />
            <h2>Aid schedule</h2>
          </div>
          <p>Release in: {timeLeft === null ? "-" : formatDuration(timeLeft)}</p>
          <p className="mono">Offer sequence: {demo?.escrow.offerSequence ?? "-"}</p>
          <button className="primary" onClick={claimEscrow} disabled={!demo}>
            Claim now
          </button>
          <button className="ghost" onClick={() => refreshBalances()}>
            Check again
          </button>
          {claimStatus ? <pre className="result">{claimStatus}</pre> : null}
        </section>
      </main>

      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&display=swap");

        :root {
          --ink: #0b1b2c;
          --muted: #546678;
          --card: #ffffff;
          --accent: #f59e0b;
          --accent-dark: #b45309;
          --sea: #0ea5e9;
        }

        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          font-family: "Space Grotesk", sans-serif;
          background: radial-gradient(circle at top, #fff7ed 0%, #e0f2fe 35%, #e2e8f0 70%);
          color: var(--ink);
        }
      `}</style>

      <style jsx>{`
        .page {
          min-height: 100vh;
          padding: 32px 40px 60px;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 24px;
          margin-bottom: 32px;
        }

        h1 {
          font-size: 34px;
          margin: 8px 0 12px;
        }

        .kicker {
          text-transform: uppercase;
          letter-spacing: 0.22em;
          font-size: 12px;
          margin: 0;
          color: var(--muted);
        }

        .subline {
          max-width: 520px;
          color: var(--muted);
          margin: 0;
        }

        .backend {
          background: #fff7ed;
          padding: 16px;
          border-radius: 16px;
          border: 1px solid #fed7aa;
          min-width: 260px;
          display: grid;
          gap: 10px;
        }

        .backend label {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.16em;
          color: var(--accent-dark);
        }

        .backend input {
          width: 100%;
          border: none;
          padding: 8px 10px;
          border-radius: 10px;
          background: #fff;
          font-size: 14px;
        }

        .toggle {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: var(--accent-dark);
        }

        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 20px;
          align-items: start;
        }

        .panel {
          background: var(--card);
          border-radius: 22px;
          padding: 24px;
          box-shadow: 0 18px 50px rgba(15, 23, 42, 0.08);
          display: grid;
          gap: 12px;
          align-content: start;
        }

        .panel > * {
          margin: 0;
        }

        .muted-panel {
          background: #f8fafc;
          color: var(--muted);
          border: 1px dashed #cbd5f5;
        }

        .panel-head {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .panel-head h2 {
          margin: 0;
        }

        .icon {
          width: 12px;
          height: 12px;
          color: #b45309;
        }

        .label {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: var(--muted);
          margin: 0;
        }

        .mono {
          font-family: "Courier New", monospace;
          font-size: 12px;
          word-break: break-all;
          margin: 0;
        }

        .balance {
          display: grid;
          gap: 6px;
          margin: 0;
        }

        .link {
          color: var(--sea);
          text-decoration: none;
          font-size: 14px;
        }

        button {
          border: none;
          border-radius: 999px;
          padding: 10px 16px;
          font-weight: 600;
          cursor: pointer;
        }

        select {
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 10px 12px;
          background: #fff;
        }

        .primary {
          background: var(--accent);
          color: var(--ink);
        }

        .ghost {
          background: transparent;
          border: 1px solid #cbd5f5;
          color: inherit;
          margin: 0;
        }

        .error {
          color: #b91c1c;
          font-size: 12px;
        }

        .result {
          background: #0b1120;
          color: #f8fafc;
          padding: 12px;
          border-radius: 12px;
          margin: 0;
          font-size: 12px;
          overflow-x: auto;
        }

        .qr {
          background: #f8fafc;
          padding: 12px;
          border-radius: 12px;
          display: inline-flex;
          margin: 0;
        }

        .offline-list {
          display: grid;
          gap: 8px;
          margin: 0;
        }

        .offline-list h3,
        .offline-list p {
          margin: 0;
        }

        .family-summary {
          display: grid;
          gap: 8px;
          margin: 0;
        }

        .family-summary p {
          margin: 0;
        }

        .total {
          font-weight: 600;
        }

        .list {
          padding-left: 18px;
          margin: 0;
        }

        @media (max-width: 980px) {
          .header {
            flex-direction: column;
            align-items: flex-start;
          }
        }

        @media (max-width: 720px) {
          .page {
            padding: 24px;
          }
        }
      `}</style>
    </div>
  );
}
