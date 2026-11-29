import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const dynamic = 'force-dynamic'

// Arabic dictionary for the admin panel (public/admin-ar.json, baked into the image).
export async function GET() {
  try {
    const file = path.join(process.cwd(), 'public', 'admin-ar.json')
    const body = await readFile(file, 'utf8')
    return new Response(body, {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' },
    })
  } catch {
    return new Response('{"exact":{},"patterns":[]}', { status: 200, headers: { 'content-type': 'application/json' } })
  }
}
