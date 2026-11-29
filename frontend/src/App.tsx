import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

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

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public experience */}
        <Route path="/" element={<PublicHome />} />
        <Route path="/scan" element={<ScanPage />} />
        <Route path="/verify/:batchId" element={<VerifyBatchPage />} />

        {/* Stakeholder experiences */}
        <Route path="/admin/*" element={<AdminPortal />} />
        <Route path="/beekeeper/*" element={<BeekeeperPortal />} />
        <Route path="/processor/*" element={<ProcessorPortal />} />
        <Route path="/distributor/*" element={<DistributorPortal />} />
        <Route path="/retailer/*" element={<RetailerPortal />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}