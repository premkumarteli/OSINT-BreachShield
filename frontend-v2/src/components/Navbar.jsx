import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  const { pathname } = useLocation();
  const onSearch = pathname.startsWith('/search') || pathname.startsWith('/verify');

  return (
    <header className="nav glass" role="banner">
      <Link to="/" className="brand" aria-label="BreachShield Home">
        <img src="/logo-icon-mark.png" alt="BreachShield Logo" />
        <span>BreachShield</span>
      </Link>

      <nav aria-label="Main Navigation">
        <Link to="/search" className={`nav-link ${onSearch ? 'active' : ''}`}>Search</Link>
      </nav>
    </header>
  );
}
