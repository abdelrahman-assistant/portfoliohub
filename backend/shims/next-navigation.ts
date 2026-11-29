/** `next/navigation` shim: redirect() must unwind the handler like Next does. */
export class RedirectError extends Error {
  constructor(public readonly url: string) {
    super(`NEXT_REDIRECT:${url}`)
  }
}

export function redirect(url: string): never {
  throw new RedirectError(url)
}

export function permanentRedirect(url: string): never {
  throw new RedirectError(url)
}

export function notFound(): never {
  throw Object.assign(new Error('NEXT_NOT_FOUND'), { status: 404 })
}
