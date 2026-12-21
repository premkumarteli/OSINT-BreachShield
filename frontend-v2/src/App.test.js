import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AppRouter, { VerifyOtpRedirect } from './AppRouter';
import SearchPage from './pages/SearchPage';
import VerifyOtpPage from './pages/VerifyOtpPage';
import ScanningPage from './pages/ScanningPage';
import ResultsPage from './pages/ResultsPage';
import Navbar from './components/Navbar';
import { maskIdentifier } from './lib/maskIdentifier';
import { sanitizeBreachText } from './lib/sanitizeBreachText';
import { sanitizeRecordContent } from './lib/sanitizeRecordContent';
import api from './lib/api';

jest.mock('./lib/api');

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  jest.clearAllMocks();
});

describe('AppRouter Integration & Root Search Route', () => {
  test('"/" plays the intro once, then shows the landing page with a link to /search', () => {
    jest.useFakeTimers();
    render(<AppRouter />);
    // Intro overlay is up and can be skipped
    expect(screen.getByTestId('intro')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /skip intro/i }));
    act(() => { jest.advanceTimersByTime(600); });
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/is your email or phone number in a data breach/i);
    expect(screen.getByRole('link', { name: /check my exposure/i })).toHaveAttribute('href', '/search');
    // Search form lives on /search, not on the landing page
    expect(screen.queryByPlaceholderText(/enter email/i)).not.toBeInTheDocument();
    jest.useRealTimers();
  });

  test('intro is skipped when it has already played this session', () => {
    sessionStorage.setItem('bs_intro_seen', '1');
    render(<AppRouter />);
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /check my exposure/i })).toBeInTheDocument();
  });

  test('Navbar brand is a Link pointing to "/"', () => {
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    );
    const brandLink = screen.getByRole('link', { name: /BreachShield Home/i });
    expect(brandLink).toBeInTheDocument();
    expect(brandLink).toHaveAttribute('href', '/');
  });

  test('renders SearchPage when directly visiting /search', () => {
    render(
      <MemoryRouter initialEntries={['/search']}>
        <Routes>
          <Route path="/search" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { level: 1, name: /check an email or phone number/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/enter email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send code|sending/i })).toBeInTheDocument();
    expect(screen.getByText(/we email a one-time code to confirm it is yours/i)).toBeInTheDocument();
  });
});

describe('SearchPage (/search route)', () => {
  test('validates email format in real-time and enables button when valid', () => {
    render(
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/enter email/i);
    const btn = screen.getByRole('button', { name: /send code|sending/i });

    // Initially disabled
    expect(btn).toBeDisabled();

    // Invalid email shows validation error
    fireEvent.change(input, { target: { value: 'invalid-email' } });
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(btn).toBeDisabled();

    // Valid email clears error and enables button
    fireEvent.change(input, { target: { value: 'target@example.com' } });
    expect(screen.queryByText(/please enter a valid email address/i)).not.toBeInTheDocument();
    expect(btn).toBeEnabled();
  });

  test('calls send-otp API on submit and stores email in sessionStorage', async () => {
    api.post.mockResolvedValueOnce({ data: { success: true, message: 'OTP sent' } });

    render(
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/enter email/i);
    const btn = screen.getByRole('button', { name: /send code|sending/i });

    fireEvent.change(input, { target: { value: 'test@victim.com' } });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/api/auth/send-otp', { email: 'test@victim.com' });
      expect(sessionStorage.getItem('osint_target_email')).toBe('test@victim.com');
    });
  });

  test('displays error alert if send-otp API fails', async () => {
    api.post.mockRejectedValueOnce({
      response: { data: { error: 'Please wait 30 seconds before requesting a new OTP.' } }
    });

    render(
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/enter email/i);
    const btn = screen.getByRole('button', { name: /send code|sending/i });

    fireEvent.change(input, { target: { value: 'test@victim.com' } });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByText(/please wait 30 seconds before requesting a new otp/i)).toBeInTheDocument();
    });
  });
});

