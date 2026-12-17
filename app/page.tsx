import { Scanner } from './scanner'

export default function Home() {
  return (
    <>
      <section className="hero section-tight">
        <div>
          <ul className="eyebrow" aria-label="Highlights">
            <li>Free</li>
            <li>Passive lookups only</li>
            <li>Built for East Africa</li>
          </ul>
          <h1>Find the fake sites copying a brand</h1>
          <p className="lead">
            Type a domain. The hunter builds hundreds of look-alikes, from swapped letters to Cyrillic twins and
            &ldquo;-mpesa&rdquo; add-ons, then checks which ones someone has registered, which can send email, and which
            got an HTTPS certificate this month.
          </p>
        </div>
        <dl className="facts">
          <div>
            <dt>Tricks covered</dt>
            <dd>13</dd>
          </div>
          <div>
            <dt>Look-alikes per check</dt>
            <dd>Up to 410</dd>
          </div>
          <div>
            <dt>East African endings</dt>
            <dd>.co.ke, .ke, .africa and more</dd>
          </div>
        </dl>
      </section>
      <Scanner />
    </>
  )
}
