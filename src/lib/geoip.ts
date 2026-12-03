import fs from 'node:fs'

// Local IP→country lookup backed by the free DB-IP Lite country database
// (CC BY 4.0, https://db-ip.com — attribution required, see privacy page).
// Fully offline: no external API calls, no per-request cost. The .mmdb file
// is mounted into the container and refreshed monthly by a VPS cron job.
// If the file is missing or an IP is private/unmapped, lookups return null
// and callers fall back to header-based heuristics.

type MmdbReader = { get(ip: string): unknown }

let readerPromise: Promise<MmdbReader | null> | null = null

async function loadReader(): Promise<MmdbReader | null> {
  const mmdbPath = process.env.GEOIP_MMDB_PATH
  if (!mmdbPath) return null
  try {
    const buf = await fs.promises.readFile(mmdbPath)
    const { Reader } = await import('mmdb-lib')
    return new Reader(buf) as unknown as MmdbReader
  } catch (err) {
    console.warn('[geoip] mmdb unavailable, falling back to headers:', (err as Error)?.message)
    return null
  }
}

function getReader(): Promise<MmdbReader | null> {
  if (!readerPromise) readerPromise = loadReader()
  return readerPromise
}

// Extract a 2-letter ISO country code from a DB-IP/MaxMind-style record.
function isoFromRecord(record: unknown): string | null {
  if (!record || typeof record !== 'object') return null
  const r = record as Record<string, unknown>
  const candidates = [
    (r.country as Record<string, unknown> | undefined)?.iso_code,
    (r.registered_country as Record<string, unknown> | undefined)?.iso_code,
  ]
  for (const c of candidates) {
    if (typeof c === 'string' && /^[A-Z]{2}$/.test(c)) return c
  }
  return null
}

/** Returns an uppercase 2-letter ISO country code, or null when unknown. */
export async function lookupCountry(ip: string): Promise<string | null> {
  if (!ip || ip === 'unknown') return null
  // Skip obviously private/loopback IPv4 before touching the DB.
  if (/^(10\.|127\.|192\.168\.|169\.254\.|0\.)/.test(ip)) return null
  const reader = await getReader()
  if (!reader) return null
  try {
    return isoFromRecord(reader.get(ip))
  } catch {
    return null
  }
}
