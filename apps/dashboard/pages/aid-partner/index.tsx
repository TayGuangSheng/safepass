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
  network: string;
  wallets: {
    ngo: WalletInfo;
    refugee: WalletInfo;
  };
  trustline: {
    hash: string | null;
    account: string;
  };
  rlusdIssue: {
    hash: string | null;
    issuer: string;
    currency: string;
    amount: string;
  };
  escrow: {
    hash: string | null;
    offerSequence: number | null;
    finishAfter: number;
    finishAfterUnix: number;
    amountXrp: string;
  };
  identity: {
    hash: string | null;
    refugeeId: string;
    refugeeIdHash: string;
    domainValue: string;
    credential: {
      id: string;
      uri: string;
      hash: string;
    };
  };
};

type Family = {
  id: string;
  code: string;
  name: string;
  members: { address: string; label?: string }[];
};

type IconProps = { className?: string };

const IconFlow = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" width="18" height="18">
    <path
      d="M6 7h6v4H6zM12 13h6v4h-6zM6 13h4v4H6z"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

const IconDisburse = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" width="18" height="18">
    <path
      d="M4 6h16a2 2 0 012 2v1H2V8a2 2 0 012-2zm-2 6h20v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4zm5 2h4"
      fill="currentColor"
    />
  </svg>
);

const IconFamily = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" width="18" height="18">
    <path
      d="M4 10l8-6 8 6v9a1 1 0 01-1 1h-5v-5H10v5H5a1 1 0 01-1-1v-9z"
      fill="currentColor"
    />
  </svg>
);

const IconQr = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" width="18" height="18">
    <path
      d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"
      fill="currentColor"
    />
    <path d="M14 14h2v2h-2zM18 16h2v4h-4v-2h2z" fill="currentColor" />
  </svg>
);

const IconBank = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" width="18" height="18">
    <path
      d="M4 10h16v8H4v-8zm2 0V7l6-3 6 3v3"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const IconUsers = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" width="18" height="18">
    <path
      d="M8 11a3 3 0 100-6 3 3 0 000 6zm8 1a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 7-5s7 2 7 5v1H3v-1zm12 0c0-1.7-.7-3.2-1.8-4.2 3.2.4 5.8 2.2 5.8 4.2v1h-4v-1z"
      fill="currentColor"
    />
  </svg>
);

const IconReport = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" width="18" height="18">
    <path
      d="M5 19V9m5 10V5m5 14v-7m5 7v-3"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

const QRCodeSVG = dynamic(async () => (await import("qrcode.react")).QRCodeSVG, {
  ssr: false,
});

const DEFAULT_BACKEND = "http://localhost:4000";
const EXPLORER_BASE = "https://devnet.xrpl.org";
const STORAGE_KEY = "safepass_demo";
const ISSUER_KEY = "safepass_issuer";
const REG_KEY = "safepass_registered";
const SESSION_KEY = "safepass_aid_session";

type RegisteredMember = {
  wallet: WalletInfo;
  identity: { refugeeId: string };
};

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

