'use client'

import { useId, useRef, useState } from 'react'
import { techniqueLabel } from '@/lib/labels'
import type { Finding, ScanResult } from '@/lib/scan'
import { SIGNAL_TEXT } from '@/lib/score'
import { RISK_TEXT, formatDate } from '@/lib/site'

type State =
  | { kind: 'idle' }
  | { kind: 'busy'; domain: string }
  | { kind: 'error'; message: string }
  | { kind: 'done'; result: ScanResult; cached: boolean }

const EXAMPLES = ['safaricom.co.ke', 'kplc.co.ke', 'equitybank.co.ke']

function toCsv(result: ScanResult): string {
  const head = ['domain', 'unicode', 'risk', 'score', 'technique', 'signals', 'nameservers', 'ips', 'mx', 'cert_first_seen']
  const esc = (v: string | number | null) => {
    const s = String(v ?? '')
    // A leading = + - @ would run as a formula in a spreadsheet, so neutralise it.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  const rows = result.findings.map((f) =>
    [f.domain, f.display, f.risk, f.score, f.technique, f.signals.join(' '), f.ns.join(' '), f.a.join(' '), f.mx.join(' '), f.certFirstSeen]
      .map(esc)
      .join(','),
  )
  return [head.join(','), ...rows].join('\n')
}

