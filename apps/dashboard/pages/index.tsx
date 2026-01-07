import Link from "next/link";

type IconProps = { className?: string };

const IconAid = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 3l7 3v5c0 4.2-2.7 7.9-7 10-4.3-2.1-7-5.8-7-10V6l7-3z"
      fill="currentColor"
    />
  </svg>
);

const IconCommunity = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M7.5 12a3 3 0 100-6 3 3 0 000 6zm9 0a3 3 0 100-6 3 3 0 000 6zM3 19.5c0-2.5 2.8-4.5 6.5-4.5s6.5 2 6.5 4.5V21H3v-1.5zm11.5.1c0-1.5-.7-2.8-1.8-3.7 3.6.4 6.3 2.3 6.3 4.6V21h-4.5v-1.4z"
      fill="currentColor"
    />
  </svg>
);

const IconRegister = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M8 3h8a2 2 0 012 2v14a2 2 0 01-2 2H8a2 2 0 01-2-2V5a2 2 0 012-2zm2 5h4M10 12h4M10 16h2"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

const IconRecover = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M5 12a7 7 0 111.2 3.9L4 18v-4h4l-1.6 1.6A5 5 0 1012 7a5 5 0 00-5 5z"
      fill="currentColor"
    />
  </svg>
);

export default function Home() {
  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="kicker">SafePass+</p>
          <h1>Set up identity and aid in minutes, even under pressure.</h1>
          <p className="subline">
            Choose a portal below. Each one maps to a real-world role in the aid flow.
          </p>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step-num">1</span>
            <div>
              <p className="step-title">Register</p>
              <p className="step-desc">Create a wallet + identity pointer.</p>
            </div>
          </div>
          <div className="step">
            <span className="step-num">2</span>
            <div>
              <p className="step-title">Disburse</p>
              <p className="step-desc">Issue RLUSD + schedule escrow.</p>
            </div>
          </div>
          <div className="step">
            <span className="step-num">3</span>
            <div>
              <p className="step-title">Spend</p>
              <p className="step-desc">Pay online or offline by QR.</p>
            </div>
          </div>
          <div className="step">
            <span className="step-num">4</span>
            <div>
              <p className="step-title">Recover</p>
              <p className="step-desc">Restore access if device is lost.</p>
            </div>
          </div>
        </div>
      </header>

      <main className="grid">
        <section className="card">
          <div className="card-icon">
            <IconAid className="icon" />
          </div>
          <div className="card-body">
            <h2>Aid Partner Portal</h2>
            <p>Set up identities, issue RLUSD, and schedule escrow releases.</p>
            <Link className="primary" href="/aid-partner">
              Open Aid Partner
            </Link>
          </div>
        </section>

        <section className="card">
          <div className="card-icon">
            <IconCommunity className="icon" />
          </div>
          <div className="card-body">
            <h2>Community Portal</h2>
            <p>Check balances, pay at aid centers, and claim scheduled aid.</p>
            <Link className="secondary" href="/community">
              Open Community
            </Link>
          </div>
        </section>

        <section className="card">
          <div className="card-icon">
            <IconRegister className="icon" />
          </div>
          <div className="card-body">
            <h2>Registration Desk</h2>
            <p>Create a new account, attach identity, and issue recovery ID.</p>
            <Link className="secondary" href="/registration">
              Open Registration
            </Link>
          </div>
        </section>

        <section className="card">
          <div className="card-icon">
            <IconRecover className="icon" />
          </div>
          <div className="card-body">
            <h2>Recovery Desk</h2>
            <p>Restore a person's access using recovery ID + biometric check.</p>
            <Link className="secondary" href="/recovery">
              Open Recovery
            </Link>
          </div>
        </section>
      </main>

      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&display=swap");

        :root {
          --ink: #0c1b2a;
          --muted: #516274;
          --card: #ffffff;
          --accent: #f59e0b;
          --accent-dark: #b45309;
          --sea: #0ea5e9;
          --sand: #fef3c7;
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

        .hero {
          display: grid;
          grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
          gap: 24px;
          align-items: center;
          margin-bottom: 36px;
        }

        h1 {
          font-size: 36px;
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
          max-width: 560px;
          color: var(--muted);
          margin: 0;
        }

        .steps {
          display: grid;
          gap: 12px;
          background: #fff7ed;
          padding: 18px;
          border-radius: 18px;
          border: 1px solid #fed7aa;
        }

        .step {
          display: flex;
          gap: 12px;
          align-items: center;
        }

        .step-num {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: var(--accent);
          color: var(--ink);
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .step-title {
          margin: 0;
          font-weight: 600;
        }

        .step-desc {
          margin: 2px 0 0;
          color: var(--muted);
          font-size: 14px;
        }

        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 20px;
        }

        .card {
          background: var(--card);
          border-radius: 22px;
          padding: 24px;
          box-shadow: 0 18px 50px rgba(15, 23, 42, 0.08);
          display: flex;
          align-items: flex-start;
          gap: 16px;
        }

        .card-icon {
          display: flex;
          align-items: flex-start;
          justify-content: center;
          flex: 0 0 auto;
          width: 52px;
          height: 52px;
        }

        :global(.card-icon .icon) {
          width: 44px;
          height: 44px;
          color: var(--accent-dark);
          display: block;
        }

        .card-body {
          display: grid;
          gap: 6px;
        }

        .card-body h2,
        .card-body p {
          margin: 0;
        }

        .primary,
        .secondary {
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 12px 18px;
          border-radius: 999px;
          font-weight: 600;
        }

        .primary {
          background: var(--accent);
          color: var(--ink);
        }

        .secondary {
          background: transparent;
          border: 1px solid var(--sea);
          color: var(--sea);
        }

        @media (max-width: 900px) {
          .hero {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 720px) {
          .page {
            padding: 32px 24px 48px;
          }

          .grid {
            gap: 12px;
          }

          .card {
            padding: 14px 16px;
            gap: 6px;
          }

          .card p {
            margin: 0;
            font-size: 13px;
            line-height: 1.3;
          }

          .card h2 {
            font-size: 16px;
          }

          .primary,
          .secondary {
            padding: 8px 12px;
          }

          .card-icon {
            width: 38px;
            height: 38px;
          }

          :global(.card-icon .icon) {
            width: 32px;
            height: 32px;
          }
        }
      `}</style>
    </div>
  );
}
