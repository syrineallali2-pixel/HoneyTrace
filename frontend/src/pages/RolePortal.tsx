
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { QRCodeSVG } from "qrcode.react";

import BeeDecorations from "../components/BeeDecorations";
import {
  getBatches,
  getStakeholders,
  type ApiStakeholder,
} from "../api/honeyTraceApi";
import {
  fetchPublicBatch,
  type TraceabilityEvent,
} from "../blockchain/batch";
import { NETWORK_NAME } from "../blockchain/config";
import WorkspaceLayout, {
  type NavigationItem,
} from "../layouts/WorkspaceLayout";
import { useApiResource } from "../hooks/useApiResource";
import { useWallet } from "../hooks/WalletContext";
import type { BatchStatus, HoneyBatch } from "../types/batch";
import { ROLE_LABELS, type StakeholderRole } from "../types/roles";

interface PortalConfig {
  role: "Administrator" | "Beekeeper" | "Processor" | "Distributor" | "Retailer";
  wallet: string;
  title: string;
  subtitle: string;
  navigation: NavigationItem[];
  stats: { label: string; value: string; note: string }[];
  sectionTitle: string;
  actionTitle: string;
}

const portals: Record<string, PortalConfig> = {
  admin: {
    role: "Administrator",
    wallet: "Admin demo wallet",
    title: "A clear view of the whole chain.",
    subtitle: "Manage stakeholders, monitor batches and inspect blockchain activity.",
    navigation: [
      { label: "Overview", href: "#overview" },
      { label: "Stakeholders", href: "#directory" },
      { label: "All batches", href: "#records" },
      { label: "Activity", href: "#activity" },
    ],
    stats: [
      { label: "STAKEHOLDERS", value: "24", note: "Sample data" },
      { label: "HONEY BATCHES", value: "128", note: "Sample data" },
      { label: "IN TRANSIT", value: "17", note: "Sample data" },
    ],
    sectionTitle: "All batches",
    actionTitle: "Add a stakeholder",
  },

  beekeeper: {
    role: "Beekeeper",
    wallet: "Beekeeper demo wallet",
    title: "Every harvest begins here.",
    subtitle: "Register your honey and organize your batches.",
    navigation: [
      { label: "Overview", href: "#overview" },
      { label: "Create batch", href: "#action" },
      { label: "My batches", href: "#records" },
      { label: "Apiary", href: "#workflow" },
    ],
    stats: [
      { label: "MY BATCHES", value: "14", note: "Sample data" },
      { label: "HARVESTED", value: "680 kg", note: "Sample data" },
      { label: "READY FOR PROCESSING", value: "03", note: "Sample data" },
    ],
    sectionTitle: "My batches",
    actionTitle: "Create a honey batch",
  },

  processor: {
    role: "Processor",
    wallet: "Processor demo wallet",
    title: "Careful processing. Recorded once.",
    subtitle: "Review harvested batches and record processing operations.",
    navigation: [
      { label: "Overview", href: "#overview" },
      { label: "Incoming batches", href: "#records" },
      { label: "Processing records", href: "#action" },
      { label: "History", href: "#activity" },
    ],
    stats: [
      { label: "AWAITING PROCESSING", value: "08", note: "Sample data" },
      { label: "PROCESSED THIS MONTH", value: "24", note: "Sample data" },
      { label: "COMPLETED", value: "92", note: "Sample data" },
    ],
    sectionTitle: "Incoming batches",
    actionTitle: "Record processing",
  },

  distributor: {
    role: "Distributor",
    wallet: "Distributor demo wallet",
    title: "Every handoff, accounted for.",
    subtitle: "Manage shipments and record honey distribution.",
    navigation: [
      { label: "Overview", href: "#overview" },
      { label: "Ready to ship", href: "#records" },
      { label: "Shipments", href: "#action" },
      { label: "History", href: "#activity" },
    ],
    stats: [
      { label: "READY TO SHIP", value: "12", note: "Sample data" },
      { label: "SHIPMENTS", value: "41", note: "Sample data" },
      { label: "DESTINATIONS", value: "06", note: "Sample data" },
    ],
    sectionTitle: "Batches ready to ship",
    actionTitle: "Record a shipment",
  },

  retailer: {
    role: "Retailer",
    wallet: "Retailer demo wallet",
    title: "Know what's arriving at your door.",
    subtitle: "Confirm incoming batches and prepare honey for customers.",
    navigation: [
      { label: "Overview", href: "#overview" },
      { label: "Incoming shipments", href: "#records" },
      { label: "Inventory", href: "#activity" },
      { label: "QR labels", href: "#workflow" },
    ],
    stats: [
      { label: "INCOMING SHIPMENTS", value: "05", note: "Sample data" },
      { label: "RECEIVED", value: "16", note: "Sample data" },
      { label: "INVENTORY", value: "21", note: "Sample data" },
    ],
    sectionTitle: "Incoming shipments",
    actionTitle: "Confirm reception",
  },
};

