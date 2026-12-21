type SupabaseSession = {
  access_token: string
  refresh_token: string
  expires_at?: number
  expires_in?: number
  token_type: string
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> }
}

type AuthResponse = { access_token?: string; refresh_token?: string; expires_in?: number; token_type?: string; user?: SupabaseSession["user"]; error?: string; error_description?: string }

const storageKey = "bizpoint-supabase-auth-v1"
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "")
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

function configuration() {
  if (!supabaseUrl || !anonKey) throw new Error("BizPoint authentication is not configured. Check the Supabase URL and anon key in the deployment environment.")
  return { url: supabaseUrl, key: anonKey }
}

function readSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw ? JSON.parse(raw) as SupabaseSession : null
  } catch {
    return null
  }
}

function saveSession(session: SupabaseSession | null) {
  if (session) localStorage.setItem(storageKey, JSON.stringify(session))
  else localStorage.removeItem(storageKey)
}

async function authRequest(path: string, body?: unknown, token?: string): Promise<AuthResponse> {
  const { url, key } = configuration()
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  })
  const result = await response.json().catch(() => ({})) as AuthResponse
  if (!response.ok) throw new Error(result.error_description || result.error || "Authentication request failed.")
  return result
}

function toSession(result: AuthResponse): SupabaseSession {
  if (!result.access_token || !result.refresh_token || !result.user) {
    throw new Error("Supabase did not return a signed-in session. Check whether email confirmation is disabled for this project.")
  }
  return {
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    expires_in: result.expires_in,
    expires_at: Math.floor(Date.now() / 1000) + (result.expires_in ?? 3600),
    token_type: result.token_type ?? "bearer",
    user: result.user,
  }
}

export async function signUp(input: { fullName: string; email: string; password: string; countryCode: string }): Promise<{ session: SupabaseSession | null; confirmationRequired: boolean }> {
  const result = await authRequest("signup", {
    email: input.email.trim(),
    password: input.password,
    data: { full_name: input.fullName.trim(), country_code: input.countryCode.toUpperCase() },
  })
  if (!result.access_token || !result.refresh_token) {
    if (!result.user) throw new Error("Supabase did not return an account. Please try again.")
    return { session: null, confirmationRequired: true }
  }
  const session = toSession(result)
  saveSession(session)
  return { session, confirmationRequired: false }
}

export async function signIn(email: string, password: string) {
  const result = await authRequest("token?grant_type=password", { email: email.trim(), password })
  const session = toSession(result)
  saveSession(session)
  return session
}

export async function getSession(): Promise<SupabaseSession | null> {
  const current = readSession()
  if (!current) return null
  if ((current.expires_at ?? 0) > Math.floor(Date.now() / 1000) + 60) return current
  try {
    const refreshed = await authRequest("token?grant_type=refresh_token", { refresh_token: current.refresh_token })
    const session = toSession(refreshed)
    saveSession(session)
    return session
  } catch {
    saveSession(null)
    return null
  }
}

export async function signOut() {
  const current = await getSession()
  if (current) {
    const { url, key } = configuration()
    await fetch(`${url}/auth/v1/logout`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${current.access_token}` },
    })
  }
  saveSession(null)
}

export type { SupabaseSession }
