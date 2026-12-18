import { Scanner } from './scanner'

export default function Home() {
  return (
    <div className="radar-station">
      <header className="radar-header">
        <div className="radar-badge">DOMAIN INTELLIGENCE SYSTEM</div>
        <h1>Lookalike Hunter</h1>
        <p className="radar-subtitle">
          Real-time domain impersonation scanning &mdash; 13 spoofing techniques, 410+ variants per check
        </p>
      </header>
      <Scanner />
      <footer className="radar-footer">
        <p>
          Passive lookups only. No active scanning. Free to use.
          A registered look-alike is not proof of phishing &mdash; brands often buy them for protection.
        </p>
      </footer>
    </div>
  )
}
