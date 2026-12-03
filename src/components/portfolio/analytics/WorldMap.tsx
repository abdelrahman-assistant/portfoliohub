'use client'

import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'
import type { PortfolioAnalyticsCountry } from '@/lib/actions/portfolio'

// Approximate centroids [lat, lng] for marker placement. Countries missing
// from this table still get coloured on the map, they just have no pin.
const CENTROIDS: Record<string, [number, number]> = {
  EG: [26.8, 30.8], SA: [23.9, 45.1], AE: [24.3, 54.3], QA: [25.3, 51.2], KW: [29.3, 47.5],
  BH: [26.0, 50.55], OM: [21.5, 55.9], JO: [31.2, 36.5], LB: [33.9, 35.9], IQ: [33.2, 43.7],
  SY: [34.8, 38.9], PS: [31.9, 35.2], YE: [15.6, 48.5], MA: [31.8, -7.1], DZ: [28.0, 1.7],
  TN: [33.9, 9.5], LY: [26.3, 17.2], SD: [15.6, 30.2], SS: [7.9, 30.2], SO: [5.2, 46.2],
  US: [39.8, -98.6], CA: [56.1, -106.3], MX: [23.6, -102.5], BR: [-14.2, -51.9], AR: [-38.4, -63.6],
  CL: [-35.7, -71.5], CO: [4.6, -74.3], PE: [-9.2, -75.0], GB: [54.0, -2.5], IE: [53.4, -8.2],
  FR: [46.6, 2.2], DE: [51.2, 10.4], NL: [52.1, 5.3], BE: [50.6, 4.6], ES: [40.2, -3.7],
  PT: [39.6, -8.0], IT: [42.8, 12.5], CH: [46.8, 8.2], AT: [47.6, 14.1], SE: [62.0, 15.0],
  NO: [61.0, 8.5], FI: [64.0, 26.0], DK: [56.0, 10.0], PL: [52.1, 19.4], CZ: [49.8, 15.5],
  GR: [39.0, 22.0], TR: [39.0, 35.2], RU: [61.5, 99.0], UA: [49.0, 32.0], RO: [45.9, 25.0],
  IN: [22.0, 79.0], PK: [30.4, 69.3], BD: [23.7, 90.4], CN: [35.0, 103.0], JP: [36.2, 138.3],
  KR: [36.5, 127.9], ID: [-2.5, 118.0], MY: [4.2, 102.0], SG: [1.35, 103.8], TH: [15.9, 101.0],
  VN: [14.1, 108.3], PH: [12.9, 121.8], AU: [-25.3, 133.8], NZ: [-41.0, 174.0], ZA: [-29.0, 24.0],
  NG: [9.1, 8.7], KE: [0.0, 37.9], ET: [9.1, 40.5], GH: [7.9, -1.0], IL: [31.0, 34.9],
  IR: [32.4, 53.7], AF: [33.9, 67.7], KZ: [48.0, 66.9], AZ: [40.1, 47.6], GE: [42.3, 43.4],
}

export interface WorldMapProps {
  countries: PortfolioAnalyticsCountry[]
  locale: 'ar' | 'en'
  viewsLabel: string
  names: (code: string) => string
}

// Leaflet + OpenStreetMap tiles. Everything renders in the visitor's browser:
// the tiles come straight from OSM, the server only sends the small country
// counts that are already part of the analytics payload.
export default function WorldMap({ countries, locale, viewsLabel, names }: WorldMapProps) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let map: import('leaflet').Map | null = null
    let cancelled = false

    ;(async () => {
      const L = (await import('leaflet')).default
      if (cancelled || !host.current) return
      map = L.map(host.current, {
        center: [25, 20],
        zoom: 2,
        minZoom: 1,
        maxZoom: 6,
        worldCopyJump: true,
        scrollWheelZoom: false,
        attributionControl: true,
      })
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(map)

      const pins = countries.filter((c) => CENTROIDS[c.country])
      const max = Math.max(1, ...pins.map((c) => c.views))
      const bounds: [number, number][] = []
      for (const c of pins) {
        const pos = CENTROIDS[c.country]
        bounds.push(pos)
        const r = 8 + Math.round(16 * Math.sqrt(c.views / max))
        L.circleMarker(pos, { radius: r, color: '#1d4ed8', weight: 2, fillColor: '#3b82f6', fillOpacity: 0.55 })
          .bindTooltip(`${names(c.country)} · ${c.views.toLocaleString()} ${viewsLabel}`, {
            permanent: true,
            direction: 'top',
            offset: [0, -r],
            className: 'ph-map-label',
          })
          .addTo(map)
      }
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 4 })
      else if (bounds.length === 1) map.setView(bounds[0], 4)
      setTimeout(() => map?.invalidateSize(), 0)
    })()

    return () => {
      cancelled = true
      map?.remove()
    }
  }, [countries, locale, viewsLabel, names])

  return (
    <div
      ref={host}
      dir="ltr"
      role="img"
      aria-label="World map"
      className="ph-map z-0 h-[280px] w-full overflow-hidden rounded-2xl sm:h-[340px] lg:h-[400px]"
    />
  )
}
