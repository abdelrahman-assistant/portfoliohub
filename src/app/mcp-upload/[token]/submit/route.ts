import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { saveUpload, MAX_IMAGE_BYTES } from '@/lib/local-media'

export const dynamic = 'force-dynamic'

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const UPLOAD_CAP = Math.min(8 * 1024 * 1024, MAX_IMAGE_BYTES)

function matchesMagic(buf: Buffer, mime: string): boolean {
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  if (mime === 'image/png') return buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (mime === 'image/webp') return buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP'
  if (mime === 'image/gif') return buf.slice(0, 4).toString() === 'GIF8'
  return false
}

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status })
}

/** One-time image upload landing for MCP customers: the AI creates a link
 *  with create_upload_link, the customer opens it and picks a file, and the
 *  bytes go straight to disk storage. Only the served path is kept. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const link = await prisma.mcpUploadLink.findUnique({ where: { token } }).catch(() => null)
  if (!link || link.usedAt || link.expiresAt <= new Date()) return fail(410, 'This link expired or was already used')

  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return fail(400, 'No file was sent')
  if (!IMAGE_MIMES.includes(file.type)) return fail(415, 'Only JPEG, PNG, WebP or GIF images are allowed')
  if (file.size <= 0) return fail(400, 'The file is empty')
  if (file.size > UPLOAD_CAP) return fail(413, 'Image is larger than 8 MB')

  const buffer = Buffer.from(await file.arrayBuffer())
  if (!matchesMagic(buffer, file.type)) return fail(415, 'The file is not really that image type')

  const saved = await saveUpload(link.userId, file).catch(() => null)
  if (!saved) return fail(500, 'The upload could not be saved')

  await prisma.mcpUploadLink.update({ where: { id: link.id }, data: { usedAt: new Date() } }).catch(() => {})
  await prisma.mediaFile
    .create({
      data: {
        userId: link.userId,
        fileType: 'image',
        mimeType: saved.mimeType,
        filename: file.name || saved.name,
        storedName: saved.name,
        path: `${link.userId}/${saved.name}`,
        publicUrl: saved.url,
        storageProvider: 'local',
        visibility: 'public',
        uploadStatus: 'complete',
        size: saved.bytes,
        purpose: 'portfolio',
      },
    })
    .catch(() => {})

  return NextResponse.json({ ok: true, url: saved.url })
}
