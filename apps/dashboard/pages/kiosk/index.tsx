import { useEffect, useMemo, useState } from "react";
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

const IconRegister = ({ className }: IconProps) => (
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

const IconRecovery = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M4 7a3 3 0 013-3h10a3 3 0 013 3v10a3 3 0 01-3 3H7a3 3 0 01-3-3V7zm5 5h6M9 15h4"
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
const ISSUER_KEY = "safepass_issuer";
const REG_KEY = "safepass_registered";
const SESSION_MS = 15 * 60 * 1000;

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

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

export default function KioskDesk() {
  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND);
  const [activePanel, setActivePanel] = useState<"register" | "recovery">("register");
  const [expiresAt, setExpiresAt] = useState(Date.now() + SESSION_MS);
  const [now, setNow] = useState(Date.now());

  const [fullName, setFullName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [familySize, setFamilySize] = useState("4");
  const [recoveryId, setRecoveryId] = useState("");
  const [issuerAddress, setIssuerAddress] = useState("");
  const [registerResult, setRegisterResult] = useState<RegistrationResponse | null>(null);
  const [registerError, setRegisterError] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  const [recoveryInput, setRecoveryInput] = useState("");
  const [biometricCode, setBiometricCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [recoveryResult, setRecoveryResult] = useState("");
  const [recoveryError, setRecoveryError] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (Date.now() < expiresAt) return;
    setFullName("");
    setFamilyName("");
    setFamilySize("4");
    setRecoveryId("");
    setRegisterResult(null);
    setRegisterError("");
    setRecoveryInput("");
    setBiometricCode("");
    setChallengeId("");
    setRecoveryResult("");
    setRecoveryError("");
    setExpiresAt(Date.now() + SESSION_MS);
  }, [expiresAt, now]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const issuerRaw = localStorage.getItem(ISSUER_KEY);
    if (issuerRaw) {
      const issuer = JSON.parse(issuerRaw) as { address: string };
      setIssuerAddress(issuer.address);
    }
  }, []);

  const bumpSession = () => setExpiresAt(Date.now() + SESSION_MS);

  const register = async () => {
    setRegisterError("");
    setRegisterResult(null);
    setIsRegistering(true);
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
      setRegisterResult(data);
      bumpSession();
      if (typeof window !== "undefined") {
        localStorage.setItem(REG_KEY, JSON.stringify(data));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setRegisterError(message);
    } finally {
      setIsRegistering(false);
    }
  };

  const startRecovery = async () => {
    setRecoveryError("");
    setRecoveryResult("");
    try {
      const data = await postJson<{ challengeId: string }>(`${backendUrl}/recovery/start`, {
        recoveryId: recoveryInput,
      });
      setChallengeId(data.challengeId);
      bumpSession();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setRecoveryError(message);
    }
  };

  const completeRecovery = async () => {
    setRecoveryError("");
    setRecoveryResult("");
    try {
      const data = await postJson(`${backendUrl}/recovery/complete`, {
        challengeId,
        biometricCode,
      });
      setRecoveryResult(JSON.stringify(data, null, 2));
      bumpSession();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setRecoveryError(message);
    }
  };

  const timeLeft = useMemo(() => formatDuration(expiresAt - now), [expiresAt, now]);

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="kicker">Registration / Recovery Desk</p>
          <h1>Fast intake and recovery at aid stations.</h1>
          <p className="subline">
            Kiosk mode keeps steps short with large touch targets and auto-logout.
          </p>
        </div>
        <div className="backend">
          <label>Backend URL</label>
          <input value={backendUrl} onChange={(event) => setBackendUrl(event.target.value)} />
          <p className="timer">Auto logout in {timeLeft}</p>
        </div>
      </header>

      <div className="tabs">
        <button
          className={activePanel === "register" ? "tab active" : "tab"}
          onClick={() => setActivePanel("register")}
        >
          New registration
        </button>
        <button
          className={activePanel === "recovery" ? "tab active" : "tab"}
          onClick={() => setActivePanel("recovery")}
        >
          Recovery access
        </button>
      </div>

      <main className="panels">
        <section className={activePanel === "register" ? "panel active" : "panel"}>
          <div className="panel-head">
            <span className="icon-wrap">
              <IconRegister className="icon" />
            </span>
            <h2>New registration</h2>
          </div>
          <label>Full name</label>
          <input value={fullName} onChange={(event) => setFullName(event.target.value)} />
          <label>Family name</label>
          <input value={familyName} onChange={(event) => setFamilyName(event.target.value)} />
          <label>Family size</label>
          <input value={familySize} onChange={(event) => setFamilySize(event.target.value)} />
          <label>Recovery ID (optional)</label>
          <input value={recoveryId} onChange={(event) => setRecoveryId(event.target.value)} />
          <label>Issuer address (optional)</label>
          <input value={issuerAddress} onChange={(event) => setIssuerAddress(event.target.value)} />
          <button className="primary" onClick={register} disabled={!fullName || isRegistering}>
            {isRegistering ? "Creating account..." : "Create account"}
          </button>
          {isRegistering ? (
            <div className="loading" aria-live="polite">
              <span>Connecting to XRPL</span>
              <span className="dots">
                <span />
                <span />
                <span />
              </span>
            </div>
          ) : null}
          {registerError ? <p className="error">{registerError}</p> : null}
          {registerResult ? (
            <div className="result-card">
              <p className="label">Address</p>
              <p className="mono">{registerResult.wallet.address}</p>
              <p className="label">Seed (demo only)</p>
              <p className="mono">{registerResult.wallet.seed}</p>
              <p className="label">Recovery ID</p>
              <p className="mono">{registerResult.identity.refugeeId}</p>
              <p className="label">Family code</p>
              <p className="mono">{registerResult.family?.code ?? "-"}</p>
              <div className="qr">
                <QRCodeSVG value={registerResult.wallet.address} size={140} />
              </div>
            </div>
          ) : null}
        </section>

        <section className={activePanel === "recovery" ? "panel active" : "panel"}>
          <div className="panel-head">
            <span className="icon-wrap">
              <IconRecovery className="icon" />
            </span>
            <h2>Recovery access</h2>
          </div>
          <label>Recovery ID</label>
          <input
            value={recoveryInput}
            onChange={(event) => setRecoveryInput(event.target.value)}
            placeholder="family-4-aminah"
          />
          <button className="primary" onClick={startRecovery} disabled={!recoveryInput}>
            Start recovery
          </button>
          {challengeId ? <p className="mono">Challenge ID: {challengeId}</p> : null}
          <label>Biometric code (demo)</label>
          <input
            value={biometricCode}
            onChange={(event) => setBiometricCode(event.target.value)}
            placeholder="SAFE"
          />
          <button
            className="primary"
            onClick={completeRecovery}
            disabled={!challengeId || !biometricCode}
          >
            Complete recovery
          </button>
          <p className="hint">Demo passcode: SAFE</p>
          {recoveryError ? <p className="error">{recoveryError}</p> : null}
          <pre className="result">{recoveryResult || "No recovery yet."}</pre>
        </section>
      </main>

      <Link className="secondary" href="/">
        Back to portal selection
      </Link>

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
          margin-bottom: 24px;
        }

        h1 {
          font-size: 32px;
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
          min-width: 240px;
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

        .timer {
          font-size: 12px;
          color: var(--muted);
          margin: 0;
        }

        .tabs {
          display: flex;
          gap: 12px;
          margin-bottom: 20px;
        }

        .tab {
          flex: 1;
          border: 1px solid #cbd5f5;
          background: #fff;
          border-radius: 999px;
          padding: 12px 16px;
          font-weight: 600;
          cursor: pointer;
        }

        .tab.active {
          background: var(--accent);
          color: var(--ink);
          border-color: var(--accent);
        }

        .panels {
          display: grid;
          gap: 20px;
        }

        .panel {
          background: var(--card);
          border-radius: 22px;
          padding: 24px;
          box-shadow: 0 18px 50px rgba(15, 23, 42, 0.08);
          display: none;
          gap: 12px;
          align-content: start;
        }

        .panel.active {
          display: grid;
        }

        .panel-head {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .icon-wrap {
          width: 24px;
          height: 24px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
        }

        .icon {
          width: 18px;
          height: 18px;
          color: #b45309;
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
          padding: 12px 16px;
          font-weight: 600;
          cursor: pointer;
        }

        .primary {
          background: var(--accent);
          color: var(--ink);
        }

        .loading {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          color: var(--muted);
        }

        .dots {
          display: inline-flex;
          gap: 4px;
        }

        .dots span {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: #f59e0b;
          animation: pulse 1.2s ease-in-out infinite;
          opacity: 0.5;
        }

        .dots span:nth-child(2) {
          animation-delay: 0.2s;
        }

        .dots span:nth-child(3) {
          animation-delay: 0.4s;
        }

        .secondary {
          margin-top: 24px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 10px 16px;
          border-radius: 999px;
          border: 1px solid var(--sea);
          color: var(--sea);
          text-decoration: none;
          font-weight: 600;
        }

        .result-card {
          background: #fff7ed;
          border-radius: 16px;
          padding: 16px;
          border: 1px solid #fed7aa;
          display: grid;
          gap: 8px;
        }

        .mono {
          font-family: "Courier New", monospace;
          font-size: 12px;
          word-break: break-all;
          margin: 0;
        }

        .label {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: #94a3b8;
          margin: 0;
        }

        .qr {
          background: #fff;
          border-radius: 12px;
          padding: 12px;
          display: flex;
          justify-content: center;
        }

        .hint {
          font-size: 12px;
          color: var(--muted);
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

        @keyframes pulse {
          0%,
          100% {
            transform: translateY(0);
            opacity: 0.4;
          }
          50% {
            transform: translateY(-2px);
            opacity: 1;
          }
        }

        @media (min-width: 900px) {
          .panels {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .panel {
            display: grid;
          }

          .tabs {
            display: none;
          }
        }

        @media (max-width: 720px) {
          .page {
            padding: 24px;
          }

          .header {
            flex-direction: column;
            align-items: flex-start;
          }
        }
      `}</style>
    </div>
  );
}
