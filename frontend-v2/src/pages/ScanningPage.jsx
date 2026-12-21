import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import api from '../lib/api';
import { checkKAnonymity } from '../lib/kAnonymity';
import PageShell from '../components/PageShell';
import Lens from '../components/Lens';
import { maskIdentifier } from '../lib/maskIdentifier';
import { checkProtectedGuard } from '../lib/authGuards';

const MIN_SCAN_TIME_MS = 1000;

const SCAN_STEPS = [
  'Looking up breach records…',
  'Matching records to your target…',
  'Scoring the exposure…'
];

export default function ScanningPage() {
  const navigate = useNavigate();

  // Run Route Guard first
  const guard = checkProtectedGuard();
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [scanStep, setScanStep] = useState(0);

  // Cycle through scanning status steps every 2.5s while searching
  useEffect(() => {
    const interval = setInterval(() => {
      setScanStep((prev) => Math.min(prev + 1, SCAN_STEPS.length - 1));
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  // Explicitly ensure page scrolling is unblocked on mount
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflowY;
    const prevBodyHeight = document.body.style.height;
    const prevHtmlOverflow = document.documentElement.style.overflowY;
    const prevHtmlHeight = document.documentElement.style.height;

    document.body.style.overflowY = 'auto';
    document.body.style.height = 'auto';
    document.documentElement.style.overflowY = 'auto';
    document.documentElement.style.height = 'auto';

    return () => {
      document.body.style.overflowY = prevBodyOverflow;
      document.body.style.height = prevBodyHeight;
      document.documentElement.style.overflowY = prevHtmlOverflow;
      document.documentElement.style.height = prevHtmlHeight;
    };
  }, []);

  // StrictMode double-execution & in-flight request guard
  const requestFiredRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    if (!guard.allow) return;
    if (requestFiredRef.current) return;
    requestFiredRef.current = true;

    const controller = new AbortController();
    const startTime = Date.now();

    async function executeScan() {
      setError(null);
      const verifiedTarget = sessionStorage.getItem('osint_verified_email') || '';
      const token = sessionStorage.getItem('osint_token');
      const isPhone = !verifiedTarget.includes('@');
      const searchType = isPhone ? 'Phone' : 'Email';

      const payload = {
        query: verifiedTarget,
        searchType,
        osintType: 'MOBILE_OSINT'
      };
      if (token) payload.token = token;

      try {
        const [res, kAnonData] = await Promise.all([
          api.post('/api/search', payload, {
            signal: controller.signal
          }),
          checkKAnonymity(verifiedTarget).catch(() => null)
        ]);

        const elapsed = Date.now() - startTime;
        const delay = Math.max(0, MIN_SCAN_TIME_MS - elapsed);
        if (delay > 0) {
          await new Promise((r) => setTimeout(r, delay));
        }

        if (controller.signal.aborted || !isMountedRef.current) return;

        if (res.data && res.data.success) {
          const mergedResult = {
            ...res.data.data,
            ...(kAnonData ? { kAnonymity: kAnonData } : {})
          };
          navigate('/results', { replace: true, state: { result: mergedResult } });
        } else {
          setError({
            type: 'generic',
            message: res.data?.error || 'Failed to retrieve scan results.'
          });
        }
      } catch (err) {
        if (controller.signal.aborted || !isMountedRef.current) return;

        const status = err.response?.status;
        const serverMsg = err.response?.data?.error || err.message || 'Error communicating with intelligence feeds.';

        if (status === 403) {
          sessionStorage.removeItem('osint_token');
          sessionStorage.removeItem('osint_verified_email');
          // 403 -> redirect /verify with server message
          navigate('/verify', { replace: true, state: { error: serverMsg } });
          return;
        }

        if (status === 429) {
          // Rate limit -> show error state with server message
          setError({
            type: 'rate_limit',
            message: serverMsg
          });
          return;
        }

        // Network or other generic error -> offer Retry and Back to search
        setError({
          type: 'network',
          message: serverMsg
        });
      }
    }

    executeScan();

    return () => {
      isMountedRef.current = false;
      setTimeout(() => {
        if (!isMountedRef.current) {
          controller.abort();
        }
      }, 0);
    };
  }, [guard.allow, retryCount, navigate]);

  if (!guard.allow) {
    return <Navigate to={guard.redirectTo || '/search'} replace />;
  }

  const verifiedTarget = sessionStorage.getItem('osint_verified_email') || '';
  const targetType = sessionStorage.getItem('osint_target_type') || (verifiedTarget.includes('@') ? 'email' : 'phone');
  const maskedTarget = maskIdentifier(verifiedTarget, targetType);

  const handleBackToSearch = () => {
    sessionStorage.removeItem('osint_target_email');
    sessionStorage.removeItem('osint_target_type');
    sessionStorage.removeItem('osint_token');
    sessionStorage.removeItem('osint_verified_email');
    navigate('/search');
  };

  const handleRetry = () => {
    requestFiredRef.current = false;
    setRetryCount((prev) => prev + 1);
  };

  return (
    <PageShell>
      {!error && <Lens mode="orbit" />}
      {error ? (
        <div className="scan" role="status" aria-live="polite">
          <h1 className="h1">{error.type === 'rate_limit' ? 'Rate Limit Exceeded' : 'Scan Failed'}</h1>
          <p className="sub">{error.message}</p>
          <div className="scan-actions">
            {error.type !== 'rate_limit' && (
              <button type="button" className="btn" onClick={handleRetry}>Retry</button>
            )}
            <button type="button" className="btn glass" onClick={handleBackToSearch}>Back to search</button>
          </div>
        </div>
      ) : (
        <div className="scan" role="status" aria-live="polite">
          <h1 className="h1">Scanning</h1>
          <p className="sub">Checking the sources for <strong>{maskedTarget}</strong></p>
          <ol className="scan-steps">
            {SCAN_STEPS.map((label, i) => (
              <li key={label} className={i < scanStep ? 'done' : i === scanStep ? 'active' : ''}>
                <i aria-hidden="true" />{label}
              </li>
            ))}
          </ol>
        </div>
      )}
    </PageShell>
  );
}
