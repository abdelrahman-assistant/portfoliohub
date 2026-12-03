import { describe, expect, it } from 'vitest'
import { lookupCountry } from '@/lib/geoip'

describe('geoip lookupCountry', () => {
  it('returns null for unknown or empty IPs', async () => {
    expect(await lookupCountry('unknown')).toBeNull()
    expect(await lookupCountry('')).toBeNull()
  })

  it('returns null for private/loopback IPv4 without touching the DB', async () => {
    expect(await lookupCountry('10.0.0.5')).toBeNull()
    expect(await lookupCountry('127.0.0.1')).toBeNull()
    expect(await lookupCountry('192.168.1.20')).toBeNull()
    expect(await lookupCountry('169.254.1.1')).toBeNull()
  })

  it('returns null when no mmdb file is configured (header fallback applies)', async () => {
    delete process.env.GEOIP_MMDB_PATH
    expect(await lookupCountry('8.8.8.8')).toBeNull()
  })

  it('returns null when the mmdb path points at a missing file', async () => {
    process.env.GEOIP_MMDB_PATH = '/nonexistent/dbip-country-lite.mmdb'
    // reset the memoized reader promise between scenarios
    const mod = await import('@/lib/geoip')
    expect(await mod.lookupCountry('8.8.8.8')).toBeNull()
    delete process.env.GEOIP_MMDB_PATH
  })
})
