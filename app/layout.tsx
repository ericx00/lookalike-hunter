import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { REPO_URL, SITE_NAME } from '@/lib/site'
import { Nav } from './nav'
import './globals.css'

export const metadata: Metadata = {
  title: { default: `${SITE_NAME}: find fake sites copying a brand`, template: `%s | ${SITE_NAME}` },
  description:
    'Type a domain and see which look-alike domains are registered, which can send email, and which got an HTTPS certificate this month. Includes a daily watchlist for Kenyan banks, telcos and government portals.',
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#151a1f' },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading headers makes every page render per request, which the CSP nonce requires.
  await headers()
  return (
    <html lang="en-KE">
      <body>
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
                <rect width="32" height="32" rx="7" fill="var(--accent)" />
                <circle cx="14" cy="14" r="6" fill="none" stroke="var(--accent-text)" strokeWidth="3" />
                <path d="M18.5 18.5 24 24" stroke="var(--accent-text)" strokeWidth="3" strokeLinecap="round" />
              </svg>
              {SITE_NAME}
            </Link>
            <Nav />
          </div>
        </header>
        <main id="main" className="wrap" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div className="wrap">
            <div>
              <p>
                <strong>Privacy and safety.</strong> Domains you check are not stored. Lookups go only to public DNS
                resolvers (Cloudflare, then Google) and the crt.sh certificate log. The tool never opens or connects to
                the look-alike sites themselves.
              </p>
              <p>Built by Erick Muteti. MIT licensed.</p>
            </div>
            <ul className="footer-links" aria-label="Project links">
              <li>
                <a href={REPO_URL} rel="noopener noreferrer">
                  Source code
                </a>
              </li>
              <li>
                <Link href="/how-it-works">How it works</Link>
              </li>
              <li>
                <a href={`${REPO_URL}/actions`} rel="noopener noreferrer">
                  Test runs
                </a>
              </li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  )
}
