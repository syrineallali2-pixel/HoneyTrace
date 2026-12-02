import type { ReactNode } from "react";

import { Navigate } from "react-router-dom";

import { useWallet } from "../hooks/WalletContext";

import type { AppRole } from "../types/roles";

interface ProtectedRouteProps {
  requiredRole: AppRole;
  children: ReactNode;
}

export default function ProtectedRoute({
  requiredRole,
  children,
}: ProtectedRouteProps) {

  const {
    isConnected,
    isCorrectNetwork,
    roles,
  } = useWallet();

  if (!isConnected) {
    return <Navigate to="/" replace />;
  }

  if (!isCorrectNetwork) {
    return <Navigate to="/" replace />;
  }

  if (!roles.includes(requiredRole)) {
    return <Navigate to="/workspaces" replace />;
  }

  return children;
}