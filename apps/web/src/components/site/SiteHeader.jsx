import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Brand, Icon } from '../ui.jsx';

export function SiteHeader({ brand = 'CLELIA' }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  const home = brand === 'SCORPLING' ? '/scorpling' : '/';
  const studio = brand === 'SCORPLING' ? '/scorpling/studio' : '/studio';

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { setOpen(false); }, [loc.pathname, loc.hash]);
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  const links = [
    { href: { pathname: home, hash: '#how' }, label: 'How it’s made' },
    { href: { pathname: home, hash: '#pieces' }, label: 'Pieces' },
    { href: { pathname: home, hash: '#pricing' }, label: 'Pricing' },
    { href: { pathname: home, hash: '#questions' }, label: 'Questions' },
  ];
  const other = brand === 'SCORPLING' ? { to: '/', label: 'Clelia & Co.' } : { to: '/scorpling', label: 'Scorpling' };

  return (
    <>
    <p className="site-assure"><strong>Made to order.</strong> You pay only after you approve an itemised quote.</p>
    <header className={`site-header ${scrolled || open ? 'solid' : ''} ${open ? 'open' : ''}`}>
      <div className="wrap site-header-row">
        <Link to={home} className="site-logo" aria-label={brand === 'SCORPLING' ? 'Scorpling home' : 'Clelia & Co. home'}><Brand brand={brand} /></Link>
        <nav className="site-nav" aria-label="Main">
          {links.map((l) => <Link key={l.label} to={l.href}>{l.label}</Link>)}
          <NavLink to={other.to}>{other.label}</NavLink>
          <NavLink to="/track">Track a request</NavLink>
        </nav>
        <div className="site-header-actions">
          <Link to={studio} className="btn btn-primary btn-sm site-cta">Start designing</Link>
          <button type="button" className="icon-btn bare site-menu-btn" aria-expanded={open} aria-controls="site-menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? 'x' : 'menu'} size={22} />
          </button>
        </div>
      </div>
      <div id="site-menu" className="site-menu" hidden={!open}>
        <nav className="wrap" aria-label="Menu">
          {links.map((l) => <Link key={l.label} to={l.href} onClick={() => setOpen(false)}>{l.label}</Link>)}
          <Link to={other.to}>{other.label}</Link>
          <Link to="/track">Track a request</Link>
          <Link to={studio} className="btn btn-primary btn-block" style={{ marginTop: 12 }}>Start designing</Link>
        </nav>
      </div>
    </header>
    </>
  );
}
