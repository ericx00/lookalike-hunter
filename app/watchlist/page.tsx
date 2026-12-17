import type { Metadata } from 'next'
import Link from 'next/link'
import data from '@/data/watchlist.json'
import { techniqueLabel } from '@/lib/labels'
import type { Technique } from '@/lib/labels'
import { SIGNAL_TEXT } from '@/lib/score'
import { RISK_TEXT, REPO_URL, formatDate } from '@/lib/site'
import type { Watchlist } from '@/lib/watchlist'

export const metadata: Metadata = {
  title: 'Kenya watchlist',
  description: 'Look-alike domains of Kenyan banks, Safaricom, KRA, eCitizen and Kenya Power, checked every morning.',
}

const watchlist = data as unknown as Watchlist

function isNew(firstSeen: string, updatedAt: string | null): boolean {
  if (!updatedAt) return false
  return new Date(updatedAt).getTime() - new Date(firstSeen).getTime() < 7 * 86_400_000
}

export default function WatchlistPage() {
  const totalHigh = watchlist.brands.reduce((n, b) => n + b.findings.filter((f) => f.risk === 'high').length, 0)
  return (
    <>
      <section className="section-tight">
        <h1>Kenya watchlist</h1>
        <p className="lead">
          Every morning at 8:00 Nairobi time, the hunter checks look-alikes of the Kenyan brands scammers copy most:
          M-PESA, KRA, eCitizen, Kenya Power and the big banks.
        </p>
        <p className="notice info">
          These are look-alike names, not confirmed scams. Brands register some of them to protect themselves, and many are
          parked. Only public DNS and certificate logs are checked, and none of these sites is visited.
        </p>
      </section>

      {!watchlist.updatedAt ? (
        <section className="section paused">
          <h2>The first daily check has not run yet</h2>
          <p>
            The watchlist fills in after the first scheduled run. You can follow it on the{' '}
            <a href={`${REPO_URL}/actions`} rel="noopener noreferrer">
              project&rsquo;s test runs page
            </a>
            , or <Link href="/">check one of these brands yourself</Link> now.
          </p>
        </section>
      ) : (
        <>
          <dl className="stats section-tight">
            <div>
              <dt>Brands watched</dt>
              <dd>{watchlist.brands.length}</dd>
            </div>
            <div>
              <dt>High risk look-alikes</dt>
              <dd>{totalHigh}</dd>
            </div>
            <div>
              <dt>Last checked</dt>
              <dd>{formatDate(watchlist.updatedAt)}</dd>
            </div>
          </dl>
          <section className="section-tight" aria-label="Brands">
            {watchlist.brands.map((b) => (
              <article className="card brand-card" key={b.domain} aria-labelledby={`b-${b.domain}`}>
                <div className="card-head">
                  <h2 id={`b-${b.domain}`}>
                    {b.name} <span className="muted mono">{b.domain}</span>
                  </h2>
                  <span className="muted">
                    {b.registered} registered of {b.checked} checked
                  </span>
                </div>
                {b.findings.length === 0 ? (
                  <p className="notice ok">No medium or high risk look-alikes on the last check.</p>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <caption className="visually-hidden">Look-alikes of {b.name}, riskiest first</caption>
                      <thead>
                        <tr>
                          <th scope="col">Look-alike</th>
                          <th scope="col">Risk</th>
                          <th scope="col">How it copies the name</th>
                          <th scope="col">What we saw</th>
                          <th scope="col">First seen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {b.findings.map((f) => {
                          const risk = RISK_TEXT[f.risk]
                          return (
                            <tr key={f.domain}>
                              <th scope="row" className="mono">
                                {f.display}
                                {isNew(f.firstSeen, watchlist.updatedAt) ? <span className="new-pill">New this week</span> : null}
                                {f.display !== f.domain ? <span className="muted block">written as {f.domain}</span> : null}
                              </th>
                              <td>
                                <span className={`badge ${risk.badge}`}>
                                  {risk.label} <span className="num">{f.score}</span>
                                </span>
                              </td>
                              <td>{techniqueLabel(f.technique as Technique | 'cert-log')}</td>
                              <td>
                                <ul className="signals">
                                  {f.signals.map((s) => (
                                    <li key={s}>{SIGNAL_TEXT[s].label}</li>
                                  ))}
                                </ul>
                              </td>
                              <td>{formatDate(f.firstSeen)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                {b.certLogs === 'unavailable' ? (
                  <p className="muted small-text">The certificate log did not answer for this brand on the last run.</p>
                ) : null}
              </article>
            ))}
          </section>
        </>
      )}
    </>
  )
}
