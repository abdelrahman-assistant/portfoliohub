/** `next/server` shim: only the pieces the API routes actually use. */
export class NextResponse extends Response {
  static json(body: unknown, init?: ResponseInit): NextResponse {
    const headers = new Headers(init?.headers)
    if (!headers.has('content-type')) headers.set('content-type', 'application/json')
    return new NextResponse(JSON.stringify(body), { ...init, headers })
  }

  static redirect(url: string | URL, status = 307): NextResponse {
    return new NextResponse(null, { status, headers: { location: String(url) } })
  }

  static next(init?: ResponseInit): NextResponse {
    return new NextResponse(null, init)
  }
}

export class NextRequest extends Request {}

export function userAgent(req: Request) {
  return { ua: req.headers.get('user-agent') || '' }
}

export function after(fn: () => unknown) {
  void Promise.resolve().then(fn)
}

export function connection() {
  return Promise.resolve()
}
