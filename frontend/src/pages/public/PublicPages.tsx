
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import BeeDecorations from "../../components/BeeDecorations";
import ConnectWalletButton from "../../components/ConnectWalletButton";
import {
  BatchNotFoundError,
  fetchPublicBatch,
  type TraceabilityEvent,
} from "../../blockchain/batch";
import { useApiResource } from "../../hooks/useApiResource";
import {
  EXPECTED_CHAIN_ID,
  HONEYTRACE_ADDRESS,
  NETWORK_NAME,
} from "../../blockchain/config";
import type { BatchStatus } from "../../types/batch";

const BATCH_STAGES: BatchStatus[] = [0, 1, 2, 3];
const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  0: "Harvested",
  1: "Processed",
  2: "Shipped",
  3: "Received",
};

function normalizeBatchId(value: string): string | null {
  const cleaned = value.trim().replace(/^HNY-/i, "");

  if (!/^\d+$/.test(cleaned) || BigInt(cleaned) <= 0n) {
    return null;
  }

  return BigInt(cleaned).toString();
}

function formatBatchId(id: bigint): string {
  return `HNY-${id.toString().padStart(4, "0")}`;
}

function formatDate(timestamp: bigint): string {
  const date = new Date(Number(timestamp) * 1000);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
}

function formatQuantity(quantity: bigint): string {
  return `${quantity.toLocaleString()} g`;
}

export function PublicHome() {
  const [batchId, setBatchId] = useState("");
  const [lookupError, setLookupError] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const cleaned = normalizeBatchId(batchId);

    if (cleaned) {
      setLookupError("");
      navigate(`/verify/${cleaned}`);
    } else {
      setLookupError("Enter a valid batch ID, such as HNY-0001.");
    }
  }

  return (
    <main className="public-page">
      <header className="public-header">
        <Link to="/" className="brand public-brand">
          <span>honeytrace</span>
          <small>ROOTED IN NATURE. RECORDED WITH CARE.</small>
        </Link>

        <nav className="public-nav" aria-label="Main navigation">
          <a href="#journey">Our journey</a>
          <a href="#trace">Trace a batch</a>
        </nav>

        <div className="public-actions">
          <Link to="/scan" className="secondary-button">
            Scan QR
          </Link>

          <ConnectWalletButton />
        </div>
      </header>

      <section className="public-hero" id="journey">
        <div className="hero-copy">
          <p className="eyebrow">NATURE'S GOLD. NOTHING TO HIDE.</p>

          <h1>
            Track every
            <br />
            bottle of honey
            <br />
            <em>From hive to you.</em>
          </h1>

          <p className="hero-description">
            Discover where your honey began, who handled it, and every
            recorded step from harvest to store.
          </p>

          <Link to="/scan" className="primary-button">
            Trace your honey <span aria-hidden="true">↗</span>
          </Link>
        </div>

        <div className="honey-placeholder" role="img" aria-label="Illustration of a honey jar from hive to jar">
          <div className="origin-badge">
            <span aria-hidden="true">✓</span>
            <small>ORIGIN<br />VERIFIED</small>
          </div>
          <div className="honey-jar" aria-hidden="true">
            <div className="jar-lid" />
            <div className="jar-neck" />
            <div className="jar-body">
              <div className="jar-label">
                <small>HONEYTRACE</small>
                <strong>HIVE TO JAR</strong>
                <span>100% traceable</span>
              </div>
            </div>
          </div>
          <div className="jar-caption">
            <strong>FROM HIVE TO JAR</strong>
            <span>A transparent journey for every batch</span>
          </div>
          <span className="honey-drop hero-honey-drop" aria-hidden="true" />
          <BeeDecorations className="hero-bees" />
        </div>
      </section>

      <section className="lookup-section" id="trace">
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
        {lookupError && (
          <p className="action-feedback error-message" role="alert">
            {lookupError}
          </p>
        )}
      </section>

      <footer className="public-footer">
        HoneyTrace · Transparent honey supply chain
      </footer>
    </main>
  );
}