export default function AidPartner() {
  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND);
  const [demo, setDemo] = useState<DemoResponse | null>(null);
  const [balances, setBalances] = useState<BalanceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [organization, setOrganization] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [twofa, setTwofa] = useState("");
  const [isAuthed, setIsAuthed] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [familyName, setFamilyName] = useState("Family Circle");
  const [family, setFamily] = useState<Family | null>(null);
  const [memberLabel, setMemberLabel] = useState("Primary caregiver");
  const [familyError, setFamilyError] = useState<string | null>(null);
  const [issuerWallet, setIssuerWallet] = useState<WalletInfo | null>(null);
  const [registered, setRegistered] = useState<RegisteredMember | null>(null);
  const [manualAmount, setManualAmount] = useState("50");
  const [manualEscrowXrp, setManualEscrowXrp] = useState("1");
  const [manualEscrowSeconds, setManualEscrowSeconds] = useState("3600");
  const [manualResult, setManualResult] = useState("");
  const [manualStatus, setManualStatus] = useState("");
  const [manualStatusType, setManualStatusType] = useState<"success" | "error" | "info">(
    "info"
  );
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const issuerRaw = localStorage.getItem(ISSUER_KEY);
    if (issuerRaw) {
      setIssuerWallet(JSON.parse(issuerRaw) as WalletInfo);
    }
    const regRaw = localStorage.getItem(REG_KEY);
    if (regRaw) {
      setRegistered(JSON.parse(regRaw) as RegisteredMember);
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

  const login = () => {
    if (!organization || !username || !password || !twofa) {
      setSessionError("Enter organization, username, password, and 2FA.");
      return;
    }
    const expiresAt = Date.now() + 2 * 60 * 60 * 1000;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ expiresAt }));
    setIsAuthed(true);
    setSessionError("");
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setIsAuthed(false);
  };

  const timeLeft = useMemo(() => {
    if (!demo) return null;
    const msLeft = demo.escrow.finishAfterUnix * 1000 - now;
    return msLeft;
  }, [demo, now]);

  const refreshBalances = async (address?: string) => {
    const target = address ?? demo?.wallets.refugee.address;
    if (!target) return;
    const data = await getJson<BalanceResponse>(`${backendUrl}/accounts/${target}/balances`);
    setBalances(data);
  };

  const runDemo = async () => {
    setLoading(true);
    setDemoError(null);
    try {
      const data = await postJson<DemoResponse>(`${backendUrl}/demo/setup`, {});
      setDemo(data);
      await refreshBalances(data.wallets.refugee.address);
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        localStorage.setItem(ISSUER_KEY, JSON.stringify(data.wallets.ngo));
        setIssuerWallet(data.wallets.ngo);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setDemoError(message);
    } finally {
      setLoading(false);
    }
  };

  const createIssuerWallet = async () => {
    setManualResult("");
    setManualStatus("Creating issuer wallet...");
    setManualStatusType("info");
    try {
      const data = await postJson<WalletInfo>(`${backendUrl}/wallets`, {});
      setIssuerWallet(data);
      if (typeof window !== "undefined") {
        localStorage.setItem(ISSUER_KEY, JSON.stringify(data));
      }
      setManualStatus("Issuer wallet created.");
      setManualStatusType("success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setManualResult(JSON.stringify({ error: message }, null, 2));
      setManualStatus(message);
      setManualStatusType("error");
    }
  };

  const loadRegisteredMember = () => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(REG_KEY);
    if (!raw) {
      setManualResult(JSON.stringify({ error: "No registration found." }, null, 2));
      setManualStatus("No registration found.");
      setManualStatusType("error");
      return;
    }
    setRegistered(JSON.parse(raw) as RegisteredMember);
    setManualStatus("Registration loaded.");
    setManualStatusType("success");
  };

  const setTrustlineManual = async () => {
    if (!issuerWallet || !registered) return;
    setManualResult("");
    setManualStatus("Setting trustline...");
    setManualStatusType("info");
    try {
      const result = await postJson(`${backendUrl}/wallets/trustline`, {
        seed: registered.wallet.seed,
        issuer: issuerWallet.address,
        currency: "RLUSD",
        limit: "100000",
      });
      setManualResult(JSON.stringify(result, null, 2));
      setManualStatus("Trustline created.");
      setManualStatusType("success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setManualResult(JSON.stringify({ error: message }, null, 2));
      setManualStatus(message);
      setManualStatusType("error");
    }
  };

  const issueRlusdManual = async () => {
    if (!issuerWallet || !registered) return;
    setManualResult("");
    setManualStatus("Issuing RLUSD...");
    setManualStatusType("info");
    try {
      const result = await postJson(`${backendUrl}/rlusd/issue`, {
        issuerSeed: issuerWallet.seed,
        destination: registered.wallet.address,
        amount: manualAmount,
        currency: "RLUSD",
      });
      setManualResult(JSON.stringify(result, null, 2));
      setManualStatus("RLUSD issued.");
      setManualStatusType("success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setManualResult(JSON.stringify({ error: message }, null, 2));
      setManualStatus(message);
      setManualStatusType("error");
    }
  };

  const createEscrowManual = async () => {
    if (!issuerWallet || !registered) return;
    setManualResult("");
    setManualStatus("Scheduling escrow...");
    setManualStatusType("info");
    try {
      const result = await postJson(`${backendUrl}/escrow/create`, {
        seed: issuerWallet.seed,
        destination: registered.wallet.address,
        amountXrp: manualEscrowXrp,
        finishAfterSeconds: Number(manualEscrowSeconds),
      });
      setManualResult(JSON.stringify(result, null, 2));
      setManualStatus("Escrow scheduled.");
      setManualStatusType("success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setManualResult(JSON.stringify({ error: message }, null, 2));
      setManualStatus(message);
      setManualStatusType("error");
    }
  };

  const createFamilyGroup = async () => {
    if (!demo) return;
    setFamilyError(null);
    try {
      const data = await postJson<{ family: Family }>(`${backendUrl}/families/create`, {
        name: familyName,
        members: [
          {
            address: demo.wallets.refugee.address,
            label: memberLabel,
          },
        ],
      });
      setFamily(data.family);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setFamilyError(message);
    }
  };

  const addFamilyMember = async () => {
    if (!demo || !family) return;
    setFamilyError(null);
    try {
      const data = await postJson<{ family: Family }>(`${backendUrl}/families/add-member`, {
        familyIdOrCode: family.code,
        address: demo.wallets.refugee.address,
        label: memberLabel,
      });
      setFamily(data.family);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setFamilyError(message);
    }
  };

  if (!isAuthed) {
    return (
      <div className="page">
        <header className="header">
          <div>
            <p className="kicker">Aid Partner Login</p>
            <h1>Set up aid with clear, guided steps.</h1>
            <p className="subline">
              This portal is for NGOs and aid staff. It creates identities, disburses
              RLUSD, and schedules aid on XRPL.
            </p>
          </div>
        </header>

        <section className="login">
          <label>Organization</label>
          <input
            value={organization}
            onChange={(event) => setOrganization(event.target.value)}
          />
          <label>Username</label>
          <input value={username} onChange={(event) => setUsername(event.target.value)} />
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <label>2FA code</label>
          <input value={twofa} onChange={(event) => setTwofa(event.target.value)} />
          {sessionError ? <p className="error">{sessionError}</p> : null}
          <button className="primary" onClick={login}>
            Enter dashboard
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
          <p className="kicker">Aid Partner Dashboard</p>
          <h1>Set up identity, then disburse aid with guardrails.</h1>
          <p className="subline">
            Follow the guided setup flow, then register and disburse aid in sequence.
          </p>
        </div>
        <div className="backend">
          <label>Backend URL</label>
          <input
            value={backendUrl}
            onChange={(event) => setBackendUrl(event.target.value)}
          />
          <button className="ghost" onClick={logout}>
            Log out
          </button>
          {demoError ? <p className="error">{demoError}</p> : null}
        </div>
      </header>

      <main className="dashboard">
        <section className="stats">
          {[
            {
              label: "Active beneficiaries",
              value: demo ? "1" : "--",
              meta: "live wallets",
            },
            {
              label: "Aid issued today",
              value: "RLUSD 250",
              meta: "disbursed",
            },
            {
              label: "Escrows pending",
              value: "3",
              meta: "scheduled",
            },
            {
              label: "Avg settlement",
              value: "3s",
              meta: "XRPL confirmation",
            },
          ].map((stat) => (
            <div key={stat.label} className="stat-card">
              <p className="stat-label">{stat.label}</p>
              <p className="stat-value">{stat.value}</p>
              <p className="stat-meta">{stat.meta}</p>
            </div>
          ))}
        </section>

        <div className="dashboard-grid">
          <div className="column">
            <p className="section-title">Operations</p>
            <section className="panel">
          <div className="panel-head">
            <IconFlow className="icon" />
            <h2>Guided setup flow</h2>
          </div>
          <div className="step-list">
            {[
              {
                title: "Wallets funded",
                detail: demo
                  ? `Aid partner: ${demo.wallets.ngo.address} | Community: ${demo.wallets.refugee.address}`
                  : "Pending",
                hash: null,
              },
              {
                title: "Trustline created",
                detail: "Allows issued RLUSD payments",
                hash: demo?.trustline.hash ?? null,
              },
              {
                title: "RLUSD issued",
                detail: "Stable aid sent to the community wallet",
                hash: demo?.rlusdIssue.hash ?? null,
              },
              {
                title: "Escrow scheduled",
                detail: "Locks release until the aid date",
                hash: demo?.escrow.hash ?? null,
              },
              {
                title: "Identity pointer stored",
                detail: "Recovery ID attached on XRPL",
                hash: demo?.identity.hash ?? null,
              },
            ].map((step) => (
              <div key={step.title} className={`step ${step.hash || demo ? "done" : "pending"}`}>
                <div>
                  <p className="step-title">{step.title}</p>
                  <p className="step-desc">{step.detail}</p>
                </div>
                {step.hash ? (
                  <a
                    className="hash"
                    href={`${EXPLORER_BASE}/transactions/${step.hash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View TX
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconDisburse className="icon" />
            <h2>Registration + disbursement</h2>
          </div>
          <p className="hint">
            Use this when a person was registered first, then you disburse aid later.
          </p>
          <button className="ghost" onClick={createIssuerWallet}>
            Create issuer wallet
          </button>
          <button className="ghost" onClick={loadRegisteredMember}>
            Load registered member
          </button>
          <p className="mono">Issuer: {issuerWallet?.address ?? "-"}</p>
          <p className="mono">Member: {registered?.wallet.address ?? "-"}</p>
          <p className="mono">Recovery ID: {registered?.identity.refugeeId ?? "-"}</p>
          <label>RLUSD amount</label>
          <input value={manualAmount} onChange={(event) => setManualAmount(event.target.value)} />
          <label>Escrow XRP amount</label>
          <input
            value={manualEscrowXrp}
            onChange={(event) => setManualEscrowXrp(event.target.value)}
          />
          <label>Escrow lock (seconds)</label>
          <input
            value={manualEscrowSeconds}
            onChange={(event) => setManualEscrowSeconds(event.target.value)}
          />
          <div className="button-row">
            <button className="primary" onClick={setTrustlineManual} disabled={!issuerWallet || !registered}>
              Set trustline
            </button>
            <button className="primary" onClick={issueRlusdManual} disabled={!issuerWallet || !registered}>
              Issue RLUSD
            </button>
            <button className="primary" onClick={createEscrowManual} disabled={!issuerWallet || !registered}>
              Create escrow
            </button>
          </div>
          {manualStatus ? (
            <p className={`status ${manualStatusType}`}>{manualStatus}</p>
          ) : null}
          {manualResult ? (
            <details className="result-details">
              <summary>View transaction details</summary>
              <pre className="result">{manualResult}</pre>
            </details>
          ) : null}
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconFamily className="icon" />
            <h2>Family circle</h2>
          </div>
          <p>Link households so family members can share balances safely.</p>
          <label>Family name</label>
          <input value={familyName} onChange={(event) => setFamilyName(event.target.value)} />
          <label>Member label</label>
          <input value={memberLabel} onChange={(event) => setMemberLabel(event.target.value)} />
          <button className="primary" onClick={createFamilyGroup} disabled={!demo}>
            Create family circle
          </button>
          <button className="ghost" onClick={addFamilyMember} disabled={!demo || !family}>
            Add current member
          </button>
          {family ? (
            <div className="family-meta">
              <p className="mono">Family code: {family.code}</p>
              <ul className="list">
                {family.members.map((member) => (
                  <li key={member.address}>
                    {member.label ?? "Member"}: {member.address}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {familyError ? <p className="error">{familyError}</p> : null}
        </section>
          </div>

          <div className="column">
            <p className="section-title">Oversight</p>

        <section className="panel">
          <div className="panel-head">
            <IconUsers className="icon" />
            <h2>User management</h2>
          </div>
          <p className="hint">Review beneficiary accounts and status at a glance.</p>
          <div className="step-list">
            {[
              { label: "Active beneficiaries", value: demo ? "1 live" : "Pending" },
              { label: "Pending approvals", value: "2 queued" },
              { label: "Suspicious flags", value: "0 alerts" },
            ].map((item) => (
              <div key={item.label} className="step">
                <div>
                  <p className="step-title">{item.label}</p>
                  <p className="step-desc">{item.value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconReport className="icon" />
            <h2>Bulk operations</h2>
          </div>
          <p className="hint">
            Use CSV uploads to issue aid in batches and schedule escrow releases.
          </p>
          <label>Batch file (CSV)</label>
          <input type="file" />
          <label>Action</label>
          <select>
            <option value="issue">Issue RLUSD</option>
            <option value="escrow">Schedule escrow</option>
            <option value="freeze">Freeze suspicious account</option>
          </select>
          <button className="primary" type="button">
            Run batch
          </button>
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconQr className="icon" />
            <h2>Community handoff</h2>
          </div>
          <p>
            Share the portal with the community member so they can see their balance and
            pay at aid points.
          </p>
          <Link className="primary" href="/community/home">
            Open community portal
          </Link>
          <div className="handoff-card">
            <div>
              <p className="label">Community wallet</p>
              <p className="mono">{demo?.wallets.refugee.address ?? "-"}</p>
              <p className="label">Escrow release</p>
              <p>{timeLeft === null ? "-" : formatDuration(timeLeft)}</p>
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
            </div>
            <div className="qr">
              {demo?.wallets.refugee.address ? (
                <QRCodeSVG value={demo.wallets.refugee.address} size={132} />
              ) : (
                <div className="qr-placeholder">QR</div>
              )}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconBank className="icon" />
            <h2>Bank escape desk</h2>
          </div>
          <p>Prepare pre-war bank proofs and trigger XRP conversion when crisis hits.</p>
          <Link className="primary" href="/community/banking">
            Open bank escape
          </Link>
          <Link className="secondary" href="/community/market">
            Open asset marketplace
          </Link>
        </section>
          </div>
        </div>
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

        .dashboard {
          display: grid;
          gap: 20px;
        }

        .stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 12px;
        }

        .stat-card {
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 14px 16px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
          display: grid;
          gap: 6px;
        }

        .stat-label {
          margin: 0;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.16em;
          color: var(--muted);
        }

        .stat-value {
          margin: 0;
          font-size: 20px;
          font-weight: 700;
          color: var(--ink);
        }

        .stat-meta {
          margin: 0;
          font-size: 12px;
          color: var(--muted);
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.9fr);
          gap: 20px;
          align-items: start;
        }

        .column {
          display: grid;
          gap: 20px;
        }

        .section-title {
          margin: 0;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.2em;
          color: var(--muted);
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

        .step-list {
          display: grid;
          gap: 12px;
        }

        .step {
          border-radius: 16px;
          padding: 14px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          flex-wrap: wrap;
        }

        .step > div {
          min-width: 0;
        }

        .step.done {
          border-color: #86efac;
          background: #f0fdf4;
        }

        .step-title {
          margin: 0;
          font-weight: 600;
        }

        .step-desc {
          margin: 0;
          color: var(--muted);
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .hash {
          font-size: 12px;
          color: var(--sea);
          text-decoration: none;
          white-space: nowrap;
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

        select {
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 10px 12px;
          background: #fff;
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
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .ghost {
          background: transparent;
          border: 1px solid #cbd5f5;
          color: inherit;
        }

        .button-row {
          display: grid;
          gap: 8px;
        }

        .hint {
          font-size: 12px;
          color: var(--muted);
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

        .family-meta {
          background: #fff7ed;
          border-radius: 12px;
          padding: 12px;
          border: 1px solid #fed7aa;
          display: grid;
          gap: 8px;
        }

        .handoff-card {
          background: #0b1b2c;
          color: #f8fafc;
          border-radius: 18px;
          padding: 16px;
          display: flex;
          gap: 16px;
          justify-content: space-between;
        }

        .handoff-card > div:first-child {
          display: grid;
          gap: 8px;
        }

        .handoff-card p {
          margin: 0;
        }

        .qr {
          background: #f8fafc;
          padding: 12px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 156px;
        }

        .qr-placeholder {
          width: 132px;
          height: 132px;
          border: 2px dashed #94a3b8;
          color: #64748b;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
        }

        .label {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: #94a3b8;
          margin: 0;
        }

        .status {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          border-radius: 999px;
          font-size: 12px;
          margin: 6px 0 0;
        }

        .status.success {
          background: #ecfdf3;
          color: #065f46;
          border: 1px solid #a7f3d0;
        }

        .status.error {
          background: #fef2f2;
          color: #b91c1c;
          border: 1px solid #fecaca;
        }

        .status.info {
          background: #eff6ff;
          color: #1d4ed8;
          border: 1px solid #bfdbfe;
        }

        .result-details {
          margin: 8px 0 0;
        }

        .result-details summary {
          cursor: pointer;
          font-size: 12px;
          color: var(--muted);
        }

        .result {
          background: #0b1120;
          color: #f8fafc;
          padding: 12px;
          border-radius: 12px;
          margin: 0;
          font-size: 11px;
          max-height: 180px;
          overflow: auto;
        }

        .error {
          color: #b91c1c;
          font-size: 12px;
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

          .dashboard-grid {
            grid-template-columns: 1fr;
          }

          .handoff-card {
            flex-direction: column;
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
