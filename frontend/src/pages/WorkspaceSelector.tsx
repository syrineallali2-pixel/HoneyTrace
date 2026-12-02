import { Link } from "react-router-dom";

import { useWallet } from "../hooks/WalletContext";

import { ROLE_LABELS, ROLE_ROUTES } from "../types/roles";

export default function WorkspaceSelector() {

  const { roles, address } = useWallet();

  return (
    <main className="scanner-card">
      <p className="eyebrow">HONEYTRACE WORKSPACES</p>

      <h1>Choose your workspace.</h1>

      <p>Wallet: {address}</p>

      <div className="workspace-options">

        {roles.map((role) => (
          <Link
            key={role}
            to={ROLE_ROUTES[role]}
            className="secondary-button workspace-option"
          >
            {ROLE_LABELS[role]} →
          </Link>
        ))}

      </div>

    </main>
  );
}