describe('VerifyOtpPage (/verify and /verify-otp routes)', () => {
  test('Phase 4: guard redirects to /search when osint_target_email is missing', () => {
    sessionStorage.clear();
    render(
      <MemoryRouter initialEntries={['/verify']}>
        <Routes>
          <Route path="/search" element={<div>Search Page</div>} />
          <Route path="/verify" element={<VerifyOtpPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Search Page')).toBeInTheDocument();
  });

  test('Phase 4: /verify-otp redirects to /verify preserving location.state', () => {
    sessionStorage.setItem('osint_target_email', 'alice@domain.com');
    render(
      <MemoryRouter initialEntries={[{ pathname: '/verify-otp', state: { email: 'alice@domain.com' } }]}>
        <Routes>
          <Route path="/verify-otp" element={<VerifyOtpRedirect />} />
          <Route path="/verify" element={<VerifyOtpPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Enter your code/i)).toBeInTheDocument();
  });

  test('Phase 4: masked output for email and phone and full identifier absent from document text', () => {
    // 1. Email masking
    sessionStorage.setItem('osint_target_email', 'alice.smith@example.org');
    sessionStorage.setItem('osint_target_type', 'email');

    const { rerender, container } = render(
      <MemoryRouter initialEntries={['/verify']}>
        <VerifyOtpPage />
      </MemoryRouter>
    );

    expect(screen.getByText('a...@example.org')).toBeInTheDocument();
    expect(container.textContent).not.toContain('alice.smith@example.org');

    // 2. Phone masking
    sessionStorage.setItem('osint_target_email', '+14155552671');
    sessionStorage.setItem('osint_target_type', 'phone');

    rerender(
      <MemoryRouter initialEntries={['/verify']}>
        <VerifyOtpPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/2671/)).toBeInTheDocument();
    expect(container.textContent).not.toContain('+14155552671');
    expect(container.textContent).not.toContain('4155552671');
  });

  test('Phase 4: resend is disabled during 30s cooldown', () => {
    sessionStorage.setItem('osint_target_email', 'user@domain.com');

    render(
      <MemoryRouter initialEntries={['/verify']}>
        <VerifyOtpPage />
      </MemoryRouter>
    );

    const resendBtn = screen.getByRole('button', { name: /resend|sending/i });
    expect(resendBtn).toBeDisabled();
    expect(resendBtn.textContent).toMatch(/Resend in \d+s/);
  });

  test('Phase 4: pasting "123456" fills all boxes and non-digits are ignored', () => {
    sessionStorage.setItem('osint_target_email', 'user@domain.com');

    render(
      <MemoryRouter initialEntries={['/verify']}>
        <VerifyOtpPage />
      </MemoryRouter>
    );

    const otpInput = screen.getByLabelText(/verification code/i);
    const verifyBtn = screen.getByRole('button', { name: /^verify/i });

    // Non-digits ignored
    fireEvent.change(otpInput, { target: { value: 'abc-!@#' } });
    expect(otpInput.value).toBe('');
    expect(verifyBtn).toBeDisabled();

    // Paste "123456"
    fireEvent.change(otpInput, { target: { value: '123456' } });
    expect(otpInput.value).toBe('123456');
    expect(verifyBtn).toBeEnabled();
  });

  test('Phase 4: wrong code shows inline error with attemptsRemaining and clears boxes', async () => {
    sessionStorage.setItem('osint_target_email', 'user@domain.com');
    api.post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { error: 'Invalid verification code', attemptsRemaining: 3 }
      }
    });

    render(
      <MemoryRouter initialEntries={['/verify']}>
        <VerifyOtpPage />
      </MemoryRouter>
    );

    const otpInput = screen.getByLabelText(/verification code/i);
    const verifyBtn = screen.getByRole('button', { name: /^verify/i });

    fireEvent.change(otpInput, { target: { value: '111111' } });
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/Invalid verification code \(3 attempts remaining\)/i)).toBeInTheDocument();
      // Boxes cleared
      expect(otpInput.value).toBe('');
    });
  });

  test('Phase 4: expired state enables resend button', () => {
    sessionStorage.setItem('osint_target_email', 'user@domain.com');
    jest.useFakeTimers();

    render(
      <MemoryRouter initialEntries={['/verify']}>
        <VerifyOtpPage />
      </MemoryRouter>
    );

    const resendBtn = screen.getByRole('button', { name: /resend|sending/i });
    expect(resendBtn).toBeDisabled();

    // Fast-forward past 300s expiry inside act
    act(() => {
      jest.advanceTimersByTime(301000);
    });

    expect(screen.getByText(/Code expired/i)).toBeInTheDocument();
    expect(resendBtn).toBeEnabled();

    jest.useRealTimers();
  });

  test('Phase 4: successful verify navigates to /scanning and stores token & verified email', async () => {
    sessionStorage.setItem('osint_target_email', 'target@domain.com');
    api.post.mockResolvedValueOnce({
      data: { success: true, token: 'mock-jwt-token', email: 'target@domain.com' }
    });

    render(
      <MemoryRouter initialEntries={['/verify']}>
        <Routes>
          <Route path="/verify" element={<VerifyOtpPage />} />
          <Route path="/scanning" element={<div>Scanning Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    const otpInput = screen.getByLabelText(/verification code/i);
    const verifyBtn = screen.getByRole('button', { name: /^verify/i });

    fireEvent.change(otpInput, { target: { value: '123456' } });
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/api/auth/verify-otp', {
        email: 'target@domain.com',
        otp: '123456'
      });
      expect(sessionStorage.getItem('osint_verified_email')).toBe('target@domain.com');
      expect(sessionStorage.getItem('osint_token')).toBe('mock-jwt-token');
      expect(screen.getByText('Scanning Screen')).toBeInTheDocument();
    });
  });

  test('Phase 4: change email/number clears pending keys and navigates to /search', () => {
    sessionStorage.setItem('osint_target_email', 'target@domain.com');
    sessionStorage.setItem('osint_target_type', 'email');
    sessionStorage.setItem('osint_token', 'token-123');
    sessionStorage.setItem('osint_verified_email', 'target@domain.com');

    render(
      <MemoryRouter initialEntries={['/verify']}>
        <Routes>
          <Route path="/verify" element={<VerifyOtpPage />} />
          <Route path="/search" element={<div>Search Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    const changeBtn = screen.getByRole('button', { name: /Change email or phone number/i });
    fireEvent.click(changeBtn);

    expect(sessionStorage.getItem('osint_target_email')).toBeNull();
    expect(sessionStorage.getItem('osint_target_type')).toBeNull();
    expect(sessionStorage.getItem('osint_token')).toBeNull();
    expect(sessionStorage.getItem('osint_verified_email')).toBeNull();
    expect(screen.getByText('Search Screen')).toBeInTheDocument();
  });
});

