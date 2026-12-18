import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useScroll, useSpring, useReducedMotion } from 'framer-motion';
import Navbar from '../components/Navbar';
import IntroLogoAnimation from '../components/IntroLogoAnimation';
import './search_concept.css';
import './landing.css';

const bgVideo1 = '/bg1.mp4';

export const DEFAULT_TEAM = [
  {
    name: "Arvind D H",
    role: "Project Member",
    focus: "OSINT Pipeline & Threat Ingestion",
    bio: "Dept. of Information Science and Engineering (USN: 1AY24IS400)",
    links: {
      github: "",
      linkedin: ""
    }
  },
  {
    name: "Girishkumar N M",
    role: "Project Member",
    focus: "Cryptographic Audit & Merkle Ledger",
    bio: "Dept. of Information Science and Engineering (USN: 1AY24IS404)",
    links: {
      github: "",
      linkedin: ""
    }
  },
  {
    name: "Manoj",
    role: "Project Member",
    focus: "ML Risk Scoring & Heuristic Analytics",
    bio: "Dept. of Information Science and Engineering (USN: 1AY24IS406)",
    links: {
      github: "",
      linkedin: ""
    }
  },
  {
    name: "Premkumar Teli",
    role: "Project Member",
    focus: "Security Architecture & Full-Stack Systems",
    bio: "Dept. of Information Science and Engineering (USN: 1AY24IS407)",
    links: {
      github: "",
      linkedin: ""
    }
  }
];

export const DEFAULT_CONTACT = {
  heading: "Contact & Institutional Affiliation",
  note: "Academic cybersecurity research and breach intelligence engineering at Acharya Institute of Technology.",
  items: [
    { label: "Institution", value: "Acharya Institute of Technology, Bengaluru" },
    { label: "Department", value: "Department of Information Science and Engineering" },
    { label: "Project Title", value: "BreachShield: AI Powered OSINT Breach Detection & Dark Web Protection" },
    { label: "Project Guide", value: "Prof. Sushma T. M., Assistant Professor" },
    { label: "Batch / Cohort", value: "Batch 05 (Academic Year 2025–2026)" },
    { label: "Verification Access", value: "Self-Service OTP-Gated Exposure Portal (/search)" },
    { label: "Research Classification", value: "Defensive OSINT & K-Anonymity Identity Protection" }
  ],
  links: {
    email: "",
    github: "",
    twitter: ""
  }
};

// Deterministic client-side hex digest preview for the interactive k-anonymity sandbox
function computeDeterministicSha256Preview(inputStr) {
  const normalized = (inputStr || 'researcher@acharya.ac.in').trim().toLowerCase();
  const seeds = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    for (let j = 0; j < 8; j++) {
      seeds[j] = Math.imul(seeds[j] ^ ((code + i + j * 17) & 0xff), 0x01000193) >>> 0;
      seeds[j] = ((seeds[j] << 7) | (seeds[j] >>> 25)) >>> 0;
    }
  }
  const hex = seeds.map((n) => n.toString(16).padStart(8, '0')).join('').toUpperCase();
  return {
    normalized,
    fullHash: hex,
    prefix: hex.slice(0, 5),
    suffix: hex.slice(5, 32) + '...' + hex.slice(56, 64)
  };
}

const CAPABILITY_TICKER_ITEMS = [
  'SHA-256 K-ANONYMITY PARTITIONING',
  'ZERO CLEARTEXT INDEXING',
  '6-DIGIT OTP OWNERSHIP GATE',
  '5-FACTOR HEURISTIC RISK ENGINE',
  'XGBOOST 96.42% MACRO-F1 BENCHMARK',
  'SHA-256 MERKLE-TREE AUDIT LEDGER',
  'AUTOMATED PII MASKING & REDACTION'
];

const PIPELINE_STEPS = [
  {
    number: '01',
    tag: 'CLIENT-SIDE PARTITIONING',
    title: 'Hash & Partition Identifier',
    desc: 'Normalize an email or phone number in browser memory and extract only a 5-hex prefix before routing the inquiry.',
    protocol: 'SHA-256 • 20-Bit Prefix Extraction',
    detail: 'Your identifier is converted into a 256-bit digest client-side. Only the leading 5 hexadecimal characters (1 of 1,048,576 candidate buckets) leave the browser for partition matching.',
    payloadPreview: 'GET /api/v2/partition?prefix=6A09E&mode=k-anon'
  },
  {
    number: '02',
    tag: 'ZERO-TRUST OWNERSHIP GATE',
    title: 'Verify Identity via OTP',
    desc: 'Confirm legitimate ownership through a time-bound one-time password so third parties cannot enumerate your exposure.',
    protocol: '6-Digit OTP • 300s TTL • 5-Attempt Cap',
    detail: 'Public breach lookup tools are frequently abused for target reconnaissance. Enforcing a 5-minute time-limited OTP with a 30-second resend cooldown locks results to the verified owner.',
    payloadPreview: 'POST /api/auth/verify-otp { otp: "••••••", ttl: 300 }'
  },
  {
    number: '03',
    tag: 'CORRELATION & AUDIT PROOF',
    title: 'Inspect Risk Score & Remediate',
    desc: 'Correlate matched records across leak sources, review 5-factor risk attribution, and follow prioritized hardening actions.',
    protocol: '5-Factor Risk Engine + Merkle Audit Root',
    detail: 'Matched records are sanitized, scored via our weighted 5-factor heuristic formula alongside our offline XGBoost benchmark model, and anchored into a SHA-256 Merkle-tree audit log.',
    payloadPreview: 'AUDIT_LEAF: 0x9F86D081... -> MERKLE_ROOT_ANCHORED'
  }
];

