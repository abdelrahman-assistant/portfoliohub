import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { listUploads, saveUpload, MAX_IMAGE_BYTES } from '@/lib/local-media'
import { getStorageUsage } from '@/lib/storage-quota'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/media — the signed-in user's own image library (local disk).
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (user.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const files = await listUploads(user.id)
  return NextResponse.json({ ok: true, files })
}

// POST /api/media — multipart upload (field: file). Stores on the server disk
// and records the file so storage accounting can see it.
export async function POST(req: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (user.isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data' }, { status: 400 })
  }

  const file = form.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'No file' }, { status: 400 })

  // Enforce the plan storage quota before writing anything to disk.
  try {
    const usage = await getStorageUsage(user.id)
    if (usage.usedBytes + usage.reservedBytes + file.size > usage.limitBytes) {
      return NextResponse.json(
        { error: 'Storage quota exceeded for your plan', code: 'QUOTA_EXCEEDED', limitBytes: usage.limitBytes, usedBytes: usage.usedBytes },
        { status: 413 },
      )
    }
  } catch (quotaErr) {
    console.error('[api/media] quota check failed', quotaErr)
    return NextResponse.json({ error: 'Could not verify storage quota' }, { status: 500 })
  }

  try {
    const saved = await saveUpload(user.id, file)
    try {
      await prisma.mediaFile.create({
        data: {
          userId: user.id,
          fileType: 'image',
          mimeType: saved.mimeType,
          filename: file.name || saved.name,
          storedName: saved.name,
          path: `${user.id}/${saved.name}`,
          publicUrl: saved.url,
          storageProvider: 'local',
          visibility: 'public',
          uploadStatus: 'complete',
          size: saved.bytes,
          purpose: 'portfolio',
        },
      })
    } catch (dbErr) {
      // The file is on disk and usable even if accounting fails.
      console.error('[api/media] accounting failed', dbErr)
    }
    return NextResponse.json({ ok: true, ...saved })
  } catch (err) {
    const code = err instanceof Error ? err.message : ''
    if (code === 'UNSUPPORTED_TYPE') {
      return NextResponse.json({ error: 'Only JPEG, PNG, WebP, GIF or AVIF images' }, { status: 415 })
    }
    if (code === 'TOO_LARGE') {
      return NextResponse.json({ error: `Image must be under ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)}MB` }, { status: 413 })
    }
    console.error('[api/media] upload failed', err)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}
