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

const IconKiosk = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M6 4h12a2 2 0 012 2v9a2 2 0 01-2 2h-4l1.5 3H8.5l1.5-3H6a2 2 0 01-2-2V6a2 2 0 012-2zm1 3h10M7 10h6"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

export default function Home() {
  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="kicker">SafePass+</p>
          <h1>Choose your portal.</h1>
          <p className="tagline">Unlosable Identity. Unstealable Aid. Unbreakable Hope.</p>
          <p className="subline">
            SafePass+ runs three access modes: aid partners, community members, and
            on-site registration desks.
          </p>
        </div>
        <div className="summary">
          <div>
            <p className="summary-title">Sessions</p>
            <p className="summary-line">Aid Partner: 2-hour secure session</p>
            <p className="summary-line">Community: 24-hour mobile session</p>
            <p className="summary-line">Kiosk Desk: 15-minute auto logout</p>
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
            <p>Admin dashboard for issuing aid, identities, and oversight.</p>
            <Link className="cta" href="/aid-partner">
              Open Aid Partner ->
            </Link>
          </div>
        </section>

        <section className="card">
          <div className="card-icon">
            <IconCommunity className="icon" />
          </div>
          <div className="card-body">
            <h2>Community Portal</h2>
            <p>Mobile-first wallet for spending, family, and crisis tools.</p>
            <Link className="cta" href="/community/home">
              Open Community ->
            </Link>
          </div>
        </section>

        <section className="card">
          <div className="card-icon">
            <IconKiosk className="icon" />
          </div>
          <div className="card-body">
            <h2>Registration & Recovery Desk</h2>
            <p>Tablet-friendly intake and recovery flow at aid centers.</p>
            <Link className="cta" href="/kiosk">
              Open Kiosk Desk ->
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
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 24px;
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
          max-width: 520px;
          color: var(--muted);
          margin: 0;
        }

        .tagline {
          margin: 0 0 10px;
          font-weight: 600;
          color: var(--accent-dark);
        }

        .summary {
          background: #fff7ed;
          border: 1px solid #fed7aa;
          padding: 18px 20px;
          border-radius: 18px;
          min-width: 260px;
        }

        .summary-title {
          text-transform: uppercase;
          letter-spacing: 0.2em;
          font-size: 12px;
          margin: 0 0 8px;
          color: var(--accent-dark);
        }

        .summary-line {
          margin: 0 0 6px;
          font-size: 14px;
          color: var(--muted);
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
          width: 40px;
          height: 40px;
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

        .cta {
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 12px 18px;
          border-radius: 999px;
          font-weight: 600;
          background: #fef3c7;
          color: #7c2d12;
          border: 1px solid #fdba74;
          box-shadow: 0 10px 20px rgba(124, 45, 18, 0.12);
          transition: transform 0.15s ease, box-shadow 0.15s ease;
        }

        .cta:hover {
          transform: translateY(-1px);
          box-shadow: 0 14px 24px rgba(124, 45, 18, 0.16);
        }

        @media (max-width: 900px) {
          .hero {
            flex-direction: column;
            align-items: flex-start;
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
            gap: 10px;
          }

          .card p {
            margin: 0;
            font-size: 13px;
            line-height: 1.3;
          }

          .card h2 {
            font-size: 16px;
          }

          .cta {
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
