import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Backdrop from './components/Backdrop';
import LandingPage from './pages/LandingPage';
import SearchPage from './pages/SearchPage';
import VerifyOtpPage from './pages/VerifyOtpPage';
import ScanningPage from './pages/ScanningPage';
import ResultsPage from './pages/ResultsPage';

export function VerifyOtpRedirect() {
  const location = useLocation();
  return <Navigate to="/verify" state={location.state} replace />;
}

export default function AppRouter() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Backdrop />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/verify" element={<VerifyOtpPage />} />
        <Route path="/verify-otp" element={<VerifyOtpRedirect />} />
        <Route path="/scanning" element={<ScanningPage />} />
        <Route path="/results" element={<ResultsPage />} />
        {/* Unknown routes fall back to the landing page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
