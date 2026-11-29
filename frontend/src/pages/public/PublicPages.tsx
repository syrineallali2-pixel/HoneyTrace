
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

export function PublicHome() {
  const [batchId, setBatchId] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const cleaned = batchId.trim();

    if (cleaned) {
      navigate(`/verify/${encodeURIComponent(cleaned)}`);
    }
  }

  return (
    <main className="public-page">
      <header className="public-header">
        <Link to="/" className="brand public-brand">
          <span>honeytrace</span>
          <small>ROOTED IN NATURE. RECORDED WITH CARE.</small>
        </Link>

        <Link to="/scan" className="secondary-button">
          Open QR scanner
        </Link>
      </header>

      <section className="public-hero">
        <div>
          <p className="eyebrow">NATURE'S GOLD. NOTHING TO HIDE.</p>

          <h1>
            Scan the code.
            <br />
            Meet the journey.
          </h1>

          <p className="hero-description">
            Discover where your honey began, who handled it
            and every recorded step from harvest to store.
          </p>

          <Link to="/scan" className="primary-button">
            Trace your honey →
          </Link>
        </div>

        <div className="honey-placeholder">
          <span>HONEYTRACE</span>
          <strong>From hive to jar.</strong>
        </div>
      </section>

      <section className="lookup-section">
        <div>
          <p className="eyebrow">YOUR HONEY, UNPACKED</p>
          <h2>Your jar has a story.</h2>
          <p>
            Enter the batch ID printed on your honey label.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="lookup-form">
          <input
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            placeholder="e.g. 1 or HNY-0001"
            aria-label="Honey batch ID"
            required
          />

          <button type="submit" className="primary-button">
            Trace batch →
          </button>
        </form>
      </section>

      <footer className="public-footer">
        HoneyTrace · Transparent honey supply chain
      </footer>
    </main>
  );
}

export function ScanPage() {
  const [batchId, setBatchId] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (batchId.trim()) {
      navigate(`/verify/${encodeURIComponent(batchId.trim())}`);
    }
  }

  return (
    <main className="public-page">
      <Link to="/" className="brand public-brand">
        honeytrace
      </Link>

      <section className="scanner-card">
        <p className="eyebrow">PUBLIC BATCH VERIFICATION</p>
        <h1>Find your honey's story.</h1>

        <p>
          QR camera scanning will be enabled in the QR integration phase.
          For now, enter the batch ID manually.
        </p>

        <form onSubmit={handleSubmit} className="lookup-form">
          <input
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            placeholder="Enter batch ID"
            required
          />

          <button type="submit" className="primary-button">
            Find batch
          </button>
        </form>
      </section>
    </main>
  );
}

export function VerifyBatchPage() {
  const { batchId } = useParams();

  return (
    <main className="public-page">
      <Link to="/" className="brand public-brand">
        honeytrace
      </Link>

      <section className="scanner-card">
        <p className="eyebrow">DIGITAL HONEY PASSPORT</p>
        <h1>Batch {batchId}</h1>

        <p>
          Your requested batch has been identified in the URL.
          Blockchain data retrieval will be implemented next.
        </p>

        <Link to="/" className="secondary-button">
          Back to HoneyTrace
        </Link>
      </section>
    </main>
  );
}
