import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import PageShell from '../components/PageShell';
import Intro, { shouldPlayIntro } from '../components/Intro';

const STEPS = [
  ['Prove it is yours', 'A one-time code is sent by email, or by SMS through a companion Android gateway.'],
  ['Search the sources', 'The identifier is checked against the live sources: a local breach catalog and a Telegram channel scraper.'],
  ['Read your report', 'You get the matched breaches, an indicative exposure score and what to do next.'],
];

const WORKS = [
  'k-anonymity range search with a signed-session OTP login',
  'Local breach catalog and Telegram channel scraper as live sources',
  'Regex-based exposure risk engine, plus a URL phishing classifier when URLs are present',
  'Audit log hashed into Merkle batches and anchored on a local Ethereum-compatible chain',
];

const LIMITS = [
  'Two of the four source adapters are placeholders and make no network calls',
  'The XGBoost severity model (89.2% test accuracy) is a research artefact, not part of the production score',
  'Anchored roots are local only and cannot be checked publicly',
  'Automatic contract deployment needs a deployer key',
];

const TEAM = [
  ['Arvind D H', '1AY24IS400'],
  ['Girishkumar N M', '1AY24IS404'],
  ['Manoj', '1AY24IS406'],
  ['Premkumar Teli', '1AY24IS407'],
];

const STACK = ['React', 'Express', 'FastAPI', 'Telethon', 'Hardhat', 'XGBoost', 'PyTorch', 'Hugging Face'];

const initials = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('');

export default function LandingPage() {
  const [intro, setIntro] = useState(() => shouldPlayIntro());
  const [leaving, setLeaving] = useState(false);

  return (
    <PageShell>
      {intro && <Intro onDone={() => setIntro(false)} onLeave={() => setLeaving(true)} />}

      <div className={`landing ${!intro || leaving ? 'ready' : ''}`}>
        <section className="hero" aria-labelledby="landing-title">
          <h1 id="landing-title" className="display reveal">Is your email or phone number in a data breach?</h1>
          <p className="sub reveal">
            BreachShield checks an email address or phone number against breach records,
            then explains what leaked and what to do about it.
          </p>
          <div className="cta-row reveal">
            <Link to="/search" className="btn">Check my exposure</Link>
          </div>
        </section>

        <section className="block reveal" aria-labelledby="about-title">
          <h2 id="about-title">About the project</h2>
          <div className="about">
            <div>
              <p>
                <strong>BreachShield: AI Powered OSINT Breach Detection &amp; Dark Web Protection</strong> is our
                Major Project Phase-II (BIS786) for the B.E. in Information Science and Engineering at
                Acharya Institute of Technology, Bengaluru, 2026-27.
              </p>
              <p>
                A user proves they own an email address or phone number, searches breach data, and gets a report.
                Every search is written to an audit log that is hashed into Merkle batches.
              </p>
            </div>
            <div className="status surface">
              <h3>What works</h3>
              <ul>{WORKS.map((t) => <li key={t}><i />{t}</li>)}</ul>
              <h3>What does not, yet</h3>
              <ul>{LIMITS.map((t) => <li key={t} className="limit"><i />{t}</li>)}</ul>
            </div>
          </div>
          <ol className="steps" aria-label="How it works">
            {STEPS.map(([title, text]) => (
              <li key={title} className="surface"><b>{title}</b><span>{text}</span></li>
            ))}
          </ol>
          <ul className="stack" aria-label="Built with">
            {STACK.map((t) => <li key={t} className="tag">{t}</li>)}
          </ul>
        </section>

        <section className="block reveal" aria-labelledby="team-title">
          <h2 id="team-title">Team</h2>
          <ul className="team">
            {TEAM.map(([name, usn]) => (
              <li key={usn} className="member surface">
                <span className="avatar" aria-hidden="true">{initials(name)}</span>
                <div><h3>{name}</h3><p>{usn}</p></div>
              </li>
            ))}
          </ul>
          <ul className="people">
            <li className="person surface"><small>Guide</small><h3>Prof. Sushma T M</h3><p>Assistant Professor</p></li>
            <li className="person surface"><small>Project coordinators</small><h3>Dr. Pankaj Kumar, Prof. Yogesh N</h3></li>
            <li className="person surface"><small>Head of department</small><h3>Prof. Mithuna H R</h3></li>
          </ul>
          <p className="inst">
            Department of Information Science and Engineering, Acharya Institute of Technology, Bengaluru.
            Affiliated to Visvesvaraya Technological University, Belagavi.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
