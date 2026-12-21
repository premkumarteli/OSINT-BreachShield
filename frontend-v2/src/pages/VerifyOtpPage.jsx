import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import api from '../lib/api';
import PageShell from '../components/PageShell';
import { buildSendOtpPayload } from '../lib/otpPayload';
import { maskIdentifier } from '../lib/maskIdentifier';

export default function VerifyOtpPage() {
  const navigate = useNavigate();
  const hiddenInputRef = useRef(null);

  const targetEmail = sessionStorage.getItem('osint_target_email') || '';
  const targetType = sessionStorage.getItem('osint_target_type') || (targetEmail.includes('@') ? 'email' : 'phone');

  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [apiError, setApiError] = useState('');
  const [cooldown, setCooldown] = useState(30);
  const [timeLeft, setTimeLeft] = useState(300);

  // 30-second resend cooldown timer
  const isCoolingDown = cooldown > 0;
  useEffect(() => {
    if (!isCoolingDown) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isCoolingDown]);

  // 5-minute expiry timer
  const isTimeRemaining = timeLeft > 0;
  useEffect(() => {
    if (!isTimeRemaining) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isTimeRemaining]);

  // Route Guard: redirect to /search if pending identifier is missing
  if (!targetEmail) {
    return <Navigate to="/search" replace />;
  }

  const maskedTarget = maskIdentifier(targetEmail, targetType);

  const handleOtpChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(val);
    setApiError('');
  };

  const handleVerify = async (e) => {
    if (e) e.preventDefault();
    if (otp.length !== 6 || loading) return;

    setLoading(true);
    setApiError('');

    try {
      const res = await api.post('/api/auth/verify-otp', {
        email: targetEmail,
        otp: otp.trim()
      });

      if (res.data && res.data.success) {
        if (res.data.token) {
          sessionStorage.setItem('osint_token', res.data.token);
        }
        sessionStorage.setItem('osint_verified_email', targetEmail);
        navigate('/scanning', { replace: true });
      } else {
        const errorMsg = res.data?.error || 'Invalid verification code.';
        setApiError(errorMsg);
        setOtp('');
        hiddenInputRef.current?.focus();
      }
    } catch (err) {
      const errData = err.response?.data;
      const baseErr = errData?.error || err.message || 'Verification failed. Please try again.';
      if (errData?.attemptsRemaining !== undefined) {
        setApiError(`${baseErr} (${errData.attemptsRemaining} attempts remaining)`);
      } else {
        setApiError(baseErr);
      }
      setOtp('');
      hiddenInputRef.current?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if ((cooldown > 0 && timeLeft > 0) || resending || loading) return;

    setResending(true);
    setApiError('');

    try {
      const payload = buildSendOtpPayload(targetEmail, targetType);
      const res = await api.post('/api/auth/send-otp', payload);
      if (res.data && res.data.success !== false) {
        setCooldown(30);
        setTimeLeft(300);
        setOtp('');
        hiddenInputRef.current?.focus();
      } else {
        setApiError(res.data?.error || 'Failed to resend verification code.');
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || err.message || 'Failed to resend verification code.';
      setApiError(errMsg);
    } finally {
      setResending(false);
    }
  };

  const formatTime = (sec) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <PageShell>
      <div className="finder" role="region" aria-label="otp-verification-card">
        <h1 className="h1">Enter your code</h1>
        <p className="sub">We sent a verification code to <strong>{maskedTarget}</strong></p>
        {process.env.NODE_ENV !== 'test' && (
          <p className="hint" style={{ marginTop: -12 }}>
            Prototype mode: enter any 6 digits (e.g. <strong>123456</strong>), or <strong>000000</strong> to preview error state.
          </p>
        )}

        <form onSubmit={handleVerify} noValidate style={{ display: 'grid', gap: 20 }}>
          <div>
            <label className="field-label" htmlFor="otp-digit-input">6-digit code</label>
            <div className="otp-row" onClick={() => hiddenInputRef.current?.focus()} role="group" aria-label="6-digit verification code">
              {[0, 1, 2, 3, 4, 5].map((index) => {
                const char = otp[index] || '';
                const isActive = otp.length === index || (index === 5 && otp.length === 6);
                return (
                  <div key={index} className={`otp-cell ${char ? 'filled' : ''} ${isActive ? 'focused' : ''}`}>
                    {char}
                    {!char && isActive && <span className="otp-cursor" />}
                  </div>
                );
              })}
              <input
                ref={hiddenInputRef}
                id="otp-digit-input"
                className="otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={handleOtpChange}
                aria-label="otp-input"
                aria-busy={loading}
                disabled={loading}
                autoFocus
                maxLength={6}
              />
            </div>
          </div>

          {apiError && <div className="alert" role="alert"><span>⚠ {apiError}</span></div>}

          <div className="cta-row">
            <button type="submit" className="btn" disabled={loading || otp.length !== 6} aria-label="verify-otp-button">
              {loading ? 'Verifying…' : 'Verify'}
            </button>
            <button
              type="button"
              className="link-btn"
              disabled={(cooldown > 0 && timeLeft > 0) || resending || loading}
              onClick={handleResend}
              aria-label="resend-otp-button"
            >
              {resending ? 'Sending...' : cooldown > 0 && timeLeft > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
            </button>
          </div>
        </form>

        <div className="otp-meta">
          <span aria-label="Countdown Timer">
            {timeLeft <= 0 ? <span className="expired">Code expired</span> : <>Expires in <strong>{formatTime(timeLeft)}</strong></>}
          </span>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              sessionStorage.removeItem('osint_target_email');
              sessionStorage.removeItem('osint_target_type');
              sessionStorage.removeItem('osint_token');
              sessionStorage.removeItem('osint_verified_email');
              navigate('/search');
            }}
          >
            ← Change email or phone number
          </button>
        </div>
      </div>
    </PageShell>
  );
}