const stakeholderRoles: StakeholderRole[] = [
  "beekeeper",
  "processor",
  "distributor",
  "retailer",
];

type BatchStage = "processing" | "shipment" | "reception";

type OperationalRole = Exclude<
  PortalConfig["role"],
  "Administrator" | "Beekeeper"
>;

const roleStages: Record<OperationalRole, BatchStage> = {
  Processor: "processing",
  Distributor: "shipment",
  Retailer: "reception",
};

const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  0: "HARVESTED",
  1: "PROCESSED",
  2: "SHIPPED",
  3: "RECEIVED",
};

function formatBatchId(id: bigint): string {
  return `HNY-${id.toString().padStart(4, "0")}`;
}

function getEmptyBatchMessage(role: PortalConfig["role"]): string {
  if (role === "Beekeeper") return "You have not created any batches yet.";
  if (role === "Processor") return "No harvested batches are available.";
  if (role === "Distributor") return "No processed batches are available.";
  if (role === "Retailer") return "No shipped batches are available.";
  return "No batches are available.";
}

function formatTimestamp(timestamp: bigint): string {
  const date = new Date(Number(timestamp) * 1000);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
}

function getPublicVerificationUrl(batchId: bigint): string {
  const configuredOrigin = import.meta.env.VITE_PUBLIC_APP_URL?.trim();
  const origin = (configuredOrigin || window.location.origin).replace(/\/+$/, "");
  return `${origin}/verify/${batchId.toString()}`;
}

