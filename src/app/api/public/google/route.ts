import { getGoogleConfig } from '@/lib/google-auth'

// Tells the login/register pages whether to show "Continue with Google".
export async function GET() {
  const cfg = await getGoogleConfig()
  return Response.json({ enabled: cfg.ready })
}
