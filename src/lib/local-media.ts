/**
 * Local disk media storage — replaces Supabase Storage / Cloudinary for
 * portfolio images. Files live under MEDIA_ROOT (env MEDIA_DIR, default
 * <cwd>/uploads) which is a mounted volume in production, so uploads survive
 * container rebuilds. Public URLs are served by /api/media/<userId>/<name>.
 */
import path from 'path'
import fs from 'fs/promises'
import { randomUUID } from 'crypto'

export const MEDIA_ROOT = process.env.MEDIA_DIR || path.join(process.cwd(), 'uploads')
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024

export const IMAGE_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
}

const EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
}

export function mimeForExt(file: string): string {
  return EXT_MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
}

export function userDir(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9-]/g, '')
}

export function publicUrlFor(userId: string, name: string): string {
  return `/api/media/${userDir(userId)}/${name}`
}

export interface SavedUpload {
  name: string
  url: string
  bytes: number
  mimeType: string
}

export async function saveUpload(userId: string, file: File): Promise<SavedUpload> {
  const ext = IMAGE_EXT[file.type]
  if (!ext) throw new Error('UNSUPPORTED_TYPE')
  if (file.size <= 0) throw new Error('EMPTY_FILE')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('TOO_LARGE')

  const dir = path.join(MEDIA_ROOT, userDir(userId))
  await fs.mkdir(dir, { recursive: true })

  const base = (file.name || 'image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'image'
  const name = `${Date.now()}-${base}-${randomUUID().slice(0, 8)}${ext}`
  const original = Buffer.from(await file.arrayBuffer())

  // Phone photos arrive at several MB. Re-encoding JPEG/PNG to WebP (max
  // 1600px) cuts portfolio page weight a lot; other formats are stored as-is
  // and the original is kept whenever the WebP would not be smaller.
  let buffer = original
  let outName = name
  let outMime = file.type
  if (file.type === 'image/jpeg' || file.type === 'image/png') {
    try {
      const { default: sharp } = await import('sharp')
      const converted = await sharp(original)
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 4 })
        .toBuffer()
      if (converted.byteLength > 0 && converted.byteLength < original.byteLength) {
        buffer = converted
        outName = `${name.slice(0, -ext.length)}.webp`
        outMime = 'image/webp'
      }
    } catch (err) {
      console.error('[media] webp conversion failed, storing original:', err)
    }
  }

  await fs.writeFile(path.join(dir, outName), buffer)

  return { name: outName, url: publicUrlFor(userId, outName), bytes: buffer.byteLength, mimeType: outMime }
}

export interface StoredMedia {
  name: string
  url: string
  bytes: number
  createdAt: string
}

export async function listUploads(userId: string): Promise<StoredMedia[]> {
  const dir = path.join(MEDIA_ROOT, userDir(userId))
  let names: string[] = []
  try {
    names = await fs.readdir(dir)
  } catch {
    return []
  }
  const rows = await Promise.all(
    names
      .filter((n) => !n.startsWith('.'))
      .map(async (n) => {
        try {
          const st = await fs.stat(path.join(dir, n))
          if (!st.isFile()) return null
          return { name: n, url: publicUrlFor(userId, n), bytes: st.size, createdAt: st.mtime.toISOString() }
        } catch {
          return null
        }
      }),
  )
  return (rows.filter(Boolean) as StoredMedia[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Resolve URL segments to an absolute file path, refusing traversal. */
export function resolveMediaPath(segments: string[]): string | null {
  if (!segments || segments.length < 2) return null
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || seg.includes('/') || seg.includes('\\')) return null
  }
  const target = path.resolve(MEDIA_ROOT, ...segments)
  const root = path.resolve(MEDIA_ROOT)
  if (!target.startsWith(root + path.sep)) return null
  return target
}