export function ScanPage() {
  const [batchId, setBatchId] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const cleaned = normalizeBatchId(batchId);

    if (cleaned) {
      setLookupError("");
      navigate(`/verify/${cleaned}`);
    } else {
      setLookupError("Enter a valid batch ID, such as HNY-0001.");
    }
  }

  useEffect(() => {
    let scanner: import("html5-qrcode").Html5Qrcode | null = null;
    let active = true;
    let scannerStarted = false;
    let scannerCleared = false;
    let navigating = false;

    function clearScanner() {
      if (scanner && !scannerCleared) {
        scanner.clear();
        scannerCleared = true;
      }
    }

    const startPromise = (async () => {
      try {
        const {
          Html5Qrcode,
          Html5QrcodeSupportedFormats,
        } = await import("html5-qrcode");

        if (!active) return;

        scanner = new Html5Qrcode("honeytrace-qr-reader", {
          verbose: false,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        });

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            if (navigating || !scanner) return;

            let verificationPath: string | null = null;

            try {
              const scannedUrl = new URL(decodedText, window.location.origin);
              const match = /^\/verify\/([1-9]\d*)\/?$/.exec(scannedUrl.pathname);

              if (scannedUrl.origin === window.location.origin && match) {
                verificationPath = `/verify/${match[1]}`;
              }
            } catch {
              verificationPath = null;
            }

            if (!verificationPath) {
              if (active) {
                setCameraError(
                  "That QR code is not a HoneyTrace batch verification link."
                );
              }
              return;
            }

            navigating = true;
            setCameraError("");

            void scanner.stop()
              .then(() => {
                clearScanner();
                if (active) navigate(verificationPath);
              })
              .catch((scanError: unknown) => {
                navigating = false;
                if (active) {
                  setCameraError(
                    scanError instanceof Error
                      ? scanError.message
                      : "Could not stop the camera after scanning."
                  );
                }
              });
          },
          () => undefined
        );
        scannerStarted = true;
      } catch (scanError: unknown) {
        if (active) {
          setCameraError(
            scanError instanceof Error
              ? scanError.message
              : "Could not start the camera. Check camera permissions."
          );
        }
      }
    })();

    return () => {
      active = false;

      void startPromise.then(async () => {
        if (scanner && scannerStarted && scanner.isScanning) {
          await scanner.stop();
        }

        clearScanner();
      }).catch((cleanupError: unknown) => {
        console.error("Could not stop the HoneyTrace QR scanner:", cleanupError);
      });
    };
  }, [navigate]);

  return (
    <main className="public-page">
      <header className="public-header">
        <Link to="/" className="brand public-brand">honeytrace</Link>
        <Link to="/" className="secondary-button">Back home</Link>
      </header>

      <section className="scanner-card">
        <p className="eyebrow">PUBLIC BATCH VERIFICATION</p>
        <h1>Find your honey's story.</h1>

        <p>
          Allow camera access and scan a HoneyTrace batch QR code, or enter its
          batch ID below.
        </p>

        <div
          id="honeytrace-qr-reader"
          className="qr-scanner"
          aria-label="HoneyTrace QR scanner"
        />

        {cameraError && (
          <p className="action-feedback error-message" role="alert">
            {cameraError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="lookup-form">
          <input
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            placeholder="e.g. HNY-0001"
            aria-label="Honey batch ID"
            required
          />

          <button type="submit" className="primary-button">
            Find batch
          </button>
        </form>
        {lookupError && (
          <p className="action-feedback error-message" role="alert">
            {lookupError}
          </p>
        )}
      </section>
    </main>
  );
}

export function VerifyBatchPage() {
  const { batchId } = useParams();
  const {
    data: verifiedBatch,
    error,
    isLoading,
    refresh,
  } = useApiResource(
    `public-batch:${batchId ?? ""}`,
    (signal) => fetchPublicBatch(batchId ?? "", signal),
    { enabled: Boolean(batchId), pollIntervalMs: 5000 }
  );

  const batch = verifiedBatch?.batch;

  return (
    <main className="public-page verification-page">
      <header className="public-header">
        <Link to="/" className="brand public-brand">
          <span>honeytrace</span>
          <small>SUPPLY CHAIN CONTROL</small>
        </Link>
        <Link to="/scan" className="secondary-button">Scan QR</Link>
      </header>

      {isLoading ? (
        <section className="scanner-card" role="status">
          <p className="eyebrow">DIGITAL HONEY PASSPORT</p>
          <h1>Verifying your batch...</h1>
          <p>Retrieving the latest synchronized record from HoneyTrace.</p>
        </section>
      ) : error && !verifiedBatch ? (
        <section className="scanner-card verification-error" role="alert">
          <p className="eyebrow">DIGITAL HONEY PASSPORT</p>
          <h1>
            {error instanceof BatchNotFoundError
              ? "Batch not found"
              : "Unable to verify this batch"}
          </h1>
          <p>{error.message}</p>
          <button className="primary-button" type="button" onClick={refresh}>
            Retry verification
          </button>
          <Link to="/scan" className="primary-button">Scan another batch</Link>
        </section>
      ) : batch ? (
        <>
          {error && (
            <p className="action-feedback error-message" role="alert">
              Showing the last loaded record. The latest API refresh failed:
              {" "}{error.message}
              {" "}
              <button className="secondary-button" type="button" onClick={refresh}>
                Retry
              </button>
            </p>
          )}
          <section className="verification-heading">
            <div>
              <p className="eyebrow">DIGITAL HONEY PASSPORT</p>
              <h1>Batch {formatBatchId(batch.id)}</h1>
              <p>Trace this honey's journey from hive to destination.</p>
            </div>
            <span className="status-badge verification-status">
              {BATCH_STATUS_LABELS[batch.status]}
            </span>
          </section>

          <section className="content-card verification-details">
            <p className="eyebrow">BATCH IDENTITY</p>
            <dl className="batch-details-grid">
              <div><dt>On-chain ID</dt><dd>{batch.id.toString()}</dd></div>
              <div><dt>Honey type</dt><dd>{batch.honeyType}</dd></div>
              <div><dt>Hive ID</dt><dd>{batch.hiveId}</dd></div>
              <div>
                <dt>Harvest date</dt>
                <dd>{formatDate(batch.harvestDate)}</dd>
              </div>
              <div>
                <dt>Quantity</dt>
                <dd>{formatQuantity(batch.quantityGrams)}</dd>
              </div>
              <div><dt>Origin region</dt><dd>{batch.originRegion}</dd></div>
            </dl>
          </section>

          <section className="content-card verification-timeline">
            <p className="eyebrow">COMPLETE TRACEABILITY</p>
            <h2>Supply chain timeline</h2>
            <ol className="traceability-timeline">
              {BATCH_STAGES.map((stage) => {
                const event = verifiedBatch.history.find(
                  (entry) => entry.stage === stage
                );

                return (
                  <li
                    className={`timeline-stage ${event ? "is-complete" : "is-pending"}`}
                    key={stage}
                  >
                    <span className="timeline-marker" aria-hidden="true" />
                    <div className="timeline-stage-content">
                      <div className="history-event-heading">
                        <h3>{BATCH_STATUS_LABELS[stage]}</h3>
                        {event ? (
                          <time dateTime={
                            new Date(Number(event.timestamp) * 1000).toISOString()
                          }>
                            {formatDate(event.timestamp)}
                          </time>
                        ) : (
                          <span className="pending-label">Pending</span>
                        )}
                      </div>
                      {event ? (
                        <TraceabilityEventDetails event={event} />
                      ) : (
                        <p>This stage has not been recorded yet.</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="verification-source">
            <p className="eyebrow">VERIFICATION SOURCE</p>
            <p>
              This record is served by the HoneyTrace API from its synchronized
              PostgreSQL mirror of the HoneyTrace blockchain on {NETWORK_NAME}
              (chain ID {EXPECTED_CHAIN_ID}).
            </p>
            <p>
              Contract address: <code>{HONEYTRACE_ADDRESS}</code>
            </p>
          </section>
        </>
      ) : null}

      <footer className="public-footer">
        HoneyTrace · Transparent honey supply chain
      </footer>
    </main>
  );
}

function TraceabilityEventDetails({ event }: { event: TraceabilityEvent }) {
  return (
    <dl className="traceability-event-details">
      <div><dt>Actor</dt><dd>{event.actor}</dd></div>
      <div><dt>Location</dt><dd>{event.location}</dd></div>
      <div><dt>Notes</dt><dd>{event.notes}</dd></div>
    </dl>
  );
}