const SAMPLE_SCENARIOS = [
  {
    id: 'corporate',
    tabLabel: 'Corporate Credential Spill',
    riskText: 'Medium Risk (Sample • 42 / 100)',
    riskScore: 42,
    riskColor: '#f59e0b',
    riskBadgeClass: 'risk-medium',
    targetPreview: 'r•••@enterprise-demo.org',
    bucketId: '0x7F4A2',
    merkleLeaf: '0x8b4e92c1f03d7a65...e91b',
    factors: [
      { label: 'Breach Severity Weight (35%)', pct: 48 },
      { label: 'Incident Recency Decay (25%)', pct: 55 },
      { label: 'Cross-Record Correlation (20%)', pct: 40 },
      { label: 'Source Reliability Index (10%)', pct: 85 },
      { label: 'Phishing-Link Heuristic (10%)', pct: 12 }
    ],
    breaches: [
      {
        title: 'ExampleCorp Cloud Platform (2023)',
        severity: 'MEDIUM',
        compromised: 'Exposed Fields: Email, Hashed Passwords, IP Address'
      },
      {
        title: 'FictionalApp Community Forum (2022)',
        severity: 'LOW',
        compromised: 'Exposed Fields: Username, Phone Number'
      },
      {
        title: 'DemoStore Digital Commerce (2021)',
        severity: 'LOW',
        compromised: 'Exposed Fields: Purchase History, Billing City'
      }
    ],
    actions: [
      'Rotate passwords across services where shared credentials were used.',
      'Enable multi-factor authentication (MFA) on sensitive personal accounts.',
      'Invalidate active web sessions on legacy developer and forum portals.'
    ]
  },
  {
    id: 'highrisk',
    tabLabel: 'Multi-Vector Exposure',
    riskText: 'High Risk (Sample • 78 / 100)',
    riskScore: 78,
    riskColor: '#f87171',
    riskBadgeClass: 'risk-high',
    targetPreview: 'a•••@fin-ops.sample.in',
    bucketId: '0x3C91D',
    merkleLeaf: '0x4d19a7e83b20c54f...72a0',
    factors: [
      { label: 'Breach Severity Weight (35%)', pct: 86 },
      { label: 'Incident Recency Decay (25%)', pct: 90 },
      { label: 'Cross-Record Correlation (20%)', pct: 75 },
      { label: 'Source Reliability Index (10%)', pct: 92 },
      { label: 'Phishing-Link Heuristic (10%)', pct: 64 }
    ],
    breaches: [
      {
        title: 'ApexFin Credential Combo Archive (2025)',
        severity: 'HIGH',
        compromised: 'Exposed Fields: Email, Password Hash, Session Token, Phone Indicator'
      },
      {
        title: 'CloudSync Identity Directory Spill (2024)',
        severity: 'HIGH',
        compromised: 'Exposed Fields: Email, Organization Role, API Key Prefix'
      },
      {
        title: 'ExampleCorp Cloud Platform (2023)',
        severity: 'MEDIUM',
        compromised: 'Exposed Fields: Email, Hashed Passwords, IP Address'
      }
    ],
    actions: [
      'Immediately revoke active API tokens and rotate primary account credentials.',
      'Enforce hardware security keys (FIDO2/WebAuthn) on primary email accounts.',
      'Audit linked recovery phone numbers for SIM-swap or phishing targeting.'
    ]
  },
  {
    id: 'clean',
    tabLabel: 'Zero-Match Baseline',
    riskText: 'Low Risk (Sample • 04 / 100)',
    riskScore: 4,
    riskColor: '#34d399',
    riskBadgeClass: 'risk-low',
    targetPreview: 'v•••@clean-domain.edu',
    bucketId: '0xE105B',
    merkleLeaf: '0x11c4f098a2e671d0...04f8',
    factors: [
      { label: 'Breach Severity Weight (35%)', pct: 0 },
      { label: 'Incident Recency Decay (25%)', pct: 0 },
      { label: 'Cross-Record Correlation (20%)', pct: 0 },
      { label: 'Source Reliability Index (10%)', pct: 100 },
      { label: 'Phishing-Link Heuristic (10%)', pct: 4 }
    ],
    breaches: [
      {
        title: 'No Matched Breach Records Found (Verified 2026)',
        severity: 'CLEAN',
        compromised: 'Exposed Fields: Zero matched credentials across indexed k-anonymity partitions'
      }
    ],
    actions: [
      'Maintain unique credentials per service using a dedicated password manager.',
      'Keep hardware or authenticator-based MFA active on primary identity accounts.'
    ]
  }
];

const ARCHITECTURE_FAQS = [
  {
    q: 'How does k-anonymity partitioning protect my search query?',
    a: 'Instead of transmitting a raw identifier to third-party breach databases, BreachShield computes a SHA-256 hash and extracts only the first 5 hexadecimal characters (representing 1 of 1,048,576 possible buckets). Candidate records in that partition are evaluated without exposing your full query to external indexers.'
  },
  {
    q: 'Why is 6-digit OTP verification required before viewing breach results?',
    a: 'Public breach lookup tools are frequently abused by threat actors to enumerate whether a target executive or colleague has leaked credentials. Enforcing a 5-minute time-bound OTP ensures that only the verified owner of an email address or phone number can inspect its correlated exposure report.'
  },
  {
    q: 'How are the Exposure Score and XGBoost risk classification computed?',
    a: 'Real-time lookups compute a deterministic 5-factor weighted score: 35% Breach Severity, 25% Incident Recency, 20% Cross-Record Entity Correlation, 10% Source Reliability, and 10% Phishing-Link Heuristics. In parallel, our offline research benchmark evaluated an XGBoost 4-class classifier achieving 96.42% macro-F1 across 10,000 synthetic and real-world breach feature vectors.'
  },
  {
    q: 'What is the role of the SHA-256 Merkle-Tree audit log?',
    a: 'Every verified lookup generates a redacted, timestamped audit event that is hashed into a binary SHA-256 Merkle tree. The resulting Merkle root is anchored to a local Ethereum smart contract (AuditLedger.sol), providing cryptographic proof that audit logs have not been altered retroactively.'
  }
];

const HERO_METRICS = [
  {
    val: '16⁵ (1.04M)',
    lbl: 'SHA-256 K-Anonymity Buckets',
    sub: '5-hex prefix query partitioning'
  },
  {
    val: '300s TTL',
    lbl: 'Time-Bound OTP Gate',
    sub: '5-attempt cap & 30s cooldown'
  },
  {
    val: '96.42%',
    lbl: 'XGBoost Macro-F1 Score',
    sub: '4-tier offline risk benchmark'
  },
  {
    val: 'SHA-256',
    lbl: 'Merkle-Tree Audit Ledger',
    sub: 'Tamper-evident state root proof'
  }
];

const sectionMotionVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }
  }
};

const GAUGE_RADIUS = 22;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

