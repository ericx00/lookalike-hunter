import { Scanner } from './scanner'

export default function Home() {
  return (
    <div className="investigation-board">
      <div className="board-header">
        <div className="case-badge">CASE FILE</div>
        <h1>Lookalike Hunter</h1>
        <p className="case-subtitle">Domain Impersonation Investigation Unit</p>
      </div>

      <div className="board-layout">
        <aside className="board-notes">
          <div className="pinned-note">
            <div className="pin" aria-hidden="true" />
            <h2>How it works</h2>
            <p>
              Type a domain. The hunter builds hundreds of look-alikes, from swapped letters to Cyrillic twins and
              &ldquo;-mpesa&rdquo; add-ons, then checks which ones someone has registered.
            </p>
          </div>
          <div className="pinned-note pinned-note--evidence">
            <div className="pin" aria-hidden="true" />
            <h2>Techniques</h2>
            <dl className="technique-list">
              <div>
                <dt>13</dt>
                <dd>Spoofing tricks covered</dd>
              </div>
              <div>
                <dt>410+</dt>
                <dd>Look-alikes per check</dd>
              </div>
              <div>
                <dt>.co.ke</dt>
                <dd>East African TLDs included</dd>
              </div>
            </dl>
          </div>
          <div className="pinned-note pinned-note--warning">
            <div className="pin" aria-hidden="true" />
            <h2>Notice</h2>
            <p>
              Passive lookups only. No active scanning. Free to use.
              A registered look-alike is not proof of phishing &mdash; brands often buy them for protection.
            </p>
          </div>
        </aside>

        <main className="board-main">
          <Scanner />
        </main>
      </div>
    </div>
  )
}
