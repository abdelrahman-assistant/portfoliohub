export const metadata = {
  title: 'Privacy | PortfolioHub',
}

// Legal stub: real client text has not been provided (plan Phase 8).
// This page is intentionally not linked from anywhere until then.
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl p-6 space-y-3">
      <h1 className="text-xl font-bold">Privacy Policy</h1>
      <p className="text-sm text-[var(--color-text-muted)]">
        The privacy policy will be published here once provided.
      </p>
      <h2 className="text-base font-semibold">IP geolocation</h2>
      <p className="text-sm text-[var(--color-text-muted)]">
        Portfolio visit analytics derive a visitor&apos;s approximate country from their IP address
        using the DB-IP Lite country database (&copy; DB-IP,{' '}
        <a href="https://db-ip.com" className="underline" rel="noopener noreferrer">https://db-ip.com</a>, CC BY 4.0).
        Lookups run locally on our server; IP addresses are not sent to third parties for this purpose.
      </p>
    </div>
  )
}