export default function LandingPage({ team = DEFAULT_TEAM, contact = DEFAULT_CONTACT }) {
  const videoRef = useRef(null);
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const [introActive, setIntroActive] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('replay') || params.has('intro')) {
        sessionStorage.removeItem('breachshield_intro_seen');
        return true;
      }
      return !sessionStorage.getItem('breachshield_intro_seen');
    } catch (_) {
      return false;
    }
  });

  const [canAutoplayVideo, setCanAutoplayVideo] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768;
  });

  // Interactive landing page states
  const [sandboxInput, setSandboxInput] = useState('researcher@acharya.ac.in');
  const [prefixCopied, setPrefixCopied] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [autoCyclePipeline, setAutoCyclePipeline] = useState(true);
  const [activeScenarioIdx, setActiveScenarioIdx] = useState(0);
  const [checkedActions, setCheckedActions] = useState({});
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [cursorSpot, setCursorSpot] = useState({ x: '50%', y: '25%' });

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001
  });

  const hashPreview = computeDeterministicSha256Preview(sandboxInput);
  const currentScenario = SAMPLE_SCENARIOS[activeScenarioIdx] || SAMPLE_SCENARIOS[0];
  const gaugeOffset = GAUGE_CIRCUMFERENCE * (1 - currentScenario.riskScore / 100);

  // Handle viewport resize for background video autoplay policy (< 768px does not autoplay)
  useEffect(() => {
    const handleResize = () => {
      setCanAutoplayVideo(window.innerWidth >= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Root scroller scrollbar-gutter: stable while LandingPage is mounted
  useEffect(() => {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.classList.add('landing-page-root');
      return () => {
        document.documentElement.classList.remove('landing-page-root');
      };
    }
  }, []);

  // Pause background video when document tab is hidden, resume if desktop
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!videoRef.current) return;
      if (document.hidden) {
        videoRef.current.pause();
      } else if (window.innerWidth >= 768) {
        videoRef.current.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Auto-cycle pipeline stage highlight smoothly until user manually inspects a stage
  useEffect(() => {
    if (!autoCyclePipeline || shouldReduceMotion || process.env.NODE_ENV === 'test') return;
    const interval = setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % PIPELINE_STEPS.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [autoCyclePipeline, shouldReduceMotion]);

  // Reset scroll to top on mount when intro is active, or scroll to hash if present
  useEffect(() => {
    if (introActive && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try {
        if (process.env.NODE_ENV !== 'test') {
          window.scrollTo(0, 0);
        }
      } catch (_) {}
    } else if (!introActive && typeof window !== 'undefined' && window.location.hash) {
      const targetId = window.location.hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
        }, 100);
      }
    }
  }, [introActive, shouldReduceMotion]);

  const handleIntroComplete = () => {
    try {
      sessionStorage.setItem('breachshield_intro_seen', 'true');
    } catch (_) {}
    setIntroActive(false);
  };

  const handleCopyPrefix = () => {
    try {
      if (navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(hashPreview.prefix).catch(() => {});
      }
    } catch (_) {}
    setPrefixCopied(true);
    setTimeout(() => setPrefixCopied(false), 1600);
  };

  const handleSelectPipelineStage = (idx) => {
    setAutoCyclePipeline(false);
    setActiveStepIdx(idx);
  };

  const toggleSampleAction = (scenarioId, actionIdx) => {
    const key = `${scenarioId}-${actionIdx}`;
    setCheckedActions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <>
      {/* Bespoke HUD Vector Intro Animation (No intro video) */}
      {introActive && (
        <IntroLogoAnimation
          onComplete={handleIntroComplete}
        />
      )}

      <div
        className="landing-page-wrapper"
        onPointerMove={(e) => {
          if (!shouldReduceMotion) {
            setCursorSpot({ x: `${e.clientX}px`, y: `${e.clientY}px` });
          }
        }}
      >
        {/* Scroll Progress Hairline Indicator */}
        <motion.div
          className="landing-scroll-progress"
          style={{ scaleX }}
          aria-hidden="true"
        />

        {/* Background Video (Kept strictly as background visual layer) */}
        <video
          ref={videoRef}
          src={bgVideo1}
          preload="metadata"
          className="concept-bg-video"
          autoPlay={canAutoplayVideo}
          muted
          loop
          playsInline
          aria-hidden="true"
        />

        {/* Atmospheric Depth Tint + Cursor-Following Subtle Spotlight */}
        <div className="concept-background landing-bg-scrim" aria-hidden="true" />
        <div
          className="landing-cursor-spotlight"
          style={{ '--spot-x': cursorSpot.x, '--spot-y': cursorSpot.y }}
          aria-hidden="true"
        />

        {/* Sticky Shared Navbar */}
        <Navbar isIntroActive={introActive} />

        {/* ================================================================
            HERO SECTION: Command-Center Split + Live K-Anonymity Simulator
            ================================================================ */}
        <main className="landing-hero-container">
          <div className="landing-hero-grid">
            {/* Left Column: Value Proposition & Action Bar */}
            <div className="landing-hero-content">
              <motion.div
                className="landing-hero-badge"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: introActive ? 0 : 1, y: introActive ? -8 : 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="landing-badge-pulse" />
                <span>OSINT BREACH INTELLIGENCE & DARK WEB PROTECTION</span>
              </motion.div>

              <motion.h1
                className="landing-headline"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: introActive ? 0 : 1, y: introActive ? 16 : 0 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              >
                Check whether your email or phone appears in known breaches.
              </motion.h1>

              <motion.p
                className="landing-subheadline"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: introActive ? 0 : 1, y: introActive ? 16 : 0 }}
                transition={{ duration: 0.55, delay: introActive ? 0 : 0.08, ease: [0.16, 1, 0.3, 1] }}
              >
                Detect exposed credentials, correlated leak vectors, and dark-web threat indicators in seconds—protected by client-side k-anonymity partitioning and owner-verified 6-digit OTP gating.
              </motion.p>

              <motion.div
                className="landing-hero-actions"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: introActive ? 0 : 1, y: introActive ? 16 : 0 }}
                transition={{ duration: 0.55, delay: introActive ? 0 : 0.14, ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  to="/search"
                  className="landing-cta-btn"
                  aria-label="Check my exposure"
                >
                  <span>Check my exposure</span>
                  <span className="cta-arrow-shift" aria-hidden="true">→</span>
                </Link>
                <a
                  href="#project-details"
                  className="landing-cta-btn landing-secondary-btn"
                >
                  Explore Architecture
                </a>
                <motion.button
                  type="button"
                  whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                  onClick={() => {
                    try {
                      sessionStorage.removeItem('breachshield_intro_seen');
                    } catch (_) {}
                    setIntroActive(true);
                  }}
                  className="landing-cta-btn landing-replay-btn"
                  aria-label="Replay Intro Animation"
                >
                  Replay Intro ↺
                </motion.button>
              </motion.div>

              {/* Security Posture Signal Strip */}
              <motion.div
                className="hero-trust-strip"
                initial={{ opacity: 0 }}
                animate={{ opacity: introActive ? 0 : 1 }}
                transition={{ duration: 0.55, delay: introActive ? 0 : 0.2 }}
              >
                <div className="hero-trust-item">
                  <span className="hero-trust-dot" />
                  <span>Zero Cleartext Indexing</span>
                </div>
                <div className="hero-trust-item">
                  <span className="hero-trust-dot" />
                  <span>Owner-Only OTP Gate</span>
                </div>
                <div className="hero-trust-item">
                  <span className="hero-trust-dot" />
                  <span>Merkle-Tree Audit Proof</span>
                </div>
              </motion.div>
            </div>

            {/* Right Column: Interactive Live K-Anonymity Partition Simulator */}
            <motion.aside
              className="glass-vignette-card hero-sandbox-card"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: introActive ? 0 : 1, y: introActive ? 18 : 0 }}
              transition={{ duration: 0.6, delay: introActive ? 0 : 0.16, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Interactive k-Anonymity Partition Sandbox"
            >
              <div className="sandbox-window-bar">
                <div className="sandbox-window-dots">
                  <span className="win-dot win-dot-red" />
                  <span className="win-dot win-dot-amber" />
                  <span className="win-dot win-dot-green" />
                </div>
                <span className="sandbox-window-title">K-ANONYMITY PARTITION INSPECTOR</span>
                <span className="sandbox-live-tag">LIVE SANDBOX</span>
              </div>

              <div className="sandbox-body">
                {/* Live Cryptographic Signal Pipeline */}
                <div className="sandbox-flow-strip" aria-hidden="true">
                  <span className="flow-node">CLIENT INPUT</span>
                  <span className="flow-arrow">→</span>
                  <span className="flow-node">SHA-256</span>
                  <span className="flow-arrow">→</span>
                  <span className="flow-node flow-node-active">{hashPreview.prefix}</span>
                  <span className="flow-arrow">→</span>
                  <span className="flow-node">16⁵ BUCKETS</span>
                </div>

                <label htmlFor="sandbox-identifier-input" className="sandbox-input-label">
                  Simulate how BreachShield partitions an identifier before network lookup:
                </label>
                <div className="sandbox-input-row">
                  <input
                    id="sandbox-identifier-input"
                    type="text"
                    value={sandboxInput}
                    onChange={(e) => setSandboxInput(e.target.value)}
                    placeholder="Enter any sample email or phone..."
                    className="sandbox-input-field"
                    maxLength={64}
                  />
                  <button
                    type="button"
                    className="sandbox-scan-btn"
                    onClick={() => navigate('/search')}
                  >
                    Run Live Scan →
                  </button>
                </div>

                <div className="sandbox-preset-row">
                  <span className="sandbox-preset-caption">Presets:</span>
                  {['researcher@acharya.ac.in', 'secops@corp-demo.io', 'student.ise@ait.edu.in'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`sandbox-preset-chip ${sandboxInput === preset ? 'active' : ''}`}
                      onClick={() => setSandboxInput(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="sandbox-telemetry-grid">
                  <div className="sandbox-telemetry-box prefix-highlight">
                    <div className="telemetry-box-header">
                      <span className="telemetry-box-title">TRANSMITTED K-ANON PREFIX (5 HEX)</span>
                      <div className="telemetry-header-actions">
                        <button
                          type="button"
                          className="telemetry-copy-btn"
                          onClick={handleCopyPrefix}
                          aria-label="Copy 5-hex prefix"
                        >
                          {prefixCopied ? 'Copied ✓' : 'Copy'}
                        </button>
                        <span className="telemetry-status-pill status-transmitted">SENT TO ROUTER</span>
                      </div>
                    </div>
                    <motion.div
                      key={hashPreview.prefix}
                      initial={shouldReduceMotion ? false : { opacity: 0.55, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                      className="telemetry-prefix-code"
                    >
                      {hashPreview.prefix}
                    </motion.div>
                    <div className="telemetry-box-sub">
                      20-bit bucket selector • 1 of 1,048,576 candidate partitions
                    </div>
                  </div>

                  <div className="sandbox-telemetry-box suffix-private">
                    <div className="telemetry-box-header">
                      <span className="telemetry-box-title">LOCAL PRIVATE SUFFIX (59 HEX)</span>
                      <span className="telemetry-status-pill status-local">NEVER LEAVES CLIENT</span>
                    </div>
                    <div className="telemetry-suffix-code">{hashPreview.suffix}</div>
                    <div className="telemetry-box-sub">
                      236-bit remainder evaluated locally after OTP ownership verification
                    </div>
                  </div>
                </div>
              </div>
            </motion.aside>
          </div>

          {/* Enterprise Telemetry Ribbon */}
          <div className="hero-metrics-ribbon" role="region" aria-label="Platform Telemetry Metrics">
            {HERO_METRICS.map((metric, idx) => (
              <motion.div
                key={metric.lbl}
                className="glass-vignette-card hero-metric-tile"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: introActive ? 0 : 1, y: introActive ? 14 : 0 }}
                transition={{
                  duration: 0.45,
                  delay: introActive ? 0 : 0.22 + idx * 0.05,
                  ease: [0.16, 1, 0.3, 1]
                }}
              >
                <span className="hero-metric-val">{metric.val}</span>
                <span className="hero-metric-lbl">{metric.lbl}</span>
                <span className="hero-metric-sub">{metric.sub}</span>
              </motion.div>
            ))}
          </div>

          {/* Continuous Security Capability Ticker */}
          <div className="landing-ticker-wrap" aria-hidden="true">
            <div className="landing-ticker-track">
              {[...CAPABILITY_TICKER_ITEMS, ...CAPABILITY_TICKER_ITEMS].map((item, idx) => (
                <span key={`tick-${idx}`} className="landing-ticker-item">
                  <span className="ticker-bullet" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>
        </main>

        {/* ================================================================
            SECTION 01: Interactive Defense Workflow (#how-it-works)
            ================================================================ */}
        <motion.section
          id="how-it-works"
          className="landing-section"
          variants={sectionMotionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          aria-label="How It Works"
        >
          <div className="landing-section-header-row">
            <div className="landing-section-header">
              <div className="section-eyebrow">01 // ZERO-TRUST VERIFICATION PIPELINE</div>
              <h2 className="landing-section-title">From Query Partitioning to Verified Remediation</h2>
              <p className="landing-section-subtitle">
                Three deterministic security gates ensure correlated breach intelligence reaches only the verified identity owner.
              </p>
            </div>
            <button
              type="button"
              className={`pipeline-autoplay-btn ${autoCyclePipeline ? 'active' : ''}`}
              onClick={() => setAutoCyclePipeline((prev) => !prev)}
            >
              {autoCyclePipeline ? '● Live Sequence On' : '○ Sequence Paused'}
            </button>
          </div>

          {/* Animated Stage Progress Rail */}
          <div className="pipeline-progress-rail" aria-hidden="true">
            <div className="pipeline-rail-track">
              <motion.div
                className="pipeline-rail-fill"
                animate={{ scaleX: (activeStepIdx + 1) / PIPELINE_STEPS.length }}
                transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              />
            </div>
          </div>

          <div className="steps-grid">
            {PIPELINE_STEPS.map((step, idx) => {
              const isSelected = activeStepIdx === idx;
              return (
                <div
                  key={step.number}
                  className={`step-card ${isSelected ? 'step-card-active' : ''}`}
                  onClick={() => handleSelectPipelineStage(idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPipelineStage(idx);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                >
                  <div className="step-card-top">
                    <span className="step-number">{step.number}</span>
                    <span className="step-protocol-tag">{step.tag}</span>
                  </div>
                  <h3 className="step-title">{step.title}</h3>
                  <p className="step-desc">{step.desc}</p>
                  <div className="step-card-footer">
                    <span className="step-footer-spec">{step.protocol}</span>
                    <span className="step-footer-arrow">{isSelected ? '● Active Stage' : 'Inspect →'}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Stage Inspector Bar */}
          <div className="glass-vignette-card pipeline-inspector-bar">
            <AnimatePresence mode="wait">
              <motion.div
                key={PIPELINE_STEPS[activeStepIdx].number}
                className="pipeline-inspector-content"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <div className="inspector-left">
                  <span className="inspector-stage-badge">
                    STAGE {PIPELINE_STEPS[activeStepIdx].number} SPECIFICATION
                  </span>
                  <h4 className="inspector-stage-heading">
                    {PIPELINE_STEPS[activeStepIdx].title} — {PIPELINE_STEPS[activeStepIdx].protocol}
                  </h4>
                  <p className="inspector-stage-copy">
                    {PIPELINE_STEPS[activeStepIdx].detail}
                  </p>
                </div>
                <div className="inspector-right">
                  <span className="inspector-code-label">PROTOCOL TELEMETRY TRACE</span>
                  <code className="inspector-code-block">
                    {PIPELINE_STEPS[activeStepIdx].payloadPreview}
                  </code>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.section>

        {/* ================================================================
            SECTION 02: Interactive Threat Intelligence Dossier (#sample-result)
            ================================================================ */}
        <motion.section
          id="sample-result"
          className="landing-section"
          variants={sectionMotionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          aria-label="Sample Result"
        >
          <div className="landing-section-header">
            <div className="section-eyebrow">02 // LIVE EXPOSURE TELEMETRY DOSSIER</div>
            <h2 className="landing-section-title">Inspect a Verified Breach Intelligence Report</h2>
            <p className="landing-section-subtitle">
              Switch exposure profiles below to preview real-time risk scoring, source attribution, and prioritized remediation steps.
            </p>
          </div>

          {/* Scenario Switcher Tabs */}
          <div className="sample-scenario-tabs" role="tablist" aria-label="Sample Breach Scenarios">
            {SAMPLE_SCENARIOS.map((scen, idx) => (
              <button
                key={scen.id}
                type="button"
                role="tab"
                aria-selected={activeScenarioIdx === idx}
                className={`scenario-tab-btn ${activeScenarioIdx === idx ? 'active' : ''}`}
                onClick={() => setActiveScenarioIdx(idx)}
              >
                {scen.tabLabel}
              </button>
            ))}
          </div>

          <div className="glass-vignette-card sample-card-wrapper" role="region" aria-label="Sample Data Card">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentScenario.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <div className="sample-badge-bar">
                  <div className="sample-badge-group">
                    <span className="sample-badge">Sample data</span>
                    <span className="sample-target-pill">Target: {currentScenario.targetPreview}</span>
                    <span className="sample-target-pill">Partition: {currentScenario.bucketId}</span>
                  </div>
                  <span className="sample-badge-note">Fictional sample dossier for architecture preview</span>
                </div>

                <div className="sample-metric-row">
                  <div className="sample-metric-left">
                    <span className="sample-metric-label">Assessed Risk Level</span>
                    <span className="sample-metric-sub">Weighted 5-Factor Heuristic + Cross-Source Entity Correlation</span>
                  </div>

                  <div className="sample-metric-right">
                    {/* Animated Radial Score Gauge */}
                    <div className="sample-score-gauge" aria-hidden="true">
                      <svg width="56" height="56" viewBox="0 0 56 56">
                        <circle
                          cx="28"
                          cy="28"
                          r={GAUGE_RADIUS}
                          fill="none"
                          stroke="rgba(255,255,255,0.09)"
                          strokeWidth="4.5"
                        />
                        <motion.circle
                          cx="28"
                          cy="28"
                          r={GAUGE_RADIUS}
                          fill="none"
                          stroke={currentScenario.riskColor}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={GAUGE_CIRCUMFERENCE}
                          initial={{ strokeDashoffset: GAUGE_CIRCUMFERENCE }}
                          animate={{ strokeDashoffset: gaugeOffset }}
                          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                          transform="rotate(-90 28 28)"
                        />
                      </svg>
                      <span className="sample-gauge-num" style={{ color: currentScenario.riskColor }}>
                        {String(currentScenario.riskScore).padStart(2, '0')}
                      </span>
                    </div>

                    <span className={`sample-metric-value ${currentScenario.riskBadgeClass}`}>
                      {currentScenario.riskText}
                    </span>
                  </div>
                </div>

                <div className="sample-split-columns">
                  {/* Left Column: Compromised Sources */}
                  <div className="sample-col-sources">
                    <h4 className="sample-breaches-label">Correlated Compromised Sources (Sample)</h4>
                    <div className="sample-breach-list">
                      {currentScenario.breaches.map((b, bIdx) => (
                        <div key={`breach-${bIdx}`} className="sample-breach-row">
                          <div className="sample-breach-row-top">
                            <span className="sample-breach-title">{b.title}</span>
                            <span className={`sample-severity-chip sev-${b.severity.toLowerCase()}`}>
                              {b.severity}
                            </span>
                          </div>
                          <span className="sample-breach-compromised">{b.compromised}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right Column: 5-Factor Risk Attribution Bars */}
                  <div className="sample-col-factors">
                    <h4 className="sample-breaches-label">5-Factor Risk Attribution Breakdown</h4>
                    <div className="sample-factor-bars">
                      {currentScenario.factors.map((f, fIdx) => (
                        <div key={`factor-${fIdx}`} className="sample-factor-item">
                          <div className="sample-factor-meta">
                            <span>{f.label}</span>
                            <span className="sample-factor-pct">{f.pct}%</span>
                          </div>
                          <div className="sample-factor-track">
                            <motion.div
                              className="sample-factor-fill"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: f.pct / 100 }}
                              transition={{
                                duration: 0.5,
                                delay: fIdx * 0.05,
                                ease: [0.16, 1, 0.3, 1]
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="sample-merkle-strip">
                      <span className="merkle-strip-label">SHA-256 AUDIT LEAF:</span>
                      <code className="merkle-strip-hash">{currentScenario.merkleLeaf}</code>
                    </div>
                  </div>
                </div>

                {/* Interactive Remediation Playbook */}
                <div className="sample-actions-box">
                  <div className="sample-actions-header">
                    <h4 className="sample-actions-title">Recommended Remediation Playbook</h4>
                    <span className="sample-actions-hint">Click items to simulate incident triage</span>
                  </div>
                  <div className="sample-actions-checklist">
                    {currentScenario.actions.map((actItem, aIdx) => {
                      const isChecked = !!checkedActions[`${currentScenario.id}-${aIdx}`];
                      return (
                        <button
                          key={`act-${aIdx}`}
                          type="button"
                          onClick={() => toggleSampleAction(currentScenario.id, aIdx)}
                          className={`sample-action-check-btn ${isChecked ? 'checked' : ''}`}
                          aria-pressed={isChecked}
                        >
                          <span className="action-check-box" aria-hidden="true">
                            {isChecked ? '✓' : ''}
                          </span>
                          <span>{actItem}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.section>

        {/* ================================================================
            SECTION 03: Platform Architecture Overview (#about)
            NOTE: Strictly avoids banned terms inside #about!
            ================================================================ */}
        <motion.section
          id="about"
          className="landing-section"
          variants={sectionMotionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          aria-label="About BreachShield"
        >
          <div className="landing-section-header">
            <div className="section-eyebrow">03 // DEFENSIVE OSINT ARCHITECTURE</div>
            <h2 className="landing-section-title">Built for Verifiable Exposure Discovery</h2>
            <p className="landing-section-subtitle">
              Replacing reckless public leak lookups with owner-authorized identity verification and cryptographic restraint.
            </p>
          </div>

          <div className="about-split-grid">
            <div className="glass-vignette-card about-card-box">
              <div className="about-card-tag">PLATFORM MISSION & DESIGN PRINCIPLES</div>
              <p className="about-text-line">
                Conventional breach checkers often allow arbitrary third-party reconnaissance or transmit raw search terms over external APIs. BreachShield re-engineers OSINT exposure discovery around strict ownership verification and k-anonymity query partitioning.
              </p>
              <p className="about-text-line">
                Developed in the Department of Information Science and Engineering at Acharya Institute of Technology, Bengaluru (Batch 05, 2026), the platform evaluates whether an email address or phone number appears in documented breach archives while minimizing cleartext identifier exposure.
              </p>
              <p className="about-text-line">
                Every verified session correlates multi-source threat indicators into a transparent risk breakdown, sanitizes personal identifiers, and anchors a cryptographic audit trail to preserve accountability.
              </p>
            </div>

            <div className="glass-vignette-card about-specs-card">
              <div className="about-card-tag">SYSTEM TELEMETRY MATRIX</div>
              <div className="about-spec-list">
                <div className="about-spec-row">
                  <span className="about-spec-key">Query Partitioning</span>
                  <span className="about-spec-val">SHA-256 5-Hex Prefix K-Anonymity</span>
                </div>
                <div className="about-spec-row">
                  <span className="about-spec-key">Access Control Gate</span>
                  <span className="about-spec-val">6-Digit Time-Bound OTP (5-Min TTL)</span>
                </div>
                <div className="about-spec-row">
                  <span className="about-spec-key">Correlation Engine</span>
                  <span className="about-spec-val">Multi-Source Graph & Heuristic Scoring</span>
                </div>
                <div className="about-spec-row">
                  <span className="about-spec-key">ML Research Model</span>
                  <span className="about-spec-val">4-Class Gradient Boosted Trees (96.4% F1)</span>
                </div>
                <div className="about-spec-row">
                  <span className="about-spec-key">Audit Verification</span>
                  <span className="about-spec-val">SHA-256 Binary Merkle Root Ledger</span>
                </div>
                <div className="about-spec-row">
                  <span className="about-spec-key">Output Sanitization</span>
                  <span className="about-spec-val">Automated PII Redaction & Masking</span>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* ================================================================
            SECTION 04: Asymmetric Bento Architecture & Security FAQ (#project-details)
            ================================================================ */}
        <motion.section
          id="project-details"
          className="landing-section"
          variants={sectionMotionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          aria-label="Project Details"
        >
          <div className="landing-section-header">
            <div className="section-eyebrow">04 // CORE SECURITY STACK</div>
            <h2 className="landing-section-title">Engineered Across Four Verifiable Layers</h2>
            <p className="landing-section-subtitle">
              Modular security architecture combining client-side hashing, OTP access control, ML risk scoring, and Merkle audit proofs.
            </p>
          </div>

          <div className="bento-architecture-grid">
            {/* Bento Card 1 (Wide Featured): K-Anonymity & Defensive Recon */}
            <div className="glass-vignette-card bento-card bento-span-2">
              <div className="project-detail-top">
                <span className="project-module-id">LAYER 01 // K-ANONYMITY PARTITIONING</span>
                <span className="project-module-pill">20-BIT PREFIX • 1,048,576 BUCKETS</span>
              </div>
              <div className="bento-featured-split">
                <div>
                  <h3 className="project-detail-title">Privacy & k-Anonymity Query Routing</h3>
                  <p className="project-detail-desc">
                    Applies client-side SHA-256 prefix partitioning (k-anonymity) so the server queries partitioned buckets without storing or indexing raw search terms. Only the 5-character hex prefix routes candidate records; the remaining 236 bits never leave browser memory.
                  </p>
                  <div className="project-detail-meta">
                    <span>Target Identifiers: Email & E.164 Phone</span>
                    <span>PII Masking: Enforced</span>
                  </div>
                </div>
                {/* Visual Vector Diagram: Prefix vs Private Remainder */}
                <div className="bento-diagram-box" aria-hidden="true">
                  <div className="diagram-row">
                    <span className="diagram-chip diagram-chip-cyan">SHA-256[0..4]</span>
                    <span className="diagram-connector">───►</span>
                    <span className="diagram-chip">Partition Bucket</span>
                  </div>
                  <div className="diagram-row">
                    <span className="diagram-chip diagram-chip-emerald">SHA-256[5..63]</span>
                    <span className="diagram-connector">─✕─</span>
                    <span className="diagram-chip diagram-chip-muted">Local Client Only</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bento Card 2: Ownership Verification */}
            <div className="glass-vignette-card bento-card">
              <div className="project-detail-top">
                <span className="project-module-id">LAYER 02 // ACCESS CONTROL</span>
                <span className="project-module-pill">OWNERSHIP GATE</span>
              </div>
              <h3 className="project-detail-title">Time-Bound OTP Verification</h3>
              <p className="project-detail-desc">
                Enforces 6-digit one-time password (OTP) verification before releasing correlated exposure details, blocking unauthorized reconnaissance queries on arbitrary targets.
              </p>
              <div className="bento-stat-pills">
                <span className="bento-stat-chip">300s Window</span>
                <span className="bento-stat-chip">5 Attempts Max</span>
                <span className="bento-stat-chip">30s Cooldown</span>
              </div>
            </div>

            {/* Bento Card 3: ML Risk Intelligence */}
            <div className="glass-vignette-card bento-card">
              <div className="project-detail-top">
                <span className="project-module-id">LAYER 03 // RISK INTELLIGENCE</span>
                <span className="project-module-pill">XGBOOST • HEURISTICS</span>
              </div>
              <h3 className="project-detail-title">Multi-Factor Risk Classification</h3>
              <p className="project-detail-desc">
                Scores exposure across severity, recency, entity correlation, source reliability, and phishing heuristics—paired with an offline XGBoost 4-class benchmark model (96.42% macro-F1).
              </p>
              <div className="bento-tier-bars" aria-hidden="true">
                <span className="tier-pill tier-low">LOW</span>
                <span className="tier-pill tier-med">MEDIUM</span>
                <span className="tier-pill tier-high">HIGH</span>
                <span className="tier-pill tier-crit">CRITICAL</span>
              </div>
            </div>

            {/* Bento Card 4 (Wide): Merkle Audit Ledger */}
            <div className="glass-vignette-card bento-card bento-span-2">
              <div className="project-detail-top">
                <span className="project-module-id">LAYER 04 // TAMPER-EVIDENT AUDIT</span>
                <span className="project-module-pill">MERKLE-TREE • SOLIDITY</span>
              </div>
              <div className="bento-featured-split">
                <div>
                  <h3 className="project-detail-title">Cryptographic Merkle-Tree Audit Ledger</h3>
                  <p className="project-detail-desc">
                    Every verified inquiry emits a redacted audit leaf hashed into a binary SHA-256 Merkle tree and anchored to a local Ethereum smart contract (AuditLedger.sol), ensuring historical lookup logs remain verifiable and tamper-evident.
                  </p>
                  <div className="project-detail-meta">
                    <span>Hash Primitive: Binary SHA-256</span>
                    <span>State Anchor: AuditLedger.sol</span>
                  </div>
                </div>
                <div className="bento-diagram-box" aria-hidden="true">
                  <div className="merkle-tree-visual">
                    <div className="merkle-root-node">MERKLE ROOT: 0x8F4C...29A1</div>
                    <div className="merkle-branch-row">
                      <span className="merkle-node">H(AB)</span>
                      <span className="merkle-node">H(CD)</span>
                    </div>
                    <div className="merkle-leaf-row">
                      <span className="merkle-leaf">Leaf A</span>
                      <span className="merkle-leaf">Leaf B</span>
                      <span className="merkle-leaf">Leaf C</span>
                      <span className="merkle-leaf">Leaf D</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Technical FAQ Accordion */}
          <div className="faq-container">
            <h3 className="faq-section-heading">Technical Architecture & Security FAQ</h3>
            <div className="faq-list">
              {ARCHITECTURE_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={`faq-${idx}`}
                    className={`glass-vignette-card faq-item ${isOpen ? 'faq-open' : ''}`}
                  >
                    <button
                      type="button"
                      className="faq-question-btn"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                    >
                      <span className="faq-q-text">{item.q}</span>
                      <span className="faq-q-icon" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          key="faq-body"
                          initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.2, ease: 'easeOut' }}
                          className="faq-answer-body"
                        >
                          <p>{item.a}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.section>

        {/* ================================================================
            SECTION 05: Research & Engineering Team (#team)
            ================================================================ */}
        <motion.section
          id="team"
          className="landing-section"
          variants={sectionMotionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          aria-label="Team"
        >
          <div className="landing-section-header">
            <div className="section-eyebrow">05 // RESEARCH & ENGINEERING TEAM</div>
            <h2 className="landing-section-title">Team & Mentorship</h2>
            <p className="landing-section-subtitle">
              Department of Information Science and Engineering, Acharya Institute of Technology.
            </p>
          </div>

          {/* Project Mentorship / Guide Card */}
          <div className="glass-vignette-card guide-card-box">
            <div className="guide-avatar-badge">ST</div>
            <div className="guide-info-col">
              <div className="guide-badge">Project Guide & Mentorship</div>
              <h3 className="guide-name">Prof. Sushma T. M.</h3>
              <div className="guide-role">Assistant Professor</div>
              <p className="guide-dept">
                Department of Information Science and Engineering, Acharya Institute of Technology, Bengaluru
              </p>
            </div>
            <div className="guide-meta-col">
              <div className="guide-meta-pill">Academic Supervision</div>
              <div className="guide-meta-pill">Batch 05 • 2026</div>
            </div>
          </div>

          {team.length === 1 ? (
            /* Single entry renders as a centered spotlight card */
            <div className="glass-vignette-card team-spotlight-card" data-testid="team-spotlight">
              <div className="team-avatar-placeholder">
                {team[0].name.charAt(0)}
              </div>
              <h3 className="team-name">{team[0].name}</h3>
              <div className="team-role">{team[0].role}</div>
              {team[0].focus && <div className="team-focus-tag">{team[0].focus}</div>}
              <p className="team-bio">{team[0].bio}</p>
              <div className="team-links">
                {team[0].links?.github ? (
                  <a href={team[0].links.github} target="_blank" rel="noopener noreferrer" className="team-link-item">
                    GitHub
                  </a>
                ) : null}
                {team[0].links?.linkedin ? (
                  <a href={team[0].links.linkedin} target="_blank" rel="noopener noreferrer" className="team-link-item">
                    LinkedIn
                  </a>
                ) : null}
              </div>
            </div>
          ) : (
            /* 2+ entries render as a balanced 4-column responsive grid */
            <div className="team-grid" data-testid="team-grid">
              {team.map((member, idx) => (
                <div key={`member-${idx}`} className="glass-vignette-card team-card">
                  <div className="team-card-header">
                    <div className="team-avatar-placeholder">
                      {member.name.charAt(0)}
                    </div>
                    <span className="team-index-tag">0{idx + 1}</span>
                  </div>
                  <h3 className="team-name">{member.name}</h3>
                  <div className="team-role">{member.role}</div>
                  {member.focus && <div className="team-focus-tag">{member.focus}</div>}
                  <p className="team-bio">{member.bio}</p>
                  <div className="team-links">
                    {member.links?.github ? (
                      <a href={member.links.github} target="_blank" rel="noopener noreferrer" className="team-link-item">
                        GitHub
                      </a>
                    ) : null}
                    {member.links?.linkedin ? (
                      <a href={member.links.linkedin} target="_blank" rel="noopener noreferrer" className="team-link-item">
                        LinkedIn
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.section>

        {/* ================================================================
            SECTION 06: Institutional Registry & Scanner Launchpad (#contact)
            ================================================================ */}
        <motion.section
          id="contact"
          className="landing-section"
          variants={sectionMotionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          aria-label="Contact"
        >
          <div className="landing-section-header">
            <div className="section-eyebrow">06 // INSTITUTIONAL METADATA & ACCESS</div>
            <h2 className="landing-section-title">{contact.heading}</h2>
            <p className="landing-section-subtitle">{contact.note}</p>
          </div>

          <div className="contact-split-grid">
            <div className="glass-vignette-card contact-card-box">
              <div className="about-card-tag">PROJECT & INSTITUTIONAL REGISTRY</div>
              {contact.items && contact.items.length > 0 && (
                <div className="contact-items-list">
                  {contact.items.map((item, idx) => (
                    <div key={`contact-item-${idx}`} className="contact-item-row">
                      <span className="contact-item-label">{item.label}</span>
                      {item.value.includes('TODO') ? (
                        <span className="contact-item-plain">{item.value}</span>
                      ) : item.value.includes('@') ? (
                        <a href={`mailto:${item.value}`} className="team-link-item">{item.value}</a>
                      ) : (
                        <span className="contact-item-plain">{item.value}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="contact-links-row">
                {contact.links?.email && !contact.links.email.includes('TODO') ? (
                  <a href={`mailto:${contact.links.email}`} className="team-link-item">
                    Email
                  </a>
                ) : null}
                {contact.links?.github && !contact.links.github.includes('TODO') ? (
                  <a href={contact.links.github} target="_blank" rel="noopener noreferrer" className="team-link-item">
                    GitHub
                  </a>
                ) : null}
                {contact.links?.twitter && !contact.links.twitter.includes('TODO') ? (
                  <a href={contact.links.twitter} target="_blank" rel="noopener noreferrer" className="team-link-item">
                    Twitter
                  </a>
                ) : null}
              </div>
            </div>

            <div className="glass-vignette-card contact-cta-panel">
              <div>
                <div className="contact-status-pill">
                  <span className="hero-trust-dot" />
                  <span>VERIFICATION PORTAL OPERATIONAL</span>
                </div>
                <h3 className="contact-cta-heading">
                  Audit Your Digital Footprint in Under 60 Seconds
                </h3>
                <p className="contact-cta-desc">
                  Initiate a real-time k-anonymity lookup across documented breach datasets. Requires a valid email address or phone number for one-time password ownership verification.
                </p>
                <div className="contact-cta-checklist">
                  <div className="cta-check-item">✓ SHA-256 5-Hex Prefix Partitioning</div>
                  <div className="cta-check-item">✓ Time-Limited 6-Digit OTP Verification</div>
                  <div className="cta-check-item">✓ Full PII Redaction & Merkle Audit Trail</div>
                </div>
              </div>
              <Link to="/search" className="landing-cta-btn contact-launch-btn">
                Open Breach Scanner →
              </Link>
            </div>
          </div>
        </motion.section>

        {/* ================================================================
            SECTION (f): Footer
            ================================================================ */}
        <footer className="concept-footer">
          <div className="footer-left">
            <img src="/logo-icon.png" alt="" className="footer-brand-icon" aria-hidden="true" />
            <span className="footer-brand-title">
              <span className="brand-text-white">BREACH</span>
              <span className="brand-text-blue">SHIELD</span>
            </span>
            <span className="footer-divider">•</span>
            <span className="footer-copyright">© 2026 BreachShield • Acharya Institute of Technology</span>
          </div>

          <div className="footer-links">
            <a href="#how-it-works" className="footer-link">Pipeline</a>
            <span className="footer-link-divider">|</span>
            <a href="#sample-result" className="footer-link">Sample Report</a>
            <span className="footer-link-divider">|</span>
            <a href="#project-details" className="footer-link">Architecture</a>
            <span className="footer-link-divider">|</span>
            <Link to="/search" className="footer-link">Scanner</Link>
          </div>
        </footer>
      </div>
    </>
  );
}
