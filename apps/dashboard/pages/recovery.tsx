import { useState } from "react";
import Link from "next/link";

type IconProps = { className?: string };

const IconStart = ({ className }: IconProps) => (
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

const IconVerify = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 3l7 3v5c0 4.2-2.7 7.9-7 10-4.3-2.1-7-5.8-7-10V6l7-3z"
      fill="currentColor"
    />
    <path
      d="M9 12l2 2 4-4"
      stroke="#fff"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

const IconResult = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M4 6h16v12H4zM8 10h8M8 14h6"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

const DEFAULT_BACKEND = "http://localhost:4000";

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

export default function RecoveryDesk() {
  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND);
  const [recoveryId, setRecoveryId] = useState("");
  const [biometricCode, setBiometricCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  const startRecovery = async () => {
    setError("");
    setResult("");
    try {
      const data = await postJson<{ challengeId: string }>(`${backendUrl}/recovery/start`, {
        recoveryId,
      });
      setChallengeId(data.challengeId);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
    }
  };

  const completeRecovery = async () => {
    setError("");
    setResult("");
    try {
      const data = await postJson(`${backendUrl}/recovery/complete`, {
        challengeId,
        biometricCode,
      });
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
    }
  };

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="kicker">Recovery Desk</p>
          <h1>Restore access quickly and safely.</h1>
          <p className="subline">
            Use the Recovery ID from the community portal, then confirm biometrics.
          </p>
        </div>
        <div className="backend">
          <label>Backend URL</label>
          <input
            value={backendUrl}
            onChange={(event) => setBackendUrl(event.target.value)}
          />
        </div>
      </header>

      <main className="grid">
        <section className="panel">
          <div className="panel-head">
            <IconStart className="icon" />
            <h2>Step 1: Start recovery</h2>
          </div>
          <label>Recovery ID</label>
          <input
            value={recoveryId}
            onChange={(event) => setRecoveryId(event.target.value)}
            placeholder="family-4-aminah"
          />
          <button className="primary" onClick={startRecovery} disabled={!recoveryId}>
            Start recovery
          </button>
          {challengeId ? <p className="mono">Challenge ID: {challengeId}</p> : null}
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconVerify className="icon" />
            <h2>Step 2: Verify biometrics</h2>
          </div>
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
        </section>

        <section className="panel">
          <div className="panel-head">
            <IconResult className="icon" />
            <h2>Step 3: Result</h2>
          </div>
          {error ? <p className="error">{error}</p> : null}
          <pre className="result">{result || "No recovery yet."}</pre>
          <Link className="secondary" href="/">
            Back to portal selection
          </Link>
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

        .mono {
          font-family: "Courier New", monospace;
          font-size: 12px;
          word-break: break-all;
          margin: 0;
        }

        .result {
          background: #0b1120;
          color: #f8fafc;
          padding: 12px;
          border-radius: 12px;
          margin: 0;
          font-size: 12px;
          overflow-x: auto;
          min-height: 120px;
        }

        .error {
          color: #b91c1c;
          font-size: 12px;
        }

        .hint {
          font-size: 12px;
          color: var(--muted);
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
