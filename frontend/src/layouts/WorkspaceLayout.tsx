
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Leaf, Wallet, CircleDot } from "lucide-react";

export interface NavigationItem {
  label: string;
  href: string;
}

interface WorkspaceLayoutProps {
  role: string;
  walletLabel: string;
  navigation: NavigationItem[];
  children: ReactNode;
}

export default function WorkspaceLayout({
  role,
  walletLabel,
  navigation,
  children,
}: WorkspaceLayoutProps) {
  return (
    <div className="workspace">

      <aside className="sidebar">
        <Link to="/" className="brand">
          <span>honeytrace</span>
          <small>SUPPLY CHAIN CONTROL</small>
        </Link>

        <div className="sidebar-section">
          <p className="sidebar-label">WORKSPACE</p>

          <nav className="sidebar-nav">
            {navigation.map((item, index) => (
              <a
                key={item.href}
                href={item.href}
                className={`nav-item ${index === 0 ? "active" : ""}`}
              >
                <CircleDot size={13} />
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="wallet-card">
            <Wallet size={15} />
            <div>
              <small>DEMO IDENTITY</small>
              <strong>{role}</strong>
              <span>{walletLabel}</span>
            </div>
          </div>

          <p className="network-label">
            <Leaf size={12} />
            LOCAL ETHEREUM · 31337
          </p>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="topbar">
          <span>{role.toUpperCase()} WORKSPACE</span>

          <span className="connection-status">
            <span className="status-dot" />
            DEVELOPMENT PREVIEW
          </span>
        </header>

        {children}
      </main>

    </div>
  );
}
