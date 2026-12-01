import { prisma } from '@/lib/prisma'
import { UploadForm } from './UploadForm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Upload image | PortfolioHub' }

export default async function McpUploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const link = await prisma.mcpUploadLink.findUnique({ where: { token } }).catch(() => null)
  const valid = !!link && !link.usedAt && link.expiresAt > new Date()

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-10" dir="rtl">
      <h1 className="text-xl font-bold">ارفع الصورة | Upload your image</h1>
      {valid ? (
        <>
          <p className="mt-2 text-sm text-gray-600">
            اختار الصورة من جهازك وهتتحفظ في حسابك على طول. الرابط ده يشتغل مرة واحدة ويخلص بعد ٣٠ دقيقة.
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Pick the image from your device and it lands in your Portfolio Hub account. This link works once and expires in 30 minutes.
          </p>
          <UploadForm token={token} />
        </>
      ) : (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          الرابط ده خلص أو اتستخدم قبل كده. اطلب لينك جديد من الشات.
          <br />
          This link expired or was already used. Ask the AI chat for a new one.
        </p>
      )}
    </main>
  )
}