function BatchQrDownload({ batchId }: { batchId: bigint }) {
  const svgContainer = useRef<HTMLDivElement>(null);
  const [downloadError, setDownloadError] = useState("");
  const verificationUrl = getPublicVerificationUrl(batchId);

  function downloadQrCode() {
    const svg = svgContainer.current?.querySelector("svg");

    if (!svg) {
      setDownloadError("QR code is not ready to download.");
      return;
    }

    const file = new Blob([svg.outerHTML], {
      type: "image/svg+xml;charset=utf-8",
    });
    const fileUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = `${formatBatchId(batchId)}-verification.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    setDownloadError("");
  }

  return (
    <div className="batch-qr">
      <div className="batch-qr-image" ref={svgContainer}>
        <QRCodeSVG value={verificationUrl} size={168} includeMargin />
      </div>
      <p>Scan to open this batch's public verification page.</p>
      <small>{verificationUrl}</small>
      <button
        className="secondary-button"
        type="button"
        onClick={downloadQrCode}
      >
        Download QR code
      </button>
      {downloadError && (
        <p className="action-feedback error-message" role="alert">
          {downloadError}
        </p>
      )}
    </div>
  );
}

function BatchQrDialog({
  batch,
  onClose,
}: {
  batch: HoneyBatch;
  onClose: () => void;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="dialog-backdrop">
      <section
        className="history-dialog qr-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-qr-title"
      >
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">PUBLIC VERIFICATION</p>
            <h2 id="batch-qr-title">{formatBatchId(batch.id)}</h2>
          </div>
          <button
            className="dialog-close"
            type="button"
            onClick={onClose}
            aria-label="Close QR code"
          >
            ×
          </button>
        </div>
        <BatchQrDownload batchId={batch.id} />
      </section>
    </div>
  );
}

function BatchHistoryDialog({
  batch,
  onClose,
}: {
  batch: HoneyBatch;
  onClose: () => void;
}) {
  const batchId = batch.id.toString();
  const {
    data: verifiedBatch,
    error,
    isLoading,
    refresh,
  } = useApiResource(
    `batch-history:${batchId}`,
    (signal) => fetchPublicBatch(batchId, signal),
    { pollIntervalMs: 5000 }
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="dialog-backdrop">
      <section
        className="history-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-history-title"
      >
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">SYNCED TRACEABILITY</p>
            <h2 id="batch-history-title">
              {formatBatchId(batch.id)} history
            </h2>
          </div>
          <button
            className="dialog-close"
            type="button"
            onClick={onClose}
            aria-label="Close batch history"
          >
            ×
          </button>
        </div>

        {isLoading ? (
          <p className="integration-note" role="status">
            Loading complete batch history...
          </p>
        ) : error ? (
          <div>
            <p className="action-feedback error-message" role="alert">
              {error.message}
            </p>
            <button className="secondary-button" type="button" onClick={refresh}>
              Retry
            </button>
          </div>
        ) : (
          <div className="history-event-list">
            {verifiedBatch?.history.map((event, index) => (
              <HistoryEvent event={event} key={`${event.stage}-${index}`} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function HistoryEvent({ event }: { event: TraceabilityEvent }) {
  return (
    <article className="history-event">
      <div className="history-event-heading">
        <strong>{BATCH_STATUS_LABELS[event.stage]}</strong>
        <time dateTime={new Date(Number(event.timestamp) * 1000).toISOString()}>
          {formatTimestamp(event.timestamp)}
        </time>
      </div>
      <dl>
        <div>
          <dt>Actor</dt>
          <dd>{event.actor}</dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>{event.location}</dd>
        </div>
        <div>
          <dt>Notes</dt>
          <dd>{event.notes}</dd>
        </div>
      </dl>
    </article>
  );
}

function FormSubmitButton({
  isSubmitting,
  isCorrectNetwork,
  isReady = true,
  submittingLabel,
  idleLabel,
}: {
  isSubmitting: boolean;
  isCorrectNetwork: boolean;
  isReady?: boolean;
  submittingLabel: string;
  idleLabel: string;
}) {
  return (
    <>
      {!isCorrectNetwork && (
        <p className="action-feedback error-message" role="alert">
          Switch MetaMask to {NETWORK_NAME} before submitting.
        </p>
      )}
      <button
        className="primary-button"
        type="submit"
        disabled={isSubmitting || !isCorrectNetwork || !isReady}
      >
        {isSubmitting ? submittingLabel : idleLabel}
      </button>
    </>
  );
}

function FormFeedback({
  message,
  error,
}: {
  message: string;
  error: string;
}) {
  return (
    <>
      {message && (
        <p className="action-feedback success-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="action-feedback error-message" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function HoneyBatchForm() {
  const { isCorrectNetwork, createHoneyBatch, refreshBatches } = useWallet();
  const [values, setValues] = useState({
    honeyType: "",
    hiveId: "",
    harvestDate: "",
    quantityGrams: "",
    originRegion: "",
  });
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdBatch, setCreatedBatch] = useState<{
    id: bigint;
    hiveId: string;
  } | null>(null);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatedBatch(null);
    setError("");

    const harvestDate = Math.floor(
      new Date(`${values.harvestDate}T00:00:00Z`).getTime() / 1000
    );

    if (!Number.isSafeInteger(harvestDate) || harvestDate <= 0) {
      setError("Enter a valid harvest date.");
      return;
    }

    setIsSubmitting(true);

    try {
      const batchId = await createHoneyBatch(
        values.honeyType,
        values.hiveId,
        harvestDate,
        values.quantityGrams,
        values.originRegion
      );
      setCreatedBatch({ id: batchId, hiveId: values.hiveId.trim() });
      setValues({
        honeyType: "",
        hiveId: "",
        harvestDate: "",
        quantityGrams: "",
        originRegion: "",
      });

      try {
        await refreshBatches();
      } catch (refreshError) {
        const detail =
          refreshError instanceof Error
            ? refreshError.message
            : "Unknown refresh error.";
        setError(`Batch was created, but the batch list could not refresh: ${detail}`);
      }
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Batch creation failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="stakeholder-form" onSubmit={handleSubmit}>
      <label className="field-preview">
        <span>Honey type</span>
        <input
          value={values.honeyType}
          onChange={(event) =>
            setValues({ ...values, honeyType: event.target.value })
          }
          placeholder="e.g. Orange blossom"
          required
        />
      </label>

      <label className="field-preview">
        <span>Hive ID</span>
        <input
          value={values.hiveId}
          onChange={(event) =>
            setValues({ ...values, hiveId: event.target.value })
          }
          placeholder="e.g. HIVE-012"
          required
        />
      </label>

      <label className="field-preview">
        <span>Harvest date</span>
        <input
          type="date"
          value={values.harvestDate}
          max={today}
          onChange={(event) =>
            setValues({ ...values, harvestDate: event.target.value })
          }
          required
        />
      </label>

      <label className="field-preview">
        <span>Quantity (grams)</span>
        <input
          type="number"
          min="1"
          step="1"
          value={values.quantityGrams}
          onChange={(event) =>
            setValues({ ...values, quantityGrams: event.target.value })
          }
          placeholder="e.g. 50000"
          required
        />
      </label>

      <label className="field-preview">
        <span>Origin region</span>
        <input
          value={values.originRegion}
          onChange={(event) =>
            setValues({ ...values, originRegion: event.target.value })
          }
          placeholder="e.g. Saida, Algeria"
          required
        />
      </label>

      <FormSubmitButton
        isSubmitting={isSubmitting}
        isCorrectNetwork={isCorrectNetwork}
        submittingLabel="Waiting for confirmation..."
        idleLabel="Create honey batch"
      />
      {createdBatch && (
        <div className="batch-created" role="status">
          <p>NEW BATCH CREATED</p>
          <strong># {formatBatchId(createdBatch.id)}</strong>
          <small>
            On-chain ID: {createdBatch.id.toString()} · {createdBatch.hiveId}
          </small>
          <BatchQrDownload batchId={createdBatch.id} />
        </div>
      )}
      <FormFeedback message="" error={error} />
    </form>
  );
}

function BatchStageForm({
  stage,
  selectedBatch,
  onComplete,
}: {
  stage: BatchStage;
  selectedBatch: HoneyBatch | null;
  onComplete: () => void;
}) {
  const { isCorrectNetwork, recordBatchStage, refreshBatches } = useWallet();
  const [values, setValues] = useState({
    location: "",
    notes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const action = {
    processing: "Processing",
    shipment: "Shipment",
    reception: "Reception",
  }[stage];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!selectedBatch) {
      setError("Choose a batch from the incoming batches list.");
      return;
    }

    setIsSubmitting(true);

    try {
      await recordBatchStage(
        stage,
        selectedBatch.id.toString(),
        values.location,
        values.notes
      );
      setMessage(
        `${action} recorded for ${formatBatchId(selectedBatch.id)}.`
      );
      setValues({ location: "", notes: "" });
      onComplete();

      try {
        await refreshBatches();
      } catch (refreshError) {
        const detail =
          refreshError instanceof Error
            ? refreshError.message
            : "Unknown refresh error.";
        setError(`Transaction confirmed, but batch lists could not refresh: ${detail}`);
      }
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : `${action} could not be recorded.`
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="stakeholder-form" onSubmit={handleSubmit}>
      <label className="field-preview">
        <span>Selected batch</span>
        <input
          value={
            selectedBatch
              ? `${formatBatchId(selectedBatch.id)} (On-chain ID: ${selectedBatch.id.toString()})`
              : ""
          }
          placeholder="Choose a batch from the incoming list"
          readOnly
        />
      </label>

      <label className="field-preview">
        <span>
          {stage === "processing" ? "Facility location" : `${action} location`}
        </span>
        <input
          value={values.location}
          onChange={(event) =>
            setValues({ ...values, location: event.target.value })
          }
          placeholder="Enter a location"
          required
        />
      </label>

      <label className="field-preview">
        <span>
          {stage === "shipment" ? "Transport notes" : `${action} notes`}
        </span>
        <textarea
          value={values.notes}
          onChange={(event) =>
            setValues({ ...values, notes: event.target.value })
          }
          placeholder="Add details for the traceability record"
          rows={3}
          required
        />
      </label>

      <FormSubmitButton
        isSubmitting={isSubmitting}
        isCorrectNetwork={isCorrectNetwork}
        isReady={selectedBatch !== null}
        submittingLabel="Waiting for confirmation..."
        idleLabel={`Record ${action.toLowerCase()}`}
      />
      <FormFeedback message={message} error={error} />
    </form>
  );
}

function StakeholderRegistrationForm() {
  const { isCorrectNetwork, registerStakeholder } = useWallet();
  const [account, setAccount] = useState("");
  const [role, setRole] = useState<StakeholderRole>("beekeeper");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setIsSubmitting(true);

    try {
      const submittedAccount = account.trim();
      await registerStakeholder(submittedAccount, role);
      setMessage(
        `${ROLE_LABELS[role]} registered for ${submittedAccount}.`
      );
      setAccount("");
    } catch (registrationError) {
      setError(
        registrationError instanceof Error
          ? registrationError.message
          : "Stakeholder registration failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="stakeholder-form" onSubmit={handleSubmit}>
      <label className="field-preview">
        <span>Wallet address</span>
        <input
          type="text"
          value={account}
          onChange={(event) => setAccount(event.target.value)}
          placeholder="0x..."
          autoComplete="off"
          spellCheck={false}
          required
        />
      </label>

      <label className="field-preview">
        <span>Stakeholder role</span>
        <select
          value={role}
          onChange={(event) =>
            setRole(event.target.value as StakeholderRole)
          }
        >
          {stakeholderRoles.map((option) => (
            <option value={option} key={option}>
              {ROLE_LABELS[option]}
            </option>
          ))}
        </select>
      </label>

      <FormSubmitButton
        isSubmitting={isSubmitting}
        isCorrectNetwork={isCorrectNetwork}
        submittingLabel="Waiting for confirmation..."
        idleLabel="Register stakeholder"
      />
      <FormFeedback message={message} error={error} />
    </form>
  );
}

function BatchRecords({
  batches,
  isLoading,
  error,
  emptyMessage,
  actionLabel,
  onSelectBatch,
  showAllDetails = false,
  showQr = false,
  onOpenQr,
  onViewHistory,
  loadingLabel = "Loading on-chain batches...",
}: {
  batches: HoneyBatch[];
  isLoading: boolean;
  error: string;
  emptyMessage: string;
  actionLabel?: string;
  onSelectBatch?: (batch: HoneyBatch) => void;
  showAllDetails?: boolean;
  showQr?: boolean;
  onOpenQr?: (batch: HoneyBatch) => void;
  onViewHistory?: (batch: HoneyBatch) => void;
  loadingLabel?: string;
}) {
  if (isLoading) {
    return <p className="integration-note" role="status">{loadingLabel}</p>;
  }

  if (error) {
    return <p className="action-feedback error-message" role="alert">{error}</p>;
  }

  if (batches.length === 0) {
    return <p className="integration-note">{emptyMessage}</p>;
  }

  const hasActions =
    Boolean(actionLabel) || showQr || Boolean(onViewHistory);

  return (
    <div className="batch-table-wrap">
      <table className="batch-table">
        <thead>
          <tr>
            <th>Batch ID</th>
            <th>Honey type</th>
            <th>Hive ID</th>
            {showAllDetails && (
              <>
                <th>Beekeeper</th>
                <th>Quantity</th>
                <th>Origin region</th>
              </>
            )}
            <th>Status</th>
            {hasActions && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {batches.map((batch) => (
            <tr key={batch.id.toString()}>
              <td>
                <strong>{formatBatchId(batch.id)}</strong>
                <small>On-chain ID: {batch.id.toString()}</small>
              </td>
              <td>{batch.honeyType}</td>
              <td>{batch.hiveId}</td>
              {showAllDetails && (
                <>
                  <td className="batch-address">{batch.beekeeper}</td>
                  <td>{batch.quantityGrams.toLocaleString()} g</td>
                  <td>{batch.originRegion}</td>
                </>
              )}
              <td>
                <span className="status-badge">
                  {BATCH_STATUS_LABELS[batch.status]}
                </span>
              </td>
              {hasActions && (
                <td>
                  <div className="batch-row-actions">
                    {actionLabel && onSelectBatch && (
                      <button
                        className="secondary-button batch-action-button"
                        type="button"
                        onClick={() => onSelectBatch(batch)}
                      >
                        {actionLabel}
                      </button>
                    )}
                    {showQr && onOpenQr && (
                      <button
                        className="secondary-button batch-action-button"
                        type="button"
                        onClick={() => onOpenQr(batch)}
                      >
                        Reopen QR
                      </button>
                    )}
                    {onViewHistory && (
                      <button
                        className="secondary-button batch-action-button"
                        type="button"
                        onClick={() => onViewHistory(batch)}
                      >
                        View History
                      </button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const API_ROLE_LABELS: Record<string, string> = {
  DEFAULT_ADMIN_ROLE: "Administrator",
  BEEKEEPER_ROLE: "Beekeeper",
  PROCESSOR_ROLE: "Processor",
  DISTRIBUTOR_ROLE: "Distributor",
  RETAILER_ROLE: "Retailer",
};

function StakeholderDirectory({
  stakeholders,
  isLoading,
  error,
  onRefresh,
}: {
  stakeholders: ApiStakeholder[];
  isLoading: boolean;
  error: string;
  onRefresh: () => void;
}) {
  return (
    <section className="content-card" id="directory">
      <div className="dialog-heading">
        <div>
          <p className="eyebrow">STAKEHOLDER DIRECTORY</p>
          <h2>Registered roles</h2>
        </div>
        <button className="secondary-button" type="button" onClick={onRefresh}>
          Refresh
        </button>
      </div>

      {isLoading ? (
        <p className="integration-note" role="status">
          Loading synchronized stakeholders...
        </p>
      ) : error ? (
        <p className="action-feedback error-message" role="alert">{error}</p>
      ) : stakeholders.length === 0 ? (
        <p className="integration-note">No stakeholders have been indexed yet.</p>
      ) : (
        <div className="batch-table-wrap">
          <table className="batch-table">
            <thead>
              <tr>
                <th>Wallet address</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last updated block</th>
              </tr>
            </thead>
            <tbody>
              {stakeholders.map((stakeholder) => (
                <tr
                  key={`${stakeholder.walletAddress}:${stakeholder.role}`}
                >
                  <td className="batch-address">{stakeholder.walletAddress}</td>
                  <td>{API_ROLE_LABELS[stakeholder.role] ?? stakeholder.role}</td>
                  <td>
                    <span className="status-badge">
                      {stakeholder.active ? "ACTIVE" : "REVOKED"}
                    </span>
                  </td>
                  <td>{stakeholder.lastUpdatedBlock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Dashboard({ config }: { config: PortalConfig }) {
  const {
    address,
    batches,
    isCorrectNetwork,
    refreshBatches,
  } = useWallet();
  const [batchLoadState, setBatchLoadState] = useState<{
    key: string;
    error: string;
  } | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<HoneyBatch | null>(null);
  const [historyBatch, setHistoryBatch] = useState<HoneyBatch | null>(null);
  const [qrBatch, setQrBatch] = useState<HoneyBatch | null>(null);
  const isAdministrator = config.role === "Administrator";
  const adminBatches = useApiResource(
    "admin-batches",
    getBatches,
    { enabled: isAdministrator, pollIntervalMs: 5000 }
  );
  const adminStakeholders = useApiResource(
    "admin-stakeholders",
    getStakeholders,
    { enabled: isAdministrator, pollIntervalMs: 5000 }
  );
  const batchRequestKey = `${config.role}:${address ?? ""}:${isCorrectNetwork}`;

  useEffect(() => {
    if (!isCorrectNetwork || isAdministrator) return;

    let isCurrent = true;

    void refreshBatches()
      .then(() => {
        if (isCurrent) {
          setBatchLoadState({ key: batchRequestKey, error: "" });
        }
      })
      .catch((loadError: unknown) => {
        if (isCurrent) {
          setBatchLoadState({
            key: batchRequestKey,
            error:
            loadError instanceof Error
              ? loadError.message
              : "Could not load on-chain batches.",
          });
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [
    address,
    batchRequestKey,
    config.role,
    isAdministrator,
    isCorrectNetwork,
    refreshBatches,
  ]);

  const isLoadingBatches =
    isAdministrator
      ? adminBatches.isLoading
      : isCorrectNetwork && batchLoadState?.key !== batchRequestKey;
  const batchLoadError =
    isAdministrator
      ? adminBatches.error?.message ?? ""
      : batchLoadState?.key === batchRequestKey
        ? batchLoadState.error
        : "";

  const portalBatches = isAdministrator ? (adminBatches.data ?? []) : batches.filter((batch) => {
    if (config.role === "Beekeeper") {
      return (
        address !== null &&
        batch.beekeeper.toLowerCase() === address.toLowerCase()
      );
    }

    if (config.role === "Processor") return batch.status === 0;
    if (config.role === "Distributor") return batch.status === 1;
    if (config.role === "Retailer") return batch.status === 2;
    return true;
  });

  const actionLabels: Partial<Record<PortalConfig["role"], string>> = {
    Processor: "Process batch",
    Distributor: "Ship batch",
    Retailer: "Confirm reception",
  };
  const dashboardStats = isAdministrator
    ? [
        {
          label: "ACTIVE STAKEHOLDERS",
          value: adminStakeholders.data
            ? String(adminStakeholders.data.filter((stakeholder) => stakeholder.active).length)
            : "—",
          note: "Synchronized from contract events",
        },
        {
          label: "HONEY BATCHES",
          value: adminBatches.data ? String(adminBatches.data.length) : "—",
          note: "Indexed from the HoneyTrace contract",
        },
        {
          label: "IN TRANSIT",
          value: adminBatches.data
            ? String(adminBatches.data.filter((batch) => batch.status === 2).length)
            : "—",
          note: "Shipment recorded, awaiting receipt",
        },
      ]
    : config.stats;

  return (
    <WorkspaceLayout
      role={config.role}
      walletLabel={config.wallet}
      navigation={config.navigation}
    >
      <div className="dashboard-content" id="overview">

        <div className="page-heading">
          <BeeDecorations />
          <div>
            <p className="eyebrow">HONEYTRACE / {config.role.toUpperCase()}</p>
            <h1>{config.title}</h1>
            <p>{config.subtitle}</p>
          </div>

          <span className="preview-badge">
            {isAdministrator ? "LIVE API MIRROR" : "ON-CHAIN BATCHES"}
          </span>
        </div>

        <section className="stats-grid">
          {dashboardStats.map((stat) => (
            <article className="metric-card" key={stat.label}>
              <p>{stat.label}</p>
              <h2>{stat.value}</h2>
              <small>{stat.note}</small>
            </article>
          ))}
        </section>

        <div className="portal-grid">

          <section className="content-card" id="records">
            <p className="eyebrow">SUPPLY CHAIN RECORDS</p>
            <h2>{config.sectionTitle}</h2>

            <BatchRecords
              batches={portalBatches}
              isLoading={isLoadingBatches}
              error={batchLoadError}
              loadingLabel={
                isAdministrator
                  ? "Loading synchronized batches..."
                  : undefined
              }
              emptyMessage={getEmptyBatchMessage(config.role)}
              actionLabel={actionLabels[config.role]}
              onSelectBatch={setSelectedBatch}
              showAllDetails={config.role === "Administrator"}
              showQr={config.role === "Beekeeper"}
              onOpenQr={setQrBatch}
              onViewHistory={
                config.role === "Administrator" ? setHistoryBatch : undefined
              }
            />
          </section>

          <section className="content-card action-card" id="action">
            <p className="eyebrow">OPERATIONAL ACTION</p>
            <h2>{config.actionTitle}</h2>

            {config.role === "Administrator" ? (
              <StakeholderRegistrationForm />
            ) : config.role === "Beekeeper" ? (
              <HoneyBatchForm />
            ) : (
              <BatchStageForm
                stage={roleStages[config.role]}
                selectedBatch={selectedBatch}
                onComplete={() => setSelectedBatch(null)}
              />
            )}

            {config.role !== "Administrator" && (
              <p className="integration-note">
                {config.role === "Beekeeper"
                  ? "Your confirmed batches appear in My batches below."
                  : `Select a batch from the incoming list, then confirm the update in MetaMask on ${NETWORK_NAME}.`}
              </p>
            )}
          </section>

        </div>

        <section className="content-card workflow-card" id="workflow">
          <p className="eyebrow">THE HONEYTRACE JOURNEY</p>
          <h2>One connected supply chain.</h2>

          <div className="workflow-stages">
            {["Harvested", "Processed", "Shipped", "Received"].map(
              (stage, index) => (
                <div key={stage}>
                  <strong>0{index + 1}</strong>
                  <span>{stage}</span>
                </div>
              )
            )}
          </div>
        </section>

        {isAdministrator && (
          <StakeholderDirectory
            stakeholders={adminStakeholders.data ?? []}
            isLoading={adminStakeholders.isLoading}
            error={adminStakeholders.error?.message ?? ""}
            onRefresh={adminStakeholders.refresh}
          />
        )}
        <div id="activity" />

      </div>
      {historyBatch && (
        <BatchHistoryDialog
          batch={historyBatch}
          onClose={() => setHistoryBatch(null)}
        />
      )}
      {qrBatch && (
        <BatchQrDialog batch={qrBatch} onClose={() => setQrBatch(null)} />
      )}
    </WorkspaceLayout>
  );
}

export function AdminPortal() {
  return <Dashboard config={portals.admin} />;
}

export function BeekeeperPortal() {
  return <Dashboard config={portals.beekeeper} />;
}

export function ProcessorPortal() {
  return <Dashboard config={portals.processor} />;
}

export function DistributorPortal() {
  return <Dashboard config={portals.distributor} />;
}

export function RetailerPortal() {
  return <Dashboard config={portals.retailer} />;
}
