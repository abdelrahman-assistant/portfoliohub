'use client'

import { useState } from 'react'

export function UploadForm({ token }: { token: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.querySelector<HTMLInputElement>('input[type=file]')
    if (!input?.files?.length) return
    setState('busy')
    setMessage('')
    try {
      const body = new FormData()
      body.append('file', input.files[0])
      const res = await fetch(`/mcp-upload/${token}/submit`, { method: 'POST', body })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'Upload failed')
      setState('done')
    } catch (err) {
      setState('error')
      setMessage(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  if (state === 'done') {
    return (
      <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
        تمام، الصورة اترفعت. ارجع للشات وقول للذكاء الاصطناعي يكمل.
        <br />
        Done, the image is in your account. Go back to the chat and tell the AI to continue.
      </p>
    )
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      <input
        type="file"
        name="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        required
        className="block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-white"
      />
      {state === 'error' && <p className="text-sm text-red-600">{message}</p>}
      <button
        type="submit"
        disabled={state === 'busy'}
        className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {state === 'busy' ? '...جارٍ الرفع | Uploading' : 'ارفع | Upload'}
      </button>
    </form>
  )
}
