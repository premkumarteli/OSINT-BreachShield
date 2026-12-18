import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  const location = useLocation();
  const isSearchRoute = location.pathname === '/' || location.pathname === '/search';

  return (
    <header className="concept-navbar" role="banner">
      <Link to="/" className="concept-brand" aria-label="BreachShield Home">
        <div
          id="navbar-brand-icon"
          className="navbar-brand-icon-slot"
          style={{
            width: 48,
            height: 48,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <img
            src="/logo-icon-mark.png"
            alt="BreachShield Logo"
            className="brand-logo-icon"
            style={{ width: 48, height: 48 }}
          />
        </div>

        <div id="navbar-brand-text" className="brand-text-wrap">
          <span className="brand-name">
            <span className="brand-text-white">BREACH</span>
            <span className="brand-text-blue">SHIELD</span>
          </span>
        </div>
      </Link>

      <nav className="concept-nav-links" aria-label="Main Navigation">
        <Link to="/" className={`nav-link-item ${isSearchRoute ? 'active' : ''}`}>
          Search
        </Link>
      </nav>
    </header>
  );
}
