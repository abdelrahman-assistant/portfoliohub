import { notFound } from 'next/navigation'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { ClassicTemplate } from '@/components/portfolio/templates/ClassicTemplate'
import { resolveTemplateFromAppearance } from '@/lib/templates'
import { isHtmlTemplateId } from '@/lib/html-templates'
import { TrackBeacon } from '@/components/portfolio/TrackBeacon'
import { getSubscriptionState } from '@/lib/subscriptions'
import { isPortfolioHomeVisible } from '@/lib/visibility'
import { stripLockedSectionsForFree } from '@/lib/free-sections'
import { stripHiddenSections } from '@/lib/section-visibility'
import { toPublicProfile } from '@/lib/public-profile'
import { getAppUrl } from '@/lib/urls'
import { getPortfolioLang } from '@/lib/portfolio-language'
import { Metadata } from 'next'

// Shared within a single request: generateMetadata and the page below
// read the same row with ONE round trip instead of two. Unknown usernames,
// never-published or admin-hidden portfolios resolve to null → uniform 404.
// Subscription state NEVER gates public rendering: any published portfolio
// renders for free and paid users alike.
const getPublicProfile = cache(async (username: string) => {
  const row = await prisma.userProfile.findUnique({
    where: { username },
    include: {
      pages: {
        where: { slug: 'home', isPublished: true },
        include: { sections: { orderBy: { sectionOrder: 'asc' } } },
        orderBy: { pageOrder: 'asc' },
      },
      projectPages: {
        where: { isPublished: true },
        include: { items: { orderBy: { sortOrder: 'asc' } } },
        orderBy: { sortOrder: 'asc' }
      }
    },
  })
  if (!row) return null
  const sub = await getSubscriptionState(row.userId)
  // Only valid 404 reasons: unknown username, never published, or hidden by admin.
  if (!isPortfolioHomeVisible(row)) return null
  const profile = toPublicProfile(row)
  if (!profile || !profile.pages || profile.pages.length === 0) return null
  // FREE users never see internal links: external URLs only.
  const isFree = sub.state !== 'ACTIVE' && sub.state !== 'GRACE'
  // FREE users: locked sections (experience/skills/services/testimonials)
  // are removed from the data entirely — never rendered publicly.
  if (isFree) {
    return { profile: stripHiddenSections(stripLockedSectionsForFree(profile)), isFree: true }
  }
  return { profile: stripHiddenSections(profile), isFree: false }
})

function contentLocale(profile: { appearance?: unknown }): 'ar' | 'en' {
  // Single source of truth: reads `n` with a `defaultLanguage` fallback.
  // `both` (multilingual) resolves to English for the <html lang>/OG locale.
  return getPortfolioLang(profile.appearance) === 'ar' ? 'ar' : 'en'
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params
  const data = await getPublicProfile(username)
  const profile = data?.profile
  const base = getAppUrl()

  if (!profile) return { title: 'Not Found', robots: { index: false, follow: false } }

  const title = `${profile.displayName || profile.username}`
  const description = profile.bio || `Check out the professional portfolio of ${profile.displayName || profile.username}`
  const url = `${base}/u/${profile.username}`
  const ogImageUrl = `${base}/og?title=${encodeURIComponent(profile.displayName || profile.username)}&subtitle=${encodeURIComponent(profile.professionalTitle ?? 'Portfolio')}`
  const avatar = typeof profile.avatarUrl === 'string' && profile.avatarUrl.startsWith('http')
    ? profile.avatarUrl
    : ogImageUrl
  const locale = contentLocale(profile) === 'ar' ? 'ar_EG' : 'en_US'

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: 'PortfolioHub',
      type: 'profile',
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
      locale,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: avatar,
    },
  }
}

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params

  const data = await getPublicProfile(username)

  if (!data) {
    notFound()
  }
  const { profile, isFree } = data
  // Template resolution: allow-listed ids only (`profile.appearance.template`),
  // with Classic as the default for missing/invalid/unknown values. The
  // editorial implementation is imported lazily (`await import`) so its client
  // chunk only loads on routes that actually render it.
  const templateId = resolveTemplateFromAppearance(profile.appearance)
  const EditorialMarketingTemplate = templateId === 'editorial-marketing'
    ? (await import('@/components/portfolio/templates/EditorialMarketingTemplate')).EditorialMarketingTemplate
    : null
  const HtmlTemplateSwitch = isHtmlTemplateId(templateId)
    ? (await import('@/components/portfolio/templates/HtmlTemplateSwitch')).HtmlTemplateSwitch
    : null

  const personLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.displayName || profile.username,
    url: `${getAppUrl()}/u/${profile.username}`,
    ...(profile.professionalTitle ? { jobTitle: profile.professionalTitle } : {}),
  }).replace(/</g, '\\u003c')

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: personLd }} />
      <TrackBeacon username={profile.username} eventType="page_view" />
      {/* `.no-cq` opts the published page out of container queries: there is
          no preview box here, so the template's `cq-*` breakpoints fall back
          to viewport media queries. Scrolling and `position: fixed` stay
          exactly as the browser handles a normal document. */}
      <div className="no-cq">
        {HtmlTemplateSwitch && isHtmlTemplateId(templateId) ? (
          <HtmlTemplateSwitch templateId={templateId} profile={profile} isFree={isFree} />
        ) : templateId === 'editorial-marketing' && EditorialMarketingTemplate ? (
          <EditorialMarketingTemplate profile={profile} isFree={isFree} />
        ) : (
          <ClassicTemplate profile={profile} isFree={isFree} />
        )}
      </div>
    </>
  )
}
