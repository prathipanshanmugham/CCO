import React from 'react';
import { Link } from 'react-router-dom';
import { Brand, Icon } from '../ui.jsx';
import { igLink, waLink } from '../../lib/content.js';

export function SiteFooter({ brand = 'CLELIA', content = {} }) {
  const home = brand === 'SCORPLING' ? '/scorpling' : '/';
  const wa = waLink(content.whatsapp, 'Hello, I have a question about a custom piece.');
  const ig = igLink(content.instagram);
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <Brand brand={brand} />
          <p>{brand === 'SCORPLING' ? 'Iced-out jewellery you describe in your own words, see in 3D and wear loud. Made to order by Clelia & Co.' : 'Custom jewellery you describe in your own words, see in 3D, and wear for years. Made to order by Clelia & Co.'}</p>
          {content.address && <p className="footer-address">{content.address}</p>}
        </div>
        <nav className="footer-col" aria-label="Explore">
          <h4>Explore</h4>
          <Link to={brand === 'SCORPLING' ? '/scorpling/studio' : '/studio'}>Design your own</Link>
          <Link to={{ pathname: home, hash: '#how' }}>How it’s made</Link>
          <Link to={{ pathname: home, hash: '#pricing' }}>Pricing</Link>
          {brand === 'SCORPLING' ? <Link to="/">Clelia &amp; Co.</Link> : <Link to="/scorpling">Scorpling</Link>}
        </nav>
        <nav className="footer-col" aria-label="Help">
          <h4>Help</h4>
          <Link to="/track">Track a request</Link>
          <Link to={{ pathname: home, hash: '#questions' }}>Questions</Link>
          {wa && <a href={wa} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={17} /> WhatsApp us</a>}
          {content.supportPhone && <a href={`tel:${content.supportPhone.replace(/\s/g, '')}`}><Icon name="phone" size={17} /> {content.supportPhone}</a>}
          {content.supportEmail && <a href={`mailto:${content.supportEmail}`}><Icon name="mail" size={17} /> {content.supportEmail}</a>}
          {ig && <a href={ig} target="_blank" rel="noreferrer"><Icon name="instagram" size={17} /> Instagram</a>}
        </nav>
      </div>
      <div className="wrap footer-base">
        <span>© {new Date().getFullYear()} Clelia &amp; Co.{brand === 'SCORPLING' ? ' Scorpling is a Clelia & Co. brand.' : ''}</span>
        <Link to="/staff/login" className="footer-staff"><Icon name="lock" size={15} /> Staff login</Link>
      </div>
    </footer>
  );
}
