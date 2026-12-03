'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { Check, Eye, Globe, LayoutGrid, Link2, Palette, User } from 'lucide-react'
import { useI18n } from '@/components/I18nProvider'

// Split auth layout (MarketOS-style): a brand panel expressing the portfolio
// builder on one side, the form card on the other. The panel collapses to a
// compact brand header on mobile. RTL flips the columns automatically.
// Presentation only — the forms keep their own logic, i18n keys and routing.
export function AuthShell({
  brand,
  heading,
  subtitle,
  children,
  footer,
}: {
  brand: string
  heading: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  const { t } = useI18n()
  const bullets = [t('auth.panelBullet1'), t('auth.panelBullet2'), t('auth.panelBullet3')]

  return (
    <div className="auth-root">
      <style>{`
        .auth-root{
          --c-page:#f5f5f7;--c-panel:#ffffff;--c-ink:#1d1d1f;--c-muted:#7a7a7a;
          --c-border:#e0e0e0;--c-input:#f5f5f7;--c-accent:#0066cc;--c-accent-focus:#0071e3;--c-on-primary:#ffffff;
          --f-primary:'Inter',system-ui,-apple-system,sans-serif;
          position:relative;min-height:100vh;display:grid;grid-template-columns:1fr;
          background:var(--c-page);color:var(--c-ink);
          font-family:var(--f-primary);line-height:1.47;
        }
        @media (min-width:1024px){
          .auth-root{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);}
        }
        html[lang='ar'] .auth-root,html[dir='rtl'] .auth-root{
          --f-primary:var(--font-cairo),var(--font-inter),system-ui,-apple-system,sans-serif;line-height:1.55;
        }
        .dark .auth-root,[data-theme='dark'] .auth-root{
          --c-page:#0e0e10;--c-panel:#1a1a1d;--c-ink:#f5f5f7;--c-muted:#a1a1a6;
          --c-border:#3a3a3c;--c-input:#1e1e21;--c-accent:#2997ff;--c-accent-focus:#4aa3ff;
        }

        /* ---------- brand panel ---------- */
        .auth-side{display:none;position:relative;overflow:hidden;flex-direction:column;justify-content:center;
          padding:64px 56px;color:#fff;
          background:linear-gradient(160deg,#0a56a8 0%,#0066cc 45%,#3385d6 100%);}
        @media (min-width:1024px){.auth-side{display:flex;}}
        .auth-side::before{content:'';position:absolute;inset:0;pointer-events:none;
          background-image:linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px);
          background-size:56px 56px;}
        .auth-side-inner{position:relative;max-width:520px;margin:0 auto;width:100%;}
        .auth-side-title{margin:0;font-size:34px;font-weight:700;letter-spacing:-0.02em;line-height:1.2;}
        html[dir='rtl'] .auth-side-title{letter-spacing:0;line-height:1.35;}
        .auth-side-sub{margin:14px 0 0;font-size:16px;line-height:1.65;color:rgba(255,255,255,.85);}
        .auth-side-list{margin:26px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px;}
        .auth-side-list li{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:500;}
        .auth-side-check{flex:none;width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;
          background:rgba(255,255,255,.18);}

        /* ---------- portfolio mock ---------- */
        .auth-mock{position:relative;margin-top:40px;display:flex;justify-content:center;}
        .auth-mock-card{width:340px;max-width:100%;border-radius:18px;background:#ffffff;color:#1d1d1f;
          box-shadow:0 32px 72px rgba(3,32,64,.35);padding:22px 22px 18px;}
        .auth-mock-head{display:flex;align-items:center;gap:12px;}
        .auth-mock-avatar{flex:none;width:46px;height:46px;border-radius:50%;background:#e8f1fc;color:#0066cc;
          display:flex;align-items:center;justify-content:center;}
        .auth-mock-name{font-size:15px;font-weight:700;line-height:1.3;}
        .auth-mock-role{font-size:12.5px;color:#7a7a7a;}
        .auth-mock-grid{margin-top:16px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
        .auth-mock-tile{aspect-ratio:1/1;border-radius:10px;background:#f0f4f9;display:flex;align-items:center;justify-content:center;color:#4a90d9;}
        .auth-mock-foot{margin-top:14px;display:flex;align-items:center;justify-content:space-between;
          border-top:1px solid #ececec;padding-top:12px;font-size:12px;color:#7a7a7a;}
        .auth-mock-views{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#0066cc;}
        .auth-mock-chip{position:absolute;inset-inline-end:-8px;top:-14px;display:inline-flex;align-items:center;gap:6px;
          background:#ffffff;color:#0066cc;font-size:12px;font-weight:700;border-radius:999px;padding:7px 12px;
          box-shadow:0 12px 28px rgba(3,32,64,.3);}
        @media (min-width:1280px){.auth-mock-card{width:380px;}}

        /* ---------- form side ---------- */
        .auth-main{display:flex;flex-direction:column;align-items:center;justify-content:center;
          padding:32px 24px;min-height:100vh;}
        @media (min-width:1024px){.auth-main{padding:48px 40px;}}
        .auth-brandrow{display:flex;justify-content:center;margin-bottom:28px;}
        @media (min-width:1024px){.auth-brandrow{display:none;}}
        .auth-card{width:100%;max-width:400px;padding:40px 36px;
          background:var(--c-panel);border:1px solid var(--c-border);border-radius:20px;
          box-shadow:0 24px 64px rgba(0,0,0,.08);}
        .dark .auth-card{box-shadow:0 24px 64px rgba(0,0,0,.4);}
        @media (max-width:480px){.auth-card{padding:32px 24px;}}
        .auth-brand{display:inline-block;font-size:15px;font-weight:600;letter-spacing:-0.02em;color:var(--c-ink);}
        html[dir='rtl'] .auth-brand{letter-spacing:0;}
        .auth-head{margin-top:20px;}
        .auth-title{font-size:22px;font-weight:600;letter-spacing:-0.02em;line-height:1.25;color:var(--c-ink);margin:0;}
        html[dir='rtl'] .auth-title{letter-spacing:0;line-height:1.35;}
        .auth-sub{margin:6px 0 0;font-size:14px;color:var(--c-muted);line-height:1.6;}
        .auth-form{margin-top:24px;display:flex;flex-direction:column;gap:16px;}
        .auth-field{display:flex;flex-direction:column;gap:6px;}
        .auth-label{font-size:13px;font-weight:500;color:var(--c-muted);}
        .auth-input{width:100%;padding:10px 14px;border-radius:10px;border:1.5px solid var(--c-border);
          background:var(--c-input);color:var(--c-ink);font-size:14px;font-family:inherit;
          transition:border-color .2s,background .2s;outline:none;}
        .auth-input:focus{border-color:var(--c-accent);}
        .auth-input::placeholder{color:var(--c-muted);opacity:.6;}
        .auth-error{margin:0;font-size:13px;color:var(--c-danger,#dc2626);}
        .dark .auth-error{color:#f87171;}
        .auth-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;
          padding:13px 24px;margin-top:4px;font-size:15px;font-weight:600;letter-spacing:-0.01em;
          color:var(--c-on-primary);background:var(--c-accent);border:none;border-radius:12px;
          font-family:inherit;cursor:pointer;transition:background .3s,transform .2s,box-shadow .3s;}
        html[dir='rtl'] .auth-btn{letter-spacing:0;}
        .auth-btn:hover:not(:disabled){background:var(--c-accent-focus);transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,102,204,.25);}
        .auth-btn:active:not(:disabled){transform:translateY(0);}
        .auth-btn:disabled{opacity:.5;cursor:default;}
        .auth-foot{margin:20px 0 0;text-align:center;font-size:14px;color:var(--c-muted);}
        .auth-foot a{font-weight:600;color:var(--c-accent);}
        .auth-foot a:hover{text-decoration:underline;}
      `}</style>

      <aside className="auth-side" aria-hidden="true">
        <div className="auth-side-inner">
          <h2 className="auth-side-title">{t('auth.panelTitle')}</h2>
          <p className="auth-side-sub">{t('auth.panelSubtitle')}</p>
          <ul className="auth-side-list">
            {bullets.map((b) => (
              <li key={b}>
                <span className="auth-side-check"><Check size={13} strokeWidth={3} /></span>
                {b}
              </li>
            ))}
          </ul>
          <div className="auth-mock">
            <span className="auth-mock-chip"><Globe size={13} />{t('auth.panelChip')}</span>
            <div className="auth-mock-card">
              <div className="auth-mock-head">
                <span className="auth-mock-avatar"><User size={22} /></span>
                <div>
                  <div className="auth-mock-name">{t('auth.panelMockName')}</div>
                  <div className="auth-mock-role">{t('auth.panelMockRole')}</div>
                </div>
              </div>
              <div className="auth-mock-grid">
                <span className="auth-mock-tile"><LayoutGrid size={20} /></span>
                <span className="auth-mock-tile"><Palette size={20} /></span>
                <span className="auth-mock-tile"><Link2 size={20} /></span>
              </div>
              <div className="auth-mock-foot">
                <span>portfolio-hub.online</span>
                <span className="auth-mock-views"><Eye size={14} />{t('auth.panelMockViews')}</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="auth-main">
        <div className="auth-brandrow">
          <Link href="/" className="auth-brand">{brand}</Link>
        </div>
        <div className="auth-card">
          <div className="auth-head" style={{ marginTop: 0 }}>
            <h1 className="auth-title">{heading}</h1>
            <p className="auth-sub">{subtitle}</p>
          </div>
          {children}
          <p className="auth-foot">{footer}</p>
        </div>
      </div>
    </div>
  )
}
