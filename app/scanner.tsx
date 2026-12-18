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

function blipPos(i: number, total: number, risk: string) {
  const angle = (i / Math.max(total, 1)) * 2 * Math.PI - Math.PI / 2
  const dist = risk === 'high' ? 50 : risk === 'medium' ? 105 : 150
  return { x: 200 + dist * Math.cos(angle), y: 200 + dist * Math.sin(angle) }
}

function RadarScope({
  mode,
  findings,
  selected,
  onSelect,
}: {
  mode: 'idle' | 'scanning' | 'done'
  findings: Finding[]
  selected: Finding | null
  onSelect: (f: Finding | null) => void
}) {
  const shown = findings.slice(0, 48)

  return (
    <div className={`radar-scope radar-scope--${mode}`}>
      <svg viewBox="0 0 400 400" className="radar-svg" role="img" aria-label="Radar display showing domain scan results">
        <defs>
          <radialGradient id="rBg">
            <stop offset="0%" stopColor="var(--radar-center)" />
            <stop offset="100%" stopColor="var(--radar-edge)" />
          </radialGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx="200" cy="200" r="186" fill="url(#rBg)" />

        {[186, 140, 93, 46].map((r) => (
          <circle key={r} cx="200" cy="200" r={r} className="radar-ring" />
        ))}

        <line x1="200" y1="14" x2="200" y2="386" className="radar-cross" />
        <line x1="14" y1="200" x2="386" y2="200" className="radar-cross" />
        <line x1="68" y1="68" x2="332" y2="332" className="radar-cross radar-cross--diag" />
        <line x1="332" y1="68" x2="68" y2="332" className="radar-cross radar-cross--diag" />

        <text x="200" y="162" className="radar-zone" textAnchor="middle">HIGH</text>
        <text x="200" y="108" className="radar-zone" textAnchor="middle">MED</text>
        <text x="200" y="58" className="radar-zone" textAnchor="middle">LOW</text>

        {mode === 'scanning' && <line x1="200" y1="200" x2="200" y2="14" className="radar-sweep" />}

        {mode === 'done' &&
          shown.map((f, i) => {
            const p = blipPos(i, shown.length, f.risk)
            const isSel = selected?.domain === f.domain
            return (
              <g
                key={f.domain}
                className={`radar-blip radar-blip--${f.risk}${isSel ? ' radar-blip--sel' : ''}`}
                onClick={() => onSelect(isSel ? null : f)}
                style={{ cursor: 'pointer', animationDelay: `${i * 60}ms` }}
              >
                <circle cx={p.x} cy={p.y} r={isSel ? 12 : 8} className="radar-blip-ring" />
                <circle cx={p.x} cy={p.y} r={isSel ? 6 : 4} filter="url(#glow)" />
              </g>
            )
          })}

        <circle cx="200" cy="200" r="4" className="radar-center-dot" />
      </svg>

      <div className="radar-readout">
        {mode === 'idle' && <span>AWAITING TARGET DOMAIN</span>}
        {mode === 'scanning' && <span className="radar-readout--blink">SCANNING DOMAIN VARIANTS...</span>}
        {mode === 'done' && findings.length === 0 && <span className="radar-readout--ok">NO THREATS DETECTED</span>}
        {mode === 'done' && findings.length > 0 && (
          <span>
            {findings.filter((f) => f.risk === 'high').length} HIGH &middot;{' '}
            {findings.filter((f) => f.risk === 'medium').length} MED &middot;{' '}
            {findings.filter((f) => f.risk === 'low').length} LOW
            {shown.length < findings.length ? ` (${shown.length} of ${findings.length} shown)` : ''}
          </span>
        )}
      </div>
    </div>
  )
}

