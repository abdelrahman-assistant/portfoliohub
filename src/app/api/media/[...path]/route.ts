import { NextResponse } from 'next/server'
import fs from 'fs/promises'
import { resolveMediaPath, mimeForExt } from '@/lib/local-media'

export const runtime = 'nodejs'

// GET /api/media/<userId>/<file> — public read of a stored image.
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await ctx.params
  const target = resolveMediaPath(segments)
  if (!target) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  try {
    const data = await fs.readFile(target)
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': mimeForExt(target),
        'Content-Length': String(data.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
}