describe('ResultsPage (/results route)', () => {
  test('redirects to /search when unverified', () => {
    render(
      <MemoryRouter initialEntries={['/results']}>
        <Routes>
          <Route path="/search" element={<div>Root Search Page</div>} />
          <Route path="/results" element={<ResultsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Root Search Page')).toBeInTheDocument();
  });

  test('renders Exposure Score and Breach Timeline from location state', async () => {
    sessionStorage.setItem('osint_target_email', 'victim@domain.com');
    sessionStorage.setItem('osint_verified_email', 'victim@domain.com');
    sessionStorage.setItem('osint_token', 'valid-token-123');

    const mockSearchResponse = {
      success: true,
      data: {
        packets: [
          { mobile: '+1234567890', name: 'John Doe', address: '123 Cyber St', info: '[ BREACH RECORD 1 ]\nName: John Doe' }
        ],
        pagination: { current: 1, total: 1 },
        analytics: {
          exposure: {
            score: 75,
            riskLevel: 'HIGH',
            riskColor: '#ff3b3b',
            entities: { recordCount: 3, phoneCount: 1, hasDocument: true, correlatedRecordPairs: 1, totalRecordPairs: 1, sharedFieldTypes: ['email'] },
            factors: {
              correlation_score: 1,
              phishing_probability: 0,
              severity: 0.95,
              recency: 0.95,
              source_reliability: 0.9
            },
            breakdown: [
              { factor: 'Multiple database breach occurrences', points: 40 },
              { factor: 'Phone number linked to dark web dump', points: 35 }
            ]
          },
          timeline: [
            { year: '2023', source: 'Collection #1', category: 'Credential Dump', severity: 'critical', description: 'Plaintext combo leaked' }
          ]
        }
      }
    };

    render(
      <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: mockSearchResponse.data } }]}>
        <Routes>
          <Route path="/results" element={<ResultsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      // Check Exposure Score
      expect(screen.getByText('75')).toBeInTheDocument();
      expect(screen.getByText(/EXPOSURE LEVEL: HIGH/i)).toBeInTheDocument();
      expect(screen.getByText(/Multiple database breach occurrences/i)).toBeInTheDocument();
      // Entity correlation surfaced in UI
      expect(screen.getByText(/Risk Factor Attribution/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Entity Correlation/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Records sharing fields/i)).toBeInTheDocument();
      expect(screen.getByText(/1 record pair\(s\) share identity fields/i)).toBeInTheDocument();
    });

    // Check View Mode Switcher
    const timelineBtn = screen.getByRole('button', { name: /timeline view/i });
    expect(timelineBtn).toBeInTheDocument();

    fireEvent.click(timelineBtn);
    expect(screen.getByText(/CHRONOLOGICAL EXPOSURE TIMELINE/i)).toBeInTheDocument();
    expect(screen.getByText(/Collection #1/i)).toBeInTheDocument();
  });

  test('renders SIMULATED badge and honest details for rule-based heuristic records', async () => {
    sessionStorage.setItem('osint_target_email', 'victim@domain.com');
    sessionStorage.setItem('osint_verified_email', 'victim@domain.com');
    sessionStorage.setItem('osint_token', 'valid-token-123');

    const mockSearchResponse = {
      success: true,
      data: {
        packets: [
          { info: '[SIMULATED PHISHING MATCH - NO LIVE FEED CONSULTED]' }
        ],
        records: [
          {
            id: 1,
            source: 'Public_Phishing_Feed',
            title: 'Public_Phishing_Feed Threat Intelligence Spill',
            year: '2026',
            category: 'Multi-Source Intelligence',
            sourceType: 'LOCAL',
            isSimulated: true,
            dataClasses: ['PHISHING_URL', 'MALICIOUS_DOMAIN'],
            details: 'Simulated / rule-based heuristic match for demonstration (no live feed consulted).'
          }
        ],
        analytics: { exposure: { score: 30, riskLevel: 'MEDIUM', entities: {}, breakdown: [] }, timeline: [] }
      }
    };

    render(
      <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: mockSearchResponse.data } }]}>
        <Routes>
          <Route path="/results" element={<ResultsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      // Badge visible in the overview preview list
      expect(screen.getAllByText('SIMULATED').length).toBeGreaterThan(0);
    });

    // Cards view shows honest details wording on simulated records
    const cardsBtn = screen.getByRole('button', { name: /cards view/i });
    fireEvent.click(cardsBtn);
    await waitFor(() => {
      expect(screen.getByText(/no live feed consulted/i)).toBeInTheDocument();
    });
  });
});