export function Scanner() {
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()
  const [value, setValue] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [showAll, setShowAll] = useState(false)
  const resultsRef = useRef<HTMLHeadingElement>(null)

  async function run(domain: string) {
    if (!domain.trim()) {
      setState({ kind: 'error', message: 'Enter a domain such as safaricom.co.ke.' })
      return
    }
    setState({ kind: 'busy', domain })
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ domain }),
      })
      const body = (await res.json().catch(() => null)) as
        | { result: ScanResult; cached: boolean }
        | { error: string; message: string }
        | null
      if (!res.ok || !body || 'error' in body) {
        setState({ kind: 'error', message: body && 'message' in body ? body.message : 'The check failed. Please try again.' })
        return
      }
      setState({ kind: 'done', result: body.result, cached: body.cached })
      setShowAll(false)
      requestAnimationFrame(() => resultsRef.current?.focus())
    } catch {
      setState({ kind: 'error', message: 'Could not reach the server. Check your connection and try again.' })
    }
  }

  function download(result: ScanResult) {
    const blob = new Blob([toCsv(result)], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `lookalikes-${result.target.domain}-${result.checkedAt.slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const busy = state.kind === 'busy'
  const error = state.kind === 'error' ? state.message : null

  return (
    <section className="section" aria-labelledby="check-heading">
      <div className="card">
        <h2 id="check-heading">Check a domain</h2>
        <form
          className="scan-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void run(value)
          }}
        >
          <div className="field">
            <label htmlFor={inputId}>Domain to protect</label>
            <p className="hint" id={hintId}>
              Your own or your employer&rsquo;s domain works best, for example safaricom.co.ke.
            </p>
            <input
              id={inputId}
              name="domain"
              type="text"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-describedby={error ? `${hintId} ${errorId}` : hintId}
              aria-invalid={error ? true : undefined}
              disabled={busy}
            />
          </div>
          <button className="button" type="submit" aria-busy={busy || undefined} disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" aria-hidden="true" /> Checking look-alikes&hellip;
              </>
            ) : (
              'Check look-alikes'
            )}
          </button>
        </form>
        <p className="examples">
          Try:{' '}
          {EXAMPLES.map((ex, i) => (
            <span key={ex}>
              <button
                type="button"
                className="link-button"
                disabled={busy}
                onClick={() => {
                  setValue(ex)
                  void run(ex)
                }}
              >
                {ex}
              </button>
              {i < EXAMPLES.length - 1 ? ', ' : ''}
            </span>
          ))}
        </p>
        <div aria-live="polite">
          {error ? (
            <p className="notice error" id={errorId} role="alert">
              {error}
            </p>
          ) : null}
          {busy ? <p className="muted">This takes 5 to 20 seconds. Each look-alike is checked in public DNS.</p> : null}
        </div>
      </div>

      {state.kind === 'done' ? (
        <Results result={state.result} cached={state.cached} showAll={showAll} setShowAll={setShowAll} headingRef={resultsRef} onDownload={download} />
      ) : null}
    </section>
  )
}

function Results(props: {
  result: ScanResult
  cached: boolean
  showAll: boolean
  setShowAll: (v: boolean) => void
  headingRef: React.RefObject<HTMLHeadingElement | null>
  onDownload: (r: ScanResult) => void
}) {
  const { result, showAll } = props
  const high = result.findings.filter((f) => f.risk === 'high').length
  const medium = result.findings.filter((f) => f.risk === 'medium').length
  const shown = showAll ? result.findings : result.findings.filter((f) => f.risk !== 'low')

  return (
    <div className="card results">
      <div className="card-head">
        <h2 ref={props.headingRef} tabIndex={-1}>
          Results for {result.target.domain}
        </h2>
        <button className="button secondary small" type="button" onClick={() => props.onDownload(result)} disabled={result.findings.length === 0}>
          Download CSV
        </button>
      </div>
      <dl className="stats">
        <div>
          <dt>Look-alikes checked</dt>
          <dd>{result.checked}</dd>
        </div>
        <div>
          <dt>Registered</dt>
          <dd>{result.registered}</dd>
        </div>
        <div>
          <dt>High risk</dt>
          <dd>{high}</dd>
        </div>
        <div>
          <dt>Medium risk</dt>
          <dd>{medium}</dd>
        </div>
      </dl>
      <p className="muted small-text">
        Checked {new Date(result.checkedAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })} (Nairobi time)
        {props.cached ? ', reused from a check in the last hour' : ''}. Built {result.generated} look-alikes and checked the{' '}
        {result.checked} most likely.
      </p>
      {result.certLogs === 'unavailable' ? (
        <p className="notice info">
          The certificate log (crt.sh) did not answer in time, so new HTTPS certificates are not counted in this check.
        </p>
      ) : null}
      {result.unresolved > 0 ? (
        <p className="notice info">
          {result.unresolved} look-alikes could not be checked because the DNS resolvers did not answer. Run the check again
          to retry them.
        </p>
      ) : null}

      {result.findings.length === 0 ? (
        <p className="notice ok">None of the checked look-alikes is registered. That is rare and good news.</p>
      ) : (
        <>
          <div className="filter-row">
            <label className="check">
              <input type="checkbox" checked={showAll} onChange={(e) => props.setShowAll(e.target.checked)} />
              Show low-risk names too ({result.findings.length - high - medium})
            </label>
          </div>
          {shown.length === 0 ? (
            <p className="notice ok">No medium or high risk look-alikes. Tick the box above to see the low-risk ones.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <caption className="visually-hidden">Registered look-alike domains, riskiest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Look-alike</th>
                    <th scope="col">Risk</th>
                    <th scope="col">How it copies the name</th>
                    <th scope="col">What we saw</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((f) => (
                    <FindingRow key={f.domain} f={f} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <p className="muted small-text">
        A registered look-alike is not proof of phishing. Brands often buy look-alikes to protect themselves, and many names
        are parked. Treat high risk as &ldquo;worth a closer look&rdquo; and report real abuse to the registrar.
      </p>
    </div>
  )
}

function FindingRow({ f }: { f: Finding }) {
  const risk = RISK_TEXT[f.risk]
  return (
    <tr>
      <th scope="row" className="mono">
        {f.display}
        {f.display !== f.domain ? <span className="muted block">written as {f.domain}</span> : null}
      </th>
      <td>
        <span className={`badge ${risk.badge}`}>
          {risk.label} <span className="num">{f.score}</span>
        </span>
      </td>
      <td>{techniqueLabel(f.technique)}</td>
      <td>
        <ul className="signals">
          {f.signals.map((s) => (
            <li key={s}>
              {SIGNAL_TEXT[s].label}
              {s === 'fresh-cert' || s === 'cert' ? ` (${formatDate(f.certFirstSeen)})` : ''}
            </li>
          ))}
          {f.signals.length === 0 ? <li>Registered, nothing else found</li> : null}
        </ul>
      </td>
    </tr>
  )
}
