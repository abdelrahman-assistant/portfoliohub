import { cookies } from 'next/headers'
import { ADMIN_LANG_COOKIE, resolveAdminLang, type AdminLang } from './admin-i18n'

/** The admin UI language for this request, read from the `admin-lang` cookie. */
export async function getAdminLang(): Promise<AdminLang> {
  const store = await cookies()
  return resolveAdminLang(store.get(ADMIN_LANG_COOKIE)?.value)
}
