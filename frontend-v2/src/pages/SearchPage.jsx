import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { buildSendOtpPayload } from '../lib/otpPayload';
import PageShell from '../components/PageShell';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;

export default function SearchPage() {
  const navigate = useNavigate();
  const [identifierType, setIdentifierType] = useState('email');
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const validateInput = (type, val) => {
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (type === 'phone') {
      return PHONE_REGEX.test(trimmed.replace(/[\s-]/g, ''))
        ? '' : 'Please enter a valid phone number (10 to 15 digits)';
    }
    return EMAIL_REGEX.test(trimmed) ? '' : 'Please enter a valid email address';
  };

  const isFormValid = () => {
    const trimmed = email.trim();
    if (!trimmed) return false;
    if (identifierType === 'phone') return PHONE_REGEX.test(trimmed.replace(/[\s-]/g, ''));
    return EMAIL_REGEX.test(trimmed);
  };

  const handleTypeSelect = (newType) => {
    setIdentifierType(newType);
    setApiError('');
    setValidationError(email.trim() ? validateInput(newType, email) : '');
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setEmail(val);
    setApiError('');
    setValidationError(validateInput(identifierType, val));
  };

  const handleGenerateOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanTarget = email.trim();
    const isPhoneType = identifierType === 'phone';
    const err = validateInput(identifierType, cleanTarget);

    if (err || !cleanTarget) {
      setValidationError(err || (isPhoneType ? 'Please enter a valid phone number' : 'Please enter a valid email address'));
      return;
    }

    setLoading(true);
    setApiError('');

    try {
      const payload = buildSendOtpPayload(cleanTarget, identifierType);
      const res = await api.post('/api/auth/send-otp', payload);
      if (res.data && res.data.success === true) {
        // Clear stale verified state when a new identifier is submitted
        sessionStorage.removeItem('osint_token');
        sessionStorage.removeItem('osint_verified_email');
        const storedTarget = isPhoneType ? cleanTarget.replace(/[\s-]/g, '') : cleanTarget.toLowerCase();
        sessionStorage.setItem('osint_target_email', storedTarget);
        sessionStorage.setItem('osint_target_type', identifierType);
        navigate('/verify', { state: { email: storedTarget, identifierType } });
      } else {
        setApiError(res.data?.error || 'Failed to dispatch verification code.');
      }
    } catch (err2) {
      setApiError(err2.response?.data?.error || err2.message || 'Failed to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell>
      <div className="finder">
        <h1 className="h1">Check an email or phone number</h1>
        <p className="sub">We email a one-time code to confirm it is yours. Nothing is searched until you enter it.</p>

        <form onSubmit={handleGenerateOtp} noValidate style={{ display: 'grid', gap: 18 }} role="search">
          <div className="seg glass" role="radiogroup" aria-label="Search by" data-value={identifierType}>
            <button type="button" role="radio" aria-checked={identifierType === 'email'} onClick={() => handleTypeSelect('email')} disabled={loading}>
              Email
            </button>
            <button type="button" role="radio" aria-checked={identifierType === 'phone'} onClick={() => handleTypeSelect('phone')} disabled={loading}>
              Phone
            </button>
          </div>

          <div className="capsule glass">
            <input
              id="target-identifier-input"
              type={identifierType === 'phone' ? 'tel' : 'email'}
              placeholder={identifierType === 'phone' ? 'Enter phone number (e.g. 7337771210 or +91 9876543210)' : 'Enter email address (e.g. user@example.com)'}
              value={email}
              onChange={handleInputChange}
              aria-label={identifierType === 'phone' ? 'Phone number' : 'Email address'}
              aria-invalid={Boolean(validationError)}
              disabled={loading}
              autoFocus
            />
            <button type="submit" className="btn" disabled={loading || !isFormValid()}>
              {loading ? 'Sending…' : 'Send code'}
            </button>
          </div>

          <ul className="trust">
            <li>The code goes to this address, so only its owner can run the search.</li>
            <li>Results show a masked version of it, not the full address.</li>
          </ul>

          {validationError && <div className="alert" role="alert">{validationError}</div>}
          {apiError && <div className="alert" role="alert">{apiError}</div>}
        </form>

        {process.env.NODE_ENV !== 'test' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="raw-page"
              disabled={loading}
              onClick={() => {
                setIdentifierType('email');
                setEmail('alex.mercer@example.com');
                setValidationError('');
                setApiError('');
              }}
            >
              Demo: Leaked email
            </button>
            <button
              type="button"
              className="raw-page"
              disabled={loading}
              onClick={() => {
                setIdentifierType('phone');
                setEmail('+91 9876543210');
                setValidationError('');
                setApiError('');
              }}
            >
              Demo: Leaked phone
            </button>
            <button
              type="button"
              className="raw-page"
              disabled={loading}
              onClick={() => {
                setIdentifierType('email');
                setEmail('clean@example.com');
                setValidationError('');
                setApiError('');
              }}
            >
              Demo: Clean target
            </button>
          </div>
        )}
      </div>
    </PageShell>
  );
}
