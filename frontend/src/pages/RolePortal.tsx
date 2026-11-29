
import WorkspaceLayout, {
  type NavigationItem,
} from "../layouts/WorkspaceLayout";

interface PortalConfig {
  role: string;
  wallet: string;
  title: string;
  subtitle: string;
  navigation: NavigationItem[];
  stats: { label: string; value: string; note: string }[];
  sectionTitle: string;
  actionTitle: string;
  fields: string[];
  rows: string[][];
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
    sectionTitle: "Registered stakeholders",
    actionTitle: "Add a stakeholder",
    fields: ["Wallet address", "Stakeholder role"],
    rows: [
      ["0x7099...79C8", "Beekeeper", "Active"],
      ["0x3C44...93BC", "Processor", "Active"],
      ["0x90F7...B906", "Distributor", "Active"],
      ["0x15D3...A65", "Retailer", "Active"],
    ],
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
    sectionTitle: "My recent batches",
    actionTitle: "Create a honey batch",
    fields: ["Honey type", "Hive ID", "Harvest date", "Quantity (grams)"],
    rows: [
      ["HNY-0001", "Saida", "Harvested"],
      ["HNY-0002", "Tlemcen", "Processed"],
      ["HNY-0003", "Mascara", "Harvested"],
    ],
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
    fields: ["Batch ID", "Facility location", "Processing notes"],
    rows: [
      ["HNY-0001", "Saida", "Harvested"],
      ["HNY-0004", "Mascara", "Harvested"],
    ],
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
    fields: ["Batch ID", "Shipment location", "Transport notes"],
    rows: [
      ["HNY-0002", "Oran", "Processed"],
      ["HNY-0005", "Mascara", "Processed"],
    ],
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
    fields: ["Batch ID", "Reception location", "Inspection notes"],
    rows: [
      ["HNY-0002", "Oran", "Shipped"],
      ["HNY-0005", "Mascara", "Shipped"],
    ],
  },
};

function Dashboard({ config }: { config: PortalConfig }) {
  return (
    <WorkspaceLayout
      role={config.role}
      walletLabel={config.wallet}
      navigation={config.navigation}
    >
      <div className="dashboard-content" id="overview">

        <div className="page-heading">
          <div>
            <p className="eyebrow">HONEYTRACE / {config.role.toUpperCase()}</p>
            <h1>{config.title}</h1>
            <p>{config.subtitle}</p>
          </div>

          <span className="preview-badge">SAMPLE DATA</span>
        </div>

        <section className="stats-grid">
          {config.stats.map((stat) => (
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

            <div className="records-list">
              {config.rows.map((row) => (
                <div className="record-row" key={row[0]}>
                  {row.map((value, index) => (
                    <span key={index}>
                      {value}
                    </span>
                  ))}

                  <span className="status-badge">{row[row.length - 1]}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="content-card action-card" id="action">
            <p className="eyebrow">OPERATIONAL ACTION</p>
            <h2>{config.actionTitle}</h2>

            {config.fields.map((field) => (
              <label className="field-preview" key={field}>
                <span>{field}</span>
                <input disabled placeholder={`${field} — integration pending`} />
              </label>
            ))}

            <p className="integration-note">
              Blockchain transactions and wallet confirmation
              will be enabled in the next development phase.
            </p>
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

        <div id="directory" />
        <div id="activity" />

      </div>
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
