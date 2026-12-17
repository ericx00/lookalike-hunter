export const REPO_URL = 'https://github.com/ericx00/lookalike-hunter'
export const SITE_NAME = 'Look-alike Hunter'

export const RISK_TEXT = {
  high: { label: 'High', badge: 'bad' },
  medium: { label: 'Medium', badge: 'warn' },
  low: { label: 'Low', badge: 'idle' },
} as const

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Unknown'
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`)
  if (Number.isNaN(d.getTime())) return 'Unknown'
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' })
}
