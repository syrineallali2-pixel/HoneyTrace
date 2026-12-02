import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useWallet } from "../hooks/WalletContext";

import { NETWORK_NAME } from "../blockchain/config";
import { ROLE_LABELS, ROLE_ROUTES } from "../types/roles";

export default function ConnectWalletButton() {

  const {
    address,
    roles,
    isConnecting,
    isCorrectNetwork,
    error,
    connectWallet,
    switchNetwork,
  } = useWallet();

  const navigate = useNavigate();

  const [message, setMessage] = useState("");

  async function handleClick() {

    setMessage("");

    if (address && !isCorrectNetwork) {

      try {
        await switchNetwork();
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : `Please switch to ${NETWORK_NAME} in MetaMask.`
        );
      }

      return;
    }

    const detectedRoles = await connectWallet();

    if (detectedRoles.length === 1) {

      navigate(ROLE_ROUTES[detectedRoles[0]]);

    } else if (detectedRoles.length > 1) {

      navigate("/workspaces");

    } else if (address === null) {

      setMessage("No authorized wallet was connected.");

    } else {

      setMessage(
        "Wallet connected, but no HoneyTrace stakeholder role is registered."
      );

    }

  }

  const buttonLabel = isConnecting
    ? "Connecting..."
    : address && !isCorrectNetwork
      ? `Switch to ${NETWORK_NAME}`
      : address
        ? `${address.slice(0, 6)}...${address.slice(-4)}`
        : "Connect wallet";

  return (
    <div className="wallet-connection">

      <button
        type="button"
        className="primary-button"
        disabled={isConnecting}
        onClick={handleClick}
      >
        {buttonLabel}
      </button>

      {error && (
        <p className="wallet-message error-message">
          {error}
        </p>
      )}

      {message && (
        <p className="wallet-message">
          {message}
        </p>
      )}

      {address && isCorrectNetwork && roles.length > 0 && (
        <p className="wallet-message success-message">
          Connected · {roles.map((role) => ROLE_LABELS[role]).join(", ")}
        </p>
      )}

    </div>
  );
}