import React from 'react';
import Navbar from './Navbar';

// Shared frame for every screen: floating nav, content, quiet footer.
export default function PageShell({ children, wide = false }) {
  return (
    <div className="shell">
      <Navbar />
      <main className={`main ${wide ? 'wide' : ''}`}>{children}</main>
      <footer className="foot">© 2026 BreachShield</footer>
    </div>
  );
}
