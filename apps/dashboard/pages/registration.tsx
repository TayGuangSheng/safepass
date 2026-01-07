import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

type RegistrationResponse = {
  wallet: {
    address: string;
    seed: string;
    balance: string;
  };
  identity: {
    refugeeId: string;
    refugeeIdHash: string;
    domainValue: string;
    credential: {
      id: string;
      uri: string;
      hash: string;
    };
  };
  trustline: { hash: string | null; account: string } | null;
  family: { code: string; name: string } | null;
};

type IconProps = { className?: string };

const IconId = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M4 7a3 3 0 013-3h10a3 3 0 013 3v10a3 3 0 01-3 3H7a3 3 0 01-3-3V7zm6 3a2 2 0 104 0 2 2 0 00-4 0zm-3 7c.6-2 2.5-3 5-3s4.4 1 5 3"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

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

const QRCodeSVG = dynamic(async () => (await import("qrcode.react")).QRCodeSVG, {
  ssr: false,
});

const DEFAULT_BACKEND = "http://localhost:4000";
const ISSUER_KEY = "safepass_issuer";
const REG_KEY = "safepass_registered";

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

export default function RegistrationDesk() {
  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND);
  const [fullName, setFullName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [familySize, setFamilySize] = useState("4");
  const [recoveryId, setRecoveryId] = useState("");
  const [issuerAddress, setIssuerAddress] = useState("");
  const [result, setResult] = useState<RegistrationResponse | null>(null);
  const [error, setError] = useState("");

  const loadIssuer = () => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(ISSUER_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { address: string };
    setIssuerAddress(parsed.address);
  };

  const register = async () => {
    setError("");
    try {
      const payload = {
        name: fullName,
        familyName: familyName || undefined,
        familySize: familySize ? Number(familySize) : undefined,
        recoveryId: recoveryId || undefined,
        issuerAddress: issuerAddress || undefined,
      };
      const data = await postJson<RegistrationResponse>(
        `${backendUrl}/onboarding/register`,
        payload
      );
      setResult(data);
      if (typeof window !== "undefined") {
        localStorage.setItem(REG_KEY, JSON.stringify(data));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
    }
  };

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="kicker">Registration Desk</p>
          <h1>Register a new account and attach identity.</h1>
          <p className="subline">
            This creates a wallet, funds it on devnet, and stores a recovery ID.
          </p>
        </div>
        <div className="backend">
          <label>Backend URL</label>
          <input
            value={backendUrl}
            onChange={(event) => setBackendUrl(event.target.value)}
          />
          <button className="ghost" onClick={loadIssuer}>
            Load issuer from aid partner
          </button>
        </div>
      </header>

      <main className="grid">
        <section className="panel">
          <div className="panel-head">
            <IconId className="icon" />
            <h2>Person details</h2>
          </div>
          <label>Full name</label>
          <input value={fullName} onChange={(event) => setFullName(event.target.value)} />
          <label>Recovery ID (optional)</label>
          <input value={recoveryId} onChange={(event) => setRecoveryId(event.target.value)} />
          <p className="hint">Use a code that can be remembered at an aid station.</p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconFamily className="icon" />
            <h2>Family details</h2>
          </div>
          <label>Family name (optional)</label>
          <input value={familyName} onChange={(event) => setFamilyName(event.target.value)} />
          <label>Family size (optional)</label>
          <input value={familySize} onChange={(event) => setFamilySize(event.target.value)} />
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconWallet className="icon" />
            <h2>Issuer link</h2>
          </div>
          <label>Issuer address (optional)</label>
          <input
            value={issuerAddress}
            onChange={(event) => setIssuerAddress(event.target.value)}
            placeholder="r..."
          />
          <p className="hint">
            This preps a trustline so RLUSD can be issued after registration.
          </p>
          <button className="primary" onClick={register} disabled={!fullName}>
            Create account
          </button>
          {error ? <p className="error">{error}</p> : null}
        </section>

        <section className="panel">
          <h2>Result</h2>
          {result ? (
            <div className="result-card">
              <p className="label">Address</p>
              <p className="mono">{result.wallet.address}</p>
              <p className="label">Seed (demo only)</p>
              <p className="mono">{result.wallet.seed}</p>
              <p className="label">Recovery ID</p>
              <p className="mono">{result.identity.refugeeId}</p>
              <p className="label">Family code</p>
              <p className="mono">{result.family?.code ?? "-"}</p>
              <div className="qr">
                <QRCodeSVG value={result.wallet.address} size={140} />
              </div>
              <Link className="secondary" href="/aid-partner">
                Go to Aid Partner portal
              </Link>
            </div>
          ) : (
            <p>No registration yet.</p>
          )}
        </section>
      </main>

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
          color: #b45309;
        }

        .backend input {
          width: 100%;
          border: none;
          padding: 8px 10px;
          border-radius: 10px;
          background: #fff;
          font-size: 14px;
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

        .panel-head {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .panel-head h2 {
          margin: 0;
        }

        :global(.panel-head .icon) {
          width: 12px;
          height: 12px;
          color: #b45309;
          display: block;
          flex: 0 0 auto;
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

        .ghost {
          background: transparent;
          border: 1px solid #cbd5f5;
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
        }

        .qr {
          background: #f8fafc;
          padding: 12px;
          border-radius: 12px;
          display: inline-flex;
        }

        .result-card {
          display: grid;
          gap: 8px;
        }

        .result-card p {
          margin: 0;
        }

        .hint {
          font-size: 12px;
          color: var(--muted);
        }

        .error {
          color: #b91c1c;
          font-size: 12px;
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
