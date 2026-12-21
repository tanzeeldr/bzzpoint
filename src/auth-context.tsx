import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import { getSession, signIn, signOut, signUp } from "./supabase-auth"
import { cleanupExpiredTemporaryReports, cleanupTemporaryReports, uploadAndResume } from "./supabase-workspace"
import type { SupabaseSession } from "./supabase-auth"
import { Select } from "./select"

type AuthContextValue = {
  session: SupabaseSession | null
  loading: boolean
  requireFiles: (files: File[], resume: (files: File[]) => void) => void
  closeAuth: () => void
  logout: () => Promise<void>
  cleanupFiles: (files: File[]) => Promise<void>
  workspaceLoaded: () => void
}
const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SupabaseSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [authOpen, setAuthOpen] = useState(false)
  const [mode, setMode] = useState<"signup" | "signin">("signup")
  const [pending, setPending] = useState<{ files: File[]; resume: (files: File[]) => void } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirmationMessage, setConfirmationMessage] = useState("")
  const [countryCode, setCountryCode] = useState("PK")
  const [workspaceReady, setWorkspaceReady] = useState(false)
  const processingPending = useRef(false)
  useEffect(() => { getSession().then(async active => { setSession(active); if (active) await cleanupExpiredTemporaryReports(active).catch(reason => console.warn("Temporary PDF cleanup deferred:", reason)) }).finally(() => setLoading(false)) }, [])
  useEffect(() => { if (session && workspaceReady && pending && !processingPending.current) { processingPending.current = true; void uploadAndResume(session, pending.files, pending.resume).then(() => setPending(null)).catch(reason => { setError(reason instanceof Error ? reason.message : "PDF upload failed."); setAuthOpen(true) }).finally(() => { processingPending.current = false }) } }, [session, workspaceReady, pending])
  const value = useMemo<AuthContextValue>(() => ({
    session, loading,
    requireFiles(files, resume) {
      setPending({ files, resume });
      setError("");
      if (!session) {
        setMode("signup");
        setAuthOpen(true);
      }
    },
    closeAuth() { setAuthOpen(false); setPending(null); setError("") },
    async logout() { await signOut(); setSession(null) },
    async cleanupFiles(files) { const active = await getSession(); if (!active) throw new Error("Your session expired before temporary PDF cleanup."); await cleanupTemporaryReports(active, files) },
    workspaceLoaded() { setWorkspaceReady(true) },
  }), [session, loading])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError("")
    const data = new FormData(event.currentTarget)
    try {
      if (mode === "signup") {
        const result = await signUp({ fullName: String(data.get("fullName") ?? ""), email: String(data.get("email") ?? ""), password: String(data.get("password") ?? ""), countryCode: String(data.get("countryCode") ?? "") })
        if (result.confirmationRequired || !result.session) {
          setConfirmationMessage("Your account has been created. Check your inbox for the verification link, then sign in here to continue. Keep this tab open if you have selected PDF reports.")
          setMode("signin")
          return
        }
        setWorkspaceReady(false); setSession(result.session); setAuthOpen(false)
      } else {
        const next = await signIn(String(data.get("email") ?? ""), String(data.get("password") ?? ""))
        setWorkspaceReady(false); setSession(next); setAuthOpen(false)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to authenticate.")
    } finally { setBusy(false) }
  }
  return <AuthContext.Provider value={value}>
    {children}
    {authOpen && <div role="presentation" className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-[#160f20]/70 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="auth-title" className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-brand">BizPoint account</p><h2 id="auth-title" className="mt-1 text-xl font-bold">{mode === "signup" ? "Create your research account" : "Sign in to BizPoint"}</h2><p className="mt-1 text-sm text-muted">{pending?.files.length ?? 0} PDF report(s) will be kept ready while you complete this step.</p></div><button type="button" className="min-h-10 px-2 text-muted" onClick={() => value.closeAuth()} aria-label="Close">✕</button></div>
        <div className="mb-4 flex gap-2"><button type="button" className={`rounded-lg px-3 py-2 text-sm font-semibold ${mode === "signup" ? "bg-tint text-brand-deep" : "bg-canvas text-muted"}`} onClick={() => { setMode("signup"); setError(""); setConfirmationMessage("") }}>Create account</button><button type="button" className={`rounded-lg px-3 py-2 text-sm font-semibold ${mode === "signin" ? "bg-tint text-brand-deep" : "bg-canvas text-muted"}`} onClick={() => { setMode("signin"); setError(""); setConfirmationMessage("") }}>Sign in</button></div>
        {confirmationMessage && <p role="status" className="mb-3 rounded-lg border border-[#d8c9f2] bg-[#f7f3ff] p-3 text-sm text-brand-deep">{confirmationMessage}</p>}
        <form className="grid gap-3" onSubmit={submit}>
          {mode === "signup" && <><label className="grid gap-1 text-sm font-semibold">Full name<input required name="fullName" autoComplete="name" className="min-h-11 rounded-lg border border-line px-3 font-normal"/></label><label className="grid gap-1 text-sm font-semibold">Country<Select required name="countryCode" value={countryCode} onChange={setCountryCode} className="min-h-11 rounded-lg border border-line px-3 font-normal" options={[{value:"PK",label:"Pakistan"},{value:"AE",label:"United Arab Emirates"},{value:"US",label:"United States"},{value:"GB",label:"United Kingdom"},{value:"SA",label:"Saudi Arabia"},{value:"QA",label:"Qatar"}]}/></label></>}
          <label className="grid gap-1 text-sm font-semibold">Email<input required type="email" name="email" autoComplete="email" className="min-h-11 rounded-lg border border-line px-3 font-normal"/></label>
          <label className="grid gap-1 text-sm font-semibold">Password<input required type="password" name="password" minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} className="min-h-11 rounded-lg border border-line px-3 font-normal"/>{mode === "signup" && <span className="text-xs font-normal text-muted">At least 8 characters.</span>}</label>
          {error && <p role="alert" className="rounded-lg bg-[#fff5e4] p-3 text-sm text-[#68410d]">{error}</p>}
          <button disabled={busy} className="mt-1 min-h-11 rounded-lg bg-brand px-4 font-semibold text-white disabled:opacity-60">{busy ? "Please wait…" : mode === "signup" ? "Create account and continue" : "Sign in and continue"}</button>
        </form>
        <p className="mt-3 text-xs leading-relaxed text-muted">Your selected PDF files remain in this browser tab during registration. Do not close or refresh this tab before the upload step resumes.</p>
      </section>
    </div>}
  </AuthContext.Provider>
}

export function useProgressiveAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useProgressiveAuth must be used inside AuthProvider")
  return context
}
