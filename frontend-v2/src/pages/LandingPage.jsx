import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import PageShell from '../components/PageShell';
import Lens from '../components/Lens';
import Intro, { shouldPlayIntro } from '../components/Intro';

const STEPS = ['Prove it is yours', 'We check the sources', 'Read your report'];

export default function LandingPage() {
  const [intro, setIntro] = useState(() => shouldPlayIntro());

  return (
    <PageShell>
      {intro && <Intro onDone={() => setIntro(false)} />}
      {!intro && <Lens mode="follow" />}

      <section className={`landing ${intro ? '' : 'ready'}`} aria-labelledby="landing-title">
        <h1 id="landing-title" className="display reveal">Is your email or phone number in a data breach?</h1>
        <p className="sub reveal">
          Check it against breach records and get a plain report of what leaked, when it happened, and what to do about it.
        </p>
        <div className="cta-row reveal">
          <Link to="/search" className="btn">Check my exposure</Link>
        </div>
        <ol className="steps reveal" aria-label="How it works">
          {STEPS.map((s, i) => (
            <li key={s}><span>{i + 1}</span>{s}</li>
          ))}
        </ol>
      </section>
    </PageShell>
  );
}