describe('Phase 5+6: /scanning, results states, and guards', () => {
  test('guard redirects: no target -> /search', () => {
    sessionStorage.clear();
    render(
      <MemoryRouter initialEntries={['/scanning']}>
        <Routes>
          <Route path="/search" element={<div data-testid="search-screen">Search Screen</div>} />
          <Route path="/scanning" element={<ScanningPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByTestId('search-screen')).toBeInTheDocument();
  });

  test('guard redirects: target but unverified -> /verify', () => {
    sessionStorage.setItem('osint_target_email', 'user@domain.com');
    // no token or verified email
    render(
      <MemoryRouter initialEntries={['/scanning']}>
        <Routes>
          <Route path="/verify" element={<div data-testid="verify-screen">Verify Screen</div>} />
          <Route path="/scanning" element={<ScanningPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByTestId('verify-screen')).toBeInTheDocument();
  });

  test('guard redirects: verified for a DIFFERENT identifier -> /verify', () => {
    sessionStorage.setItem('osint_target_email', 'target@domain.com');
    sessionStorage.setItem('osint_verified_email', 'other@domain.com');
    sessionStorage.setItem('osint_token', 'valid-jwt');
    render(
      <MemoryRouter initialEntries={['/scanning']}>
        <Routes>
          <Route path="/verify" element={<div data-testid="verify-screen">Verify Screen</div>} />
          <Route path="/scanning" element={<ScanningPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByTestId('verify-screen')).toBeInTheDocument();
  });

  test('verification success lands on /scanning', async () => {
    sessionStorage.setItem('osint_target_email', 'auth@domain.com');
    api.post.mockResolvedValueOnce({
      data: {
        success: true,
        token: 'auth-jwt-token',
        email: 'auth@domain.com',
        message: 'Verified successfully'
      }
    });

    render(
      <MemoryRouter initialEntries={['/verify-otp']}>
        <Routes>
          <Route path="/verify-otp" element={<VerifyOtpPage />} />
          <Route path="/scanning" element={<div data-testid="scanning-screen">Scanning Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    const otpInput = screen.getByLabelText(/verification code/i);
    const verifyBtn = screen.getByRole('button', { name: /^verify/i });
    fireEvent.change(otpInput, { target: { value: '123456' } });
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(screen.getByTestId('scanning-screen')).toBeInTheDocument();
      expect(sessionStorage.getItem('osint_token')).toBe('auth-jwt-token');
      expect(sessionStorage.getItem('osint_verified_email')).toBe('auth@domain.com');
    });
  });

  test('/scanning makes exactly ONE API call under StrictMode', async () => {
    sessionStorage.setItem('osint_target_email', 'user@strict.com');
    sessionStorage.setItem('osint_verified_email', 'user@strict.com');
    sessionStorage.setItem('osint_token', 'jwt-token-strict');

    api.post.mockResolvedValue({
      data: {
        success: true,
        data: { packets: [], records: [] }
      }
    });

    render(
      <React.StrictMode>
        <MemoryRouter initialEntries={['/scanning']}>
          <Routes>
            <Route path="/scanning" element={<ScanningPage />} />
            <Route path="/results" element={<div>Results Target</div>} />
          </Routes>
        </MemoryRouter>
      </React.StrictMode>
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledTimes(1);
    });
  });

  test('minimum duration (1000ms) respected (tested with fake timers)', async () => {
    jest.useFakeTimers();
    sessionStorage.setItem('osint_target_email', 'fast@timer.com');
    sessionStorage.setItem('osint_verified_email', 'fast@timer.com');
    sessionStorage.setItem('osint_token', 'jwt-timer-token');

    let resolveApi;
    const apiPromise = new Promise((resolve) => {
      resolveApi = resolve;
    });
    api.post.mockReturnValueOnce(apiPromise);

    render(
      <MemoryRouter initialEntries={['/scanning']}>
        <Routes>
          <Route path="/scanning" element={<ScanningPage />} />
          <Route path="/results" element={<div data-testid="results-done">Done</div>} />
        </Routes>
      </MemoryRouter>
    );

    // Resolve API call immediately at t=0
    resolveApi({ data: { success: true, data: { records: [] } } });
    await act(async () => {
      await Promise.resolve();
    });

    // At 500ms, MIN_SCAN_TIME_MS (1000ms) has not elapsed yet
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.queryByTestId('results-done')).not.toBeInTheDocument();

    // Advance beyond 1000ms
    act(() => {
      jest.advanceTimersByTime(600);
    });
    await waitFor(() => {
      expect(screen.getByTestId('results-done')).toBeInTheDocument();
    });
    jest.useRealTimers();
  });

  test('403 API response redirects to /verify', async () => {
    sessionStorage.setItem('osint_target_email', 'forbidden@domain.com');
    sessionStorage.setItem('osint_verified_email', 'forbidden@domain.com');
    sessionStorage.setItem('osint_token', 'expired-token');

    api.post.mockRejectedValueOnce({
      response: {
        status: 403,
        data: { error: 'You can only search the email/phone you verified.' }
      }
    });

    render(
      <MemoryRouter initialEntries={['/scanning']}>
        <Routes>
          <Route path="/scanning" element={<ScanningPage />} />
          <Route path="/verify" element={<div data-testid="verify-redirect">Verify Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('verify-redirect')).toBeInTheDocument();
      expect(sessionStorage.getItem('osint_token')).toBeNull();
      expect(sessionStorage.getItem('osint_verified_email')).toBeNull();
    });
  });

  test('error state offers retry and back to search', async () => {
    sessionStorage.setItem('osint_target_email', 'retry@domain.com');
    sessionStorage.setItem('osint_verified_email', 'retry@domain.com');
    sessionStorage.setItem('osint_token', 'valid-token');

    api.post.mockRejectedValueOnce(new Error('Network connection dropped'));

    render(
      <MemoryRouter initialEntries={['/scanning']}>
        <Routes>
          <Route path="/scanning" element={<ScanningPage />} />
          <Route path="/search" element={<div data-testid="search-screen">Search Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Network connection dropped/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    });

    // Retry resets guard and fires request again
    api.post.mockResolvedValueOnce({
      data: { success: true, data: { records: [] } }
    });

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledTimes(2);
    });
  });

  test('results refresh without state redirects to /scanning', () => {
    sessionStorage.setItem('osint_target_email', 'user@domain.com');
    sessionStorage.setItem('osint_verified_email', 'user@domain.com');
    sessionStorage.setItem('osint_token', 'valid-token');

    render(
      <MemoryRouter initialEntries={['/results']}>
        <Routes>
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/scanning" element={<div data-testid="scanning-screen">Scanning Refetch Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('scanning-screen')).toBeInTheDocument();
  });

  test('no-breaches state rendered when records and packets are empty', () => {
    sessionStorage.setItem('osint_target_email', 'clean@domain.com');
    sessionStorage.setItem('osint_verified_email', 'clean@domain.com');
    sessionStorage.setItem('osint_token', 'valid-token');

    render(
      <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: { records: [], packets: [], analytics: { exposure: { score: 0 } } } } }]}>
        <Routes>
          <Route path="/results" element={<ResultsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('No match in the sources we check')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /search again/i })).toBeInTheDocument();
  });

  test('full identifier is absent from results DOM (only masked appears)', () => {
    sessionStorage.setItem('osint_target_email', 'secret.person@defense.gov');
    sessionStorage.setItem('osint_verified_email', 'secret.person@defense.gov');
    sessionStorage.setItem('osint_token', 'valid-token');

    const { container } = render(
      <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: { records: [{ id: '1', title: 'Test Breach', year: '2024', dataClasses: ['EMAIL'] }], packets: [], analytics: { exposure: { score: 20 } } } } }]}>
        <Routes>
          <Route path="/results" element={<ResultsPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Full unmasked identifier must NOT be present anywhere in DOM
    expect(container.textContent).not.toContain('secret.person@defense.gov');
    // Masked identifier must be present
    expect(container.textContent).toContain(maskIdentifier('secret.person@defense.gov'));
  });

  test('"Search again" button clears all osint_* keys and goes to /search', () => {
    sessionStorage.setItem('osint_target_email', 'test@domain.com');
    sessionStorage.setItem('osint_target_type', 'EMAIL');
    sessionStorage.setItem('osint_verified_email', 'test@domain.com');
    sessionStorage.setItem('osint_token', 'valid-token');

    render(
      <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: { records: [], packets: [], analytics: { exposure: { score: 0 } } } } }]}>
        <Routes>
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/search" element={<div data-testid="search-screen">Search Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    const searchAgainBtn = screen.getByRole('button', { name: /search again/i });
    fireEvent.click(searchAgainBtn);

    expect(sessionStorage.getItem('osint_target_email')).toBeNull();
    expect(sessionStorage.getItem('osint_target_type')).toBeNull();
    expect(sessionStorage.getItem('osint_verified_email')).toBeNull();
    expect(sessionStorage.getItem('osint_token')).toBeNull();
    expect(screen.getByTestId('search-screen')).toBeInTheDocument();
  });

  describe('Phase 7: Results cleanup & nav tests', () => {
    const rawTarget = '+91 98765 43210';
    const testResult = {
      records: [
        {
          id: 'rec-1',
          title: 'Leak with phone +91 98765 43210 and Aadhaar **mber',
          category: 'Telecom Leak',
          year: '2024',
          dataClasses: ['PHONE', 'IDENTITY'],
          details: 'Compromised record for 9876543210 and taxpayer **********pear'
        }
      ],
      packets: [
        {
          info: [
            'Subjects made: 15',
            'Search time: 1.1s',
            'This is free version of the bot.',
            'Buying a subscription gives you access.',
            'Mirror (in case of removal): @bot_mirror',
            'Contact @admin_osint',
            'Target Phone: +91 98765 43210',
            'Raw digits: 9876543210',
            'Spaced: 98765 43210',
            'Aadhaar **mber: 1234 5678 9012',
            'taxpayer **********pear'
          ].join('\n')
        }
      ],
      analytics: {
        exposure: { score: 45, riskLevel: 'MEDIUM', breakdown: [] },
        timeline: [
          {
            year: '2024',
            source: 'Telecom Spill',
            category: 'Data Breach',
            description: 'Incident referencing +91 98765 43210'
          }
        ]
      }
    };

    beforeEach(() => {
      sessionStorage.setItem('osint_target_email', rawTarget);
      sessionStorage.setItem('osint_verified_email', rawTarget);
      sessionStorage.setItem('osint_target_type', 'phone');
      sessionStorage.setItem('osint_token', 'valid-token-123');
    });

    test('full identifier is absent across every results tab (timeline, data, overview, cards)', () => {
      const { container } = render(
        <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: testResult } }]}>
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      );

      const checkNoFullIdentifier = () => {
        expect(container.textContent).not.toContain('+91 98765 43210');
        expect(container.textContent).not.toContain('9876543210');
        expect(container.textContent).not.toContain('98765 43210');
      };

      // 1. Initial Timeline tab
      checkNoFullIdentifier();

      // 2. Data / Terminal tab
      const dataBtn = screen.getByRole('button', { name: /raw data view/i });
      fireEvent.click(dataBtn);
      checkNoFullIdentifier();

      // 3. Overview tab (via compatibility button)
      const overviewBtn = screen.getByRole('button', { name: /breaches view/i });
      fireEvent.click(overviewBtn);
      checkNoFullIdentifier();

      // 4. Cards tab (via compatibility button)
      const cardsBtn = screen.getByRole('button', { name: /cards view/i });
      fireEvent.click(cardsBtn);
      checkNoFullIdentifier();
    });

    test('Copy payload in Data tab sanitizes full identifier and removes bot handles & promo lines', () => {
      let copiedText = '';
      Object.assign(navigator, {
        clipboard: {
          writeText: jest.fn((text) => {
            copiedText = text;
            return Promise.resolve();
          })
        }
      });

      render(
        <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: testResult } }]}>
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      );

      const dataBtn = screen.getByRole('button', { name: /raw data view/i });
      fireEvent.click(dataBtn);

      const copyBtn = screen.getByRole('button', { name: /copy/i });
      fireEvent.click(copyBtn);

      expect(navigator.clipboard.writeText).toHaveBeenCalled();
      expect(copiedText).not.toContain('+91 98765 43210');
      expect(copiedText).not.toContain('9876543210');
      expect(copiedText).not.toContain('free version of the bot');
      expect(copiedText).not.toContain('Buying a subscription');
      expect(copiedText).not.toContain('Mirror (in case of removal');
      expect(copiedText).not.toContain('@bot_mirror');
      expect(copiedText).not.toContain('@admin_osint');
      expect(copiedText).not.toContain('Subjects made');
      expect(copiedText).not.toContain('Search time');
      expect(copiedText).toContain('••••••••3210');
    });

    test('no "@" handle or bot promo text and no "System Online" pill in the Results DOM', () => {
      const { container } = render(
        <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: testResult } }]}>
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      );

      expect(container.textContent).not.toContain('System Online');
      expect(container.textContent).not.toContain('Privacy First • AI Risk Analysis • Audit Integrity');
      expect(container.textContent).not.toContain('free version of the bot');
      expect(container.textContent).not.toContain('Buying a subscription');
      expect(container.textContent).not.toContain('Mirror (in case of removal');
      expect(container.textContent).not.toContain('Subjects made');
      expect(container.textContent).not.toContain('Search time');
      expect(container.textContent).not.toContain('@bot_mirror');
      expect(container.textContent).not.toContain('@admin_osint');
    });

    test('Navbar uses shared Chrome and marks Search link inactive on /results', () => {
      render(
        <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: testResult } }]}>
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.queryByRole('link', { name: /About/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Team/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Contact/i })).not.toBeInTheDocument();

      const searchLink = screen.getByRole('link', { name: /^Search$/i });
      expect(searchLink).toHaveAttribute('href', '/search');
      expect(searchLink).not.toHaveClass('active');
    });
  });

  describe('Phase 8: Results honesty pass (labels, string-repair deletion, phone number redaction, no 10+ digits)', () => {
    test('removed string-repair rules: sanitizeBreachText does not repair Aadhaar **mber or taxpayer ***pear', () => {
      // 1. Does NOT rewrite Aadhaar **mber to Aadhaar number
      expect(sanitizeBreachText('Aadhaar **mber: secret')).toBe('Aadhaar **mber: secret');
      // 2. Does NOT rewrite taxpayer **********pear to taxpayer numbers appear
      expect(sanitizeBreachText('taxpayer **********pear')).toBe('taxpayer **********pear');
      // 3. Still strips bot promo lines and @handles
      const promoText = 'This is free version of the bot.\n@admin_bot\nReal breach incident';
      expect(sanitizeBreachText(promoText).trim()).toBe('Real breach incident');
      // 4. Still masks target identifier
      const targetText = 'Incident exposing +91 98765 43210 and 9876543210';
      const sanitized = sanitizeBreachText(targetText, '+91 98765 43210');
      expect(sanitized).not.toContain('+91 98765 43210');
      expect(sanitized).not.toContain('9876543210');
      expect(sanitized).toContain('••••••••3210');
    });

    test('new honest labels: Phone numbers found in matched records, Records sharing fields, Phishing-link heuristic, Exposure level/for, Indicative score', () => {
      sessionStorage.setItem('osint_target_email', 'target@test.com');
      sessionStorage.setItem('osint_verified_email', 'target@test.com');
      sessionStorage.setItem('osint_token', 'valid-token-123');

      const honestyResult = {
        records: [
          {
            id: 'r1',
            title: 'Telecom Records Spill',
            category: 'Telecom',
            year: '2024',
            dataClasses: ['PHONE', 'IDENTITY'],
            details: 'Breach dataset with customer identifiers.'
          }
        ],
        packets: [
          { info: 'OSINT leak intelligence report' }
        ],
        analytics: {
          exposure: {
            score: 72,
            riskLevel: 'HIGH',
            factors: {
              correlation_score: 1,
              phishing_probability: 0.12,
              severity: 0.8,
              recency: 0.9,
              source_reliability: 0.85
            },
            entities: {
              phoneCount: 5,
              correlatedRecordPairs: 2,
              sharedFieldTypes: ['phone', 'email'],
              recordCount: 3,
              hasDocument: true
            },
            breakdown: [
              { factor: 'Phone Numbers Linked', points: 15 },
              { factor: 'Cross-Record Correlation', points: 9 },
              { factor: 'AI Phishing Probability', points: 30 }
            ]
          },
          timeline: []
        }
      };

      const { container } = render(
        <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: honestyResult } }]}>
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      );

      // Label 1: "Phone numbers found in matched records" (count only, not numbers)
      expect(screen.getAllByText(/Phone numbers found in matched records/i).length).toBeGreaterThan(0);
      expect(container.textContent).not.toContain('Phone(s) Linked');

      // Label 2: "Records sharing fields"
      expect(screen.getAllByText(/Records sharing fields/i).length).toBeGreaterThan(0);
      expect(container.textContent).not.toContain('Correlated Record Pair(s)');

      // Label 3: "Phishing-link heuristic (URL check)"
      expect(screen.getAllByText(/Phishing-link heuristic \(URL check\)/i).length).toBeGreaterThan(0);

      // Label 4: "Exposure level" & "Exposure for"
      expect(screen.getByText(/EXPOSURE LEVEL: HIGH/i)).toBeInTheDocument();
      expect(screen.getByText(/Exposure for/i)).toBeInTheDocument();
      expect(container.textContent).not.toContain('THREAT LEVEL:');
      expect(container.textContent).not.toContain('Threat Assessment for');

      // Overall number as "Indicative score" + one-line note
      expect(screen.getAllByText(/Indicative score/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Heuristic estimate from matched records; not a verified assessment\./i)).toBeInTheDocument();

      // Per-factor +N values are removed or relative bars only (no "+15", "+9", "+30" in factor text)
      const factorGrid = container.querySelector('.factors-grid');
      expect(factorGrid.textContent).not.toContain('+15');
      expect(factorGrid.textContent).not.toContain('+9');
      expect(factorGrid.textContent).not.toContain('+30');

      // Neutral style (no red alarm in score ring)
      const scoreRing = container.querySelector('.risk-score-ring');
      expect(scoreRing.textContent).not.toContain('🚨');
      expect(scoreRing.textContent).toContain('🛡️');
    });

    test('phone numbers in matched records show only count, never numbers themselves, and no raw 10+ digit sequences across ANY tab', () => {
      sessionStorage.setItem('osint_target_email', '+91 98765 43210');
      sessionStorage.setItem('osint_verified_email', '+91 98765 43210');
      sessionStorage.setItem('osint_target_type', 'phone');
      sessionStorage.setItem('osint_token', 'valid-token-123');

      const testResultWithPhones = {
        records: [
          {
            id: 'r1',
            title: 'Leak with phone 917337771210 and Aadhaar 602882687143',
            category: 'Telecom Spill',
            year: '2024',
            dataClasses: ['PHONE', 'IDENTITY'],
            details: 'Telephone: 917337771210, 9876500001\nDocument number: 602882687143\nAadhaar: 1234 5678 9012'
          }
        ],
        packets: [
          {
            info: [
              'Target Phone: +91 98765 43210',
              'Telephone: 917337771210, 9876500001',
              'Document number: 602882687143',
              'Aadhaar number: 1234 5678 9012',
              'Random serial: 99887766554'
            ].join('\n')
          }
        ],
        analytics: {
          exposure: {
            score: 55,
            riskLevel: 'MEDIUM',
            entities: { phoneCount: 3, recordCount: 1, hasDocument: true },
            breakdown: []
          },
          timeline: [
            {
              year: '2024',
              source: 'Telecom Spill',
              category: 'Data Breach',
              description: 'Customer Telephone: 917337771210 and phone 9876500001 leaked'
            }
          ]
        }
      };

      const { container } = render(
        <MemoryRouter initialEntries={[{ pathname: '/results', state: { result: testResultWithPhones } }]}>
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      );

      const verifyNoRawDigitsOrPhoneNumbers = () => {
        // Numbers themselves must NEVER appear
        expect(container.textContent).not.toContain('917337771210');
        expect(container.textContent).not.toContain('9876500001');
        expect(container.textContent).not.toContain('602882687143');
        expect(container.textContent).not.toContain('1234 5678 9012');
        expect(container.textContent).not.toContain('99887766554');
        expect(container.textContent).not.toContain('+91 98765 43210');

        // No raw digit sequences of 10+ digits anywhere in DOM
        expect(container.textContent).not.toMatch(/\b\d{10,}\b/);
      };

      // 1. Timeline tab
      verifyNoRawDigitsOrPhoneNumbers();
      expect(container.textContent).toContain('phone number');

      // 2. Data / Terminal tab
      const dataBtn = screen.getByRole('button', { name: /raw data view/i });
      fireEvent.click(dataBtn);
      verifyNoRawDigitsOrPhoneNumbers();

      // 3. Overview tab
      const overviewBtn = screen.getByRole('button', { name: /breaches view/i });
      fireEvent.click(overviewBtn);
      verifyNoRawDigitsOrPhoneNumbers();

      // 4. Cards tab
      const cardsBtn = screen.getByRole('button', { name: /cards view/i });
      fireEvent.click(cardsBtn);
      verifyNoRawDigitsOrPhoneNumbers();
    });
  });
});