export function Scanner() {
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()
  const [value, setValue] = useState('')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [showAll, setShowAll] = useState(false)
  const [selected, setSelected] = useState<Finding | null>(null)
  const resultsRef = useRef<HTMLHeadingElement>(null)

  async function run(domain: string) {
    if (!domain.trim()) {
      setState({ kind: 'error', message: 'Enter a domain such as safaricom.co.ke.' })
      return
    }
    setState({ kind: 'busy', domain })
    setSelected(null)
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
        setState({
          kind: 'error',
          message: body && 'message' in body ? body.message : 'The check failed. Please try again.',
        })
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
  const radarMode = busy ? 'scanning' : state.kind === 'done' ? 'done' : 'idle'
  const findings = state.kind === 'done' ? state.result.findings : []

  return (
    <section className="scanner-section" aria-labelledby="check-heading">
      <div className="command-input">
        <form
          className="command-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void run(value)
          }}
        >
          <label htmlFor={inputId} className="command-label" id="check-heading">
            TARGET DOMAIN
          </label>
          <div className="command-row">
            <span className="command-prompt" aria-hidden="true">
              &gt;_
            </span>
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
              placeholder="safaricom.co.ke"
              aria-describedby={error ? `${hintId} ${errorId}` : hintId}
              aria-invalid={error ? true : undefined}
              disabled={busy}
            />
            <button className="command-btn" type="submit" disabled={busy}>
              {busy ? 'SCANNING...' : 'SCAN'}
            </button>
          </div>
          <p className="command-examples" id={hintId}>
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
                {i < EXAMPLES.length - 1 ? ' \u00b7 ' : ''}
              </span>
            ))}
          </p>
        </form>
        <div aria-live="polite">
          {error ? (
            <p className="notice error" id={errorId} role="alert">
              {error}
            </p>
          ) : null}
          {busy ? <p className="muted small-text">This takes 5\u201320 seconds. Each variant is resolved in public DNS.</p> : null}
        </div>
      </div>

      <RadarScope mode={radarMode} findings={findings} selected={selected} onSelect={setSelected} />

      {selected && (
        <div className="blip-detail">
          <button className="blip-close" onClick={() => setSelected(null)} type="button" aria-label="Close detail">
            &times;
          </button>
          <h3 className="mono">{selected.display}</h3>
          {selected.display !== selected.domain ? <p className="muted small-text">written as {selected.domain}</p> : null}
          <div className="blip-grid">
            <div>
              <span className="blip-label">Risk</span>
              <span className={`badge badge--${selected.risk}`}>
                {RISK_TEXT[selected.risk].label} ({selected.score})
              </span>
            </div>
            <div>
              <span className="blip-label">Technique</span>
              <span>{techniqueLabel(selected.technique)}</span>
            </div>
            <div>
              <span className="blip-label">Signals</span>
              <span>
                {selected.signals.length > 0
                  ? selected.signals
                      .map((s) => SIGNAL_TEXT[s].label + (s === 'fresh-cert' || s === 'cert' ? ` (${formatDate(selected.certFirstSeen)})` : ''))
                      .join(', ')
                  : 'Registered, nothing else found'}
              </span>
            </div>
          </div>
        </div>
      )}

      {state.kind === 'done' ? (
        <Results
          result={state.result}
          cached={state.cached}
          showAll={showAll}
          setShowAll={setShowAll}
          headingRef={resultsRef}
          onDownload={download}
        />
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
    <div className="results-panel">
      <div className="results-head">
        <h2 ref={props.headingRef} tabIndex={-1}>
          Results for {result.target.domain}
        </h2>
        <button
          className="button secondary small"
          type="button"
          onClick={() => props.onDownload(result)}
          disabled={result.findings.length === 0}
        >
          Download CSV
        </button>
      </div>
      <dl className="stats-row">
        <div>
          <dt>Checked</dt>
          <dd>{result.checked}</dd>
        </div>
        <div>
          <dt>Registered</dt>
          <dd>{result.registered}</dd>
        </div>
        <div>
          <dt>High</dt>
          <dd>{high}</dd>
        </div>
        <div>
          <dt>Medium</dt>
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
          {result.unresolved} look-alikes could not be checked because the DNS resolvers did not answer. Run the check again to
          retry them.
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
                    <th scope="col">Technique</th>
                    <th scope="col">Signals</th>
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
