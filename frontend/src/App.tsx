import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { WalletProvider } from "./hooks/WalletContext";

import ProtectedRoute from "./components/ProtectedRoute";

import {
  AdminPortal,
  BeekeeperPortal,
  ProcessorPortal,
  DistributorPortal,
  RetailerPortal,
} from "./pages/RolePortal";

import {
  PublicHome,
  ScanPage,
  VerifyBatchPage,
} from "./pages/public/PublicPages";

import WorkspaceSelector from "./pages/WorkspaceSelector";

export default function App() {

  return (
    <BrowserRouter>

      <WalletProvider>

        <Routes>

          {/* PUBLIC */}

          <Route path="/" element={<PublicHome />} />

          <Route path="/scan" element={<ScanPage />} />

          <Route
            path="/verify/:batchId"
            element={<VerifyBatchPage />}
          />

          <Route
            path="/workspaces"
            element={<WorkspaceSelector />}
          />


          {/* ADMIN */}

          <Route
            path="/admin/*"
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminPortal />
              </ProtectedRoute>
            }
          />


          {/* BEEKEEPER */}

          <Route
            path="/beekeeper/*"
            element={
              <ProtectedRoute requiredRole="beekeeper">
                <BeekeeperPortal />
              </ProtectedRoute>
            }
          />


          {/* PROCESSOR */}

          <Route
            path="/processor/*"
            element={
              <ProtectedRoute requiredRole="processor">
                <ProcessorPortal />
              </ProtectedRoute>
            }
          />


          {/* DISTRIBUTOR */}

          <Route
            path="/distributor/*"
            element={
              <ProtectedRoute requiredRole="distributor">
                <DistributorPortal />
              </ProtectedRoute>
            }
          />


          {/* RETAILER */}

          <Route
            path="/retailer/*"
            element={
              <ProtectedRoute requiredRole="retailer">
                <RetailerPortal />
              </ProtectedRoute>
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>

      </WalletProvider>

    </BrowserRouter>
  );
}