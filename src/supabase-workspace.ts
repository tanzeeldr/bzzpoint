import type { Research } from "./research-data"
import type { SupabaseSession } from "./supabase-auth"

const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "")
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const temporaryPaths = new WeakMap<File, string>()

function config() {
  if (!url || !anonKey) throw new Error("Supabase is not configured for this deployment.")
  return { url, anonKey }
}
function headers(session: SupabaseSession, extra: Record<string,string> = {}) {
  const { anonKey } = config()
  return { apikey: anonKey, Authorization: `Bearer ${session.access_token}`, ...extra }
}
async function responseError(response: Response, fallback: string) {
  const body = await response.json().catch(() => ({}))
  throw new Error(body.message || body.error_description || body.error || fallback)
}

export async function loadWorkspace(session: SupabaseSession): Promise<Research | null> {
  const { url } = config()
  const response = await fetch(`${url}/rest/v1/workspace_snapshots?select=payload&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`, {
    headers: headers(session, { Accept: "application/vnd.pgrst.object+json" }),
  })
  if (response.status === 406 || response.status === 404) return null
  if (!response.ok) await responseError(response, "Could not load your cloud workspace.")
  const row = await response.json() as { payload?: Research }
  if (!row.payload || !Array.isArray(row.payload.projects) || !Array.isArray(row.payload.companies)) {
    throw new Error("The saved workspace has an unsupported format.")
  }
  return row.payload
}

export async function saveWorkspace(session: SupabaseSession, research: Research): Promise<void> {
  const { url } = config()
  const response = await fetch(`${url}/rest/v1/workspace_snapshots`, {
    method: "POST",
    headers: headers(session, {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify({ user_id: session.user.id, payload: research, schema_version: 1 }),
  })
  if (!response.ok) await responseError(response, "Could not save your cloud workspace.")
}

async function removeStoragePath(session: SupabaseSession, path: string) {
  const { url } = config()
  const response = await fetch(`${url}/storage/v1/object/temporary-reports`, {
    method: "DELETE",
    headers: headers(session, { "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: [path] }),
  })
  if (!response.ok) await responseError(response, "The temporary PDF could not be deleted.")
}

async function deleteLedgerPath(session: SupabaseSession, path: string) {
  const { url } = config()
  const response = await fetch(`${url}/rest/v1/temporary_report_uploads?storage_path=eq.${encodeURIComponent(path)}`, {
    method: "DELETE", headers: headers(session, { Prefer: "return=minimal" }),
  })
  if (!response.ok) await responseError(response, "The temporary PDF ledger could not be updated.")
}

export async function uploadTemporaryReport(session: SupabaseSession, file: File): Promise<void> {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Only PDF reports can be uploaded.")
  if (file.size <= 0 || file.size > 50 * 1024 * 1024) throw new Error("PDF files must be smaller than 50 MB.")
  const { url } = config()
  const path = `${session.user.id}/${crypto.randomUUID()}.pdf`
  const response = await fetch(`${url}/storage/v1/object/temporary-reports/${path}`, {
    method: "POST",
    headers: headers(session, { "Content-Type": "application/pdf", "x-upsert": "false" }),
    body: file,
  })
  if (!response.ok) await responseError(response, "The temporary PDF upload failed.")
  const ledger = await fetch(`${url}/rest/v1/temporary_report_uploads`, {
    method: "POST",
    headers: headers(session, { "Content-Type": "application/json", Prefer: "return=minimal" }),
    body: JSON.stringify({ user_id: session.user.id, storage_path: path, original_filename: file.name }),
  })
  if (!ledger.ok) {
    await removeStoragePath(session, path).catch(() => undefined)
    await responseError(ledger, "The upload ledger could not be created.")
  }
  temporaryPaths.set(file, path)
}

export async function deleteTemporaryReport(session: SupabaseSession, file: File): Promise<void> {
  const path = temporaryPaths.get(file)
  if (!path) return
  await removeStoragePath(session, path)
  await deleteLedgerPath(session, path)
  temporaryPaths.delete(file)
}

export async function cleanupExpiredTemporaryReports(session: SupabaseSession): Promise<number> {
  const { url } = config()
  const expiry = encodeURIComponent(new Date().toISOString())
  const response = await fetch(`${url}/rest/v1/temporary_report_uploads?select=storage_path&user_id=eq.${encodeURIComponent(session.user.id)}&deleted_at=is.null&expires_at=lt.${expiry}`, {
    headers: headers(session),
  })
  if (!response.ok) await responseError(response, "Could not check for expired temporary PDFs.")
  const rows = await response.json() as { storage_path: string }[]
  for (const row of rows) {
    await removeStoragePath(session, row.storage_path)
    await deleteLedgerPath(session, row.storage_path)
  }
  return rows.length
}

export async function uploadAndResume(session: SupabaseSession, files: File[], resume: (files: File[]) => void) {
  const uploaded: File[] = []
  try {
    for (const file of files) {
      await uploadTemporaryReport(session, file)
      uploaded.push(file)
    }
    resume(files)
  } catch (error) {
    await Promise.allSettled(uploaded.map(file => deleteTemporaryReport(session, file)))
    throw error
  }
}

export async function cleanupTemporaryReports(session: SupabaseSession, files: File[]) {
  const results = await Promise.allSettled(files.map(file => deleteTemporaryReport(session, file)))
  const failed = results.filter(result => result.status === "rejected")
  if (failed.length) throw new Error("Some temporary PDFs could not be removed from cloud storage. Retry cleanup before considering the upload complete.")
}
