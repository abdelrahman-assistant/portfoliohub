// Admin UI language (Arabic / English).
//
// The admin panel is fully bilingual: one dictionary, one cookie, and every
// page rendered in the chosen language. This module is deliberately free of
// `next/headers` so client components can import the same dictionary; the
// server-side cookie read lives in `admin-i18n-server.ts`.

export type AdminLang = 'ar' | 'en'

export const ADMIN_LANG_COOKIE = 'admin-lang'
export const DEFAULT_ADMIN_LANG: AdminLang = 'ar'

/**
 * Flip to `true` only when every admin page is translated. While it is false
 * the language toggle stays hidden, so nobody can switch the panel into a
 * half-translated state.
 */
export const ADMIN_I18N_READY = false

export function resolveAdminLang(value: unknown): AdminLang {
  return value === 'en' ? 'en' : value === 'ar' ? 'ar' : DEFAULT_ADMIN_LANG
}

export function adminDir(lang: AdminLang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr'
}

const EN = {
  // shell
  'nav.dashboard': 'Dashboard',
  'nav.users': 'Users',
  'nav.requests': 'Requests',
  'nav.subscriptions': 'Subscriptions',
  'nav.payments': 'Payments',
  'nav.plans': 'Plans',
  'nav.revenue': 'Revenue',
  'nav.support': 'Support',
  'nav.portfolios': 'Portfolios',
  'nav.announcements': 'Announcements',
  'nav.auditLog': 'Audit log',
  'nav.settings': 'Settings',
  'shell.adminPanel': 'Admin Panel',
  'shell.signedInAs': 'Signed in as',
  'shell.liveSite': 'Live site',
  'shell.builder': 'Builder',
  'shell.openNav': 'Open navigation menu',
  'shell.closeNav': 'Close navigation',
  'shell.theme.light': 'Switch to light mode',
  'shell.theme.dark': 'Switch to dark mode',
  'shell.lang.ar': 'العربية',
  'shell.lang.en': 'English',
  'shell.lang.label': 'Language',

  // shared
  'common.save': 'Save',
  'common.saving': 'Saving…',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.search': 'Search',
  'common.loading': 'Loading…',
  'common.none': 'None',
  'common.total': 'Total',
  'common.actions': 'Actions',
  'common.status': 'Status',
  'common.name': 'Name',
  'common.email': 'Email',
  'common.date': 'Date',
  'common.export': 'Export CSV',
  'common.previous': 'Previous',
  'common.next': 'Next',
} as const

export type AdminKey = keyof typeof EN

const AR: Record<AdminKey, string> = {
  'nav.dashboard': 'لوحة التحكم',
  'nav.users': 'المستخدمون',
  'nav.requests': 'الطلبات',
  'nav.subscriptions': 'الاشتراكات',
  'nav.payments': 'المدفوعات',
  'nav.plans': 'الخطط',
  'nav.revenue': 'الإيرادات',
  'nav.support': 'الدعم',
  'nav.portfolios': 'البورتفوليو',
  'nav.announcements': 'الإعلانات',
  'nav.auditLog': 'سجل التدقيق',
  'nav.settings': 'الإعدادات',
  'shell.adminPanel': 'لوحة الأدمن',
  'shell.signedInAs': 'مسجّل الدخول باسم',
  'shell.liveSite': 'الموقع',
  'shell.builder': 'المُنشئ',
  'shell.openNav': 'فتح قائمة التنقل',
  'shell.closeNav': 'إغلاق التنقل',
  'shell.theme.light': 'التبديل إلى الوضع الفاتح',
  'shell.theme.dark': 'التبديل إلى الوضع الداكن',
  'shell.lang.ar': 'العربية',
  'shell.lang.en': 'English',
  'shell.lang.label': 'اللغة',

  'common.save': 'حفظ',
  'common.saving': 'جارٍ الحفظ…',
  'common.cancel': 'إلغاء',
  'common.delete': 'حذف',
  'common.search': 'بحث',
  'common.loading': 'جارٍ التحميل…',
  'common.none': 'لا يوجد',
  'common.total': 'الإجمالي',
  'common.actions': 'إجراء',
  'common.status': 'الحالة',
  'common.name': 'الاسم',
  'common.email': 'الإيميل',
  'common.date': 'التاريخ',
  'common.export': 'تصدير CSV',
  'common.previous': 'السابق',
  'common.next': 'التالي',
}

const MESSAGES: Record<AdminLang, Record<AdminKey, string>> = { en: EN, ar: AR }

/** Translate one key. Unknown keys fall back to English, then to the key. */
export function translate(lang: AdminLang, key: AdminKey): string {
  return MESSAGES[lang]?.[key] ?? EN[key] ?? key
}

/** Curried translator for a page: `const t = adminT(lang)`. */
export function adminT(lang: AdminLang) {
  return (key: AdminKey): string => translate(lang, key)
}

export type AdminTranslator = ReturnType<typeof adminT>
