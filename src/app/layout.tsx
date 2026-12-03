import type { Metadata } from 'next'
import { Inter, Space_Grotesk, Cairo, Cairo_Play, Six_Caps } from 'next/font/google'
import { ThemeProvider } from '@/components/ThemeProvider'
import { ToastProvider, Toaster } from '@/components/ui/Toast'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import { PlatformProvider } from '@/components/PlatformProvider'
import { I18nProvider } from '@/components/I18nProvider'
import { getPlatformName } from '@/lib/platform'
import { getServerLang } from '@/lib/i18n/server'
import { headers } from 'next/headers'
import { getAppUrl } from '@/lib/urls'
import './globals.css'

// NOTE: no `export const dynamic` here on purpose. The layout reads the
// language cookie (getServerLang), which already opts every route into
// dynamic rendering — an explicit force-dynamic would only forbid any
// future static optimization without adding anything.

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const display = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
})

// Arabic families used to come from two render-blocking @import calls to
// fonts.googleapis.com. next/font self-hosts them and preloads the latin cut.
// Cairo carries the Arabic body text, so it decides LCP: it is preloaded and
// limited to the three weights the page actually uses.
const cairo = Cairo({
  subsets: ['arabic'],
  weight: ['400', '700', '900'],
  variable: '--font-cairo',
  display: 'swap',
})

const cairoPlay = Cairo_Play({
  subsets: ['arabic'],
  weight: ['700', '900'],
  variable: '--font-cairo-play',
  display: 'swap',
  preload: false,
})

const sixCaps = Six_Caps({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-six-caps',
  display: 'swap',
  preload: false,
})

export async function generateMetadata(): Promise<Metadata> {
  const name = await getPlatformName()
  const tagline = 'Build your professional portfolio'
  const title = `${name} — ${tagline}`
  const description = 'منصة البورتفوليو وتنظيم الشغل للفريلانسر المصري'

  return {
    metadataBase: new URL(getAppUrl()),
    title: {
      default: title,
      template: `%s | ${name}`,
    },
    description,
    openGraph: {
      title,
      description,
      url: getAppUrl(),
      siteName: name,
      type: 'website',
      images: [{
        url: '/og?title=PortfolioHub',
        width: 1200,
        height: 630,
      }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [{
        url: '/og?title=PortfolioHub',
        width: 1200,
        height: 630,
      }],
    },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const platformName = await getPlatformName()
  // /en is the English site: it decides the document language, so an English
  // visitor never gets a mirrored (RTL) page. Everything else follows the
  // language cookie, which defaults to Arabic.
  const requestHeaders = await headers()
  const pathname = requestHeaders.get('x-pathname') || ''
  const forcedLang = pathname === '/en' || pathname.startsWith('/en/') ? 'en' : null
  const initialLang = forcedLang ?? (await getServerLang())
  const initialDir = initialLang === 'ar' ? 'rtl' : 'ltr'

  return (
    <html
      lang={initialLang}
      dir={initialDir}
      className={`${inter.variable} ${display.variable} ${cairo.variable} ${cairoPlay.variable} ${sixCaps.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var forced='${forcedLang ?? ''}';var l=forced||localStorage.getItem('portfoliohub-lang')||'${initialLang}';if(l==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr';document.cookie='portfoliohub-lang=en; path=/; max-age=31536000; samesite=lax'}else{document.documentElement.lang='ar';document.documentElement.dir='rtl';document.cookie='portfoliohub-lang=ar; path=/; max-age=31536000; samesite=lax'}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[var(--color-page)] text-[var(--color-text-primary)] font-sans">
        <ThemeProvider>
          <ToastProvider position="top-center" visibleToasts={1} duration={3000}>
            <Toaster position="top-center" visibleToasts={1} duration={3000} />
            <ErrorBoundary>
              <I18nProvider>
                <PlatformProvider name={platformName}>{children}</PlatformProvider>
              </I18nProvider>
            </ErrorBoundary>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
