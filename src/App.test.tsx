import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App single-page markup', () => {
  it('renders the eyebrow, heading, required fields, Register button, and quiet organizer link', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('Dahira Touba DAUST');
    expect(html).toContain('Guddi Adiouma Registration');
    expect(html.indexOf('Dahira Touba DAUST')).toBeLessThan(
      html.indexOf('Guddi Adiouma Registration')
    );

    expect(html).toContain('Full Name');
    expect(html).toContain('Dormitory');
    expect(html).toContain('Register');
    expect(html).toContain('Organizer sign in');

    // Keeps organizer list and Download PDF hidden while signed out and omits event logistics
    expect(html).not.toContain('Registered Students');
    expect(html).not.toContain('Download PDF');
    expect(html).not.toMatch(/curfew|transport|location/i);
  });
});
