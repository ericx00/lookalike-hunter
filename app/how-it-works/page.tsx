import type { Metadata } from 'next'
import { REPO_URL } from '@/lib/site'

export const metadata: Metadata = { title: 'How it works' }

const SCORE_ROWS: Array<[string, string]> = [
  ['Someone registered the name', '+25'],
  ['It has a website address (A record)', '+15'],
  ['It can receive email (MX record)', '+20'],
  ['An HTTPS certificate was issued in the last 30 days', '+20'],
  ['An older HTTPS certificate exists', '+8'],
  ['A scam keyword such as "mpesa" or "login" was added', '+10'],
  ['It uses Cyrillic or Greek letters that look Latin', '+10'],
  ['It is parked or listed for sale', '−10'],
  ['It uses exactly the same nameservers as the real site', '−20'],
  ['It points to the same servers as the real site', '−35'],
]

export default function HowItWorks() {
  return (
    <article className="section-tight prose">
      <h1>How it works</h1>
      <p className="lead">
        Phishing kits need a believable address. The hunter thinks like the scammer first, then checks what is really out
        there.
      </p>

      <h2>1. Build the look-alikes</h2>
      <p>
        From one domain it builds every variation from 13 tricks: a letter left out, doubled or swapped, a neighbouring key
        on a QWERTY keyboard, look-alike letters (rn for m, 0 for o), Cyrillic twins that are pixel-identical, a hyphen, a
        one-bit memory error, a different vowel, a scam word such as &ldquo;-mpesa&rdquo; or &ldquo;-login&rdquo;, and 27
        other endings including .co.ke, .ke, .africa, .co.ug and .co.tz. A typical brand gets 1,000 to 3,000 candidates. The
        350 most likely are checked, ordered by how often each trick shows up in real campaigns.
      </p>

      <h2>2. Ask public DNS, not the sites</h2>
      <p>
        Each candidate gets one nameserver query over HTTPS to Cloudflare&rsquo;s resolver, with Google&rsquo;s as a fallback.
        A &ldquo;no such domain&rdquo; answer ends the check. Registered names get two more queries: a website address and a
        mail server. A null mail record (&ldquo;0 .&rdquo;) counts as no mail. The tool never connects to a look-alike, so a
        check cannot tip off a scammer or load anything harmful.
      </p>

      <h2>3. Read the certificate logs</h2>
      <p>
        Every trusted HTTPS certificate is published in Certificate Transparency logs. Scammers need a padlock, so a fresh
        certificate on a look-alike is often the first warning, sometimes days before the site goes live. The hunter reads
        crt.sh for certificates that mention the brand, and also checks names found there that the generator did not think
        of, such as &ldquo;brand-rewards.com&rdquo;.
      </p>

      <h2>4. Score the risk</h2>
      <div className="table-wrap">
        <table>
          <caption>Points per signal (0 to 100)</caption>
          <thead>
            <tr>
              <th scope="col">Signal</th>
              <th scope="col" className="num">
                Points
              </th>
            </tr>
          </thead>
          <tbody>
            {SCORE_ROWS.map(([s, p]) => (
              <tr key={s}>
                <td>{s}</td>
                <td className="num">{p}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>60 or more is high risk, 35 to 59 is medium, and anything lower is low. Email ability weighs most because most local phishing arrives by email or SMS links that need a working domain.</p>

      <h2>What it cannot tell you</h2>
      <ul>
        <li>Whether a site is actually phishing. That needs a human look, ideally in a sandbox.</li>
        <li>Who owns a domain. Most registrars hide owner details now.</li>
        <li>Look-alikes outside the 350 checked. Download the CSV and run the open-source code for a full sweep.</li>
      </ul>

      <h2>Why the Kenya watchlist</h2>
      <p>
        Fake M-PESA promotions, KRA refund messages and eCitizen payment pages are among the most common scams in Kenya.
        Global tools rarely include .co.ke endings or words like &ldquo;mpesa&rdquo;. A daily GitHub Action runs the same
        engine over ten Kenyan brands and records the first day each look-alike appeared.
      </p>
      <p>
        <a href={REPO_URL} rel="noopener noreferrer">
          Read the source code and tests on GitHub
        </a>
        .
      </p>
    </article>
  )
}
