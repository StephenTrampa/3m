/** Google Identity Services token flow; access token is kept in memory only. */
const scopes = [
  "https://www.googleapis.com/auth/gmail.compose",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/drive.file",
].join(" ")
type TokenResponse = { access_token?: string; expires_in?: number; scope?: string; error?: string }
type GoogleWindow = Window & { google?: { accounts: { oauth2: {
  initTokenClient: (config: { client_id: string; scope: string; callback: (response: TokenResponse) => void; error_callback: () => void }) => { requestAccessToken: (options: { prompt: string }) => void }
} } } }
let auth: { token: string; expires: number; email: string } | null = null
let loading: Promise<void> | null = null
export const invoiceRecipient = "fakturace@3menergy.cz"
export function clearGoogleSession() { auth = null }
function loadGoogle() {
  if ((window as GoogleWindow).google?.accounts.oauth2) return Promise.resolve()
  if (!loading) loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "https://accounts.google.com/gsi/client"
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => { loading = null; script.remove(); reject(new Error("Google přihlášení nelze načíst.")) }
    document.head.append(script)
  })
  return loading
}
export function googleConfigured() {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID || localStorage.getItem("invoice-google-client-id"))
}
export async function connectGoogle() {
  if (auth && auth.expires > Date.now() + 60_000) return auth
  let clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || localStorage.getItem("invoice-google-client-id")
  if (!clientId) {
    clientId = window.prompt("Pro propojení Gmailu a Disku vlož OAuth ID webové aplikace z Google Cloud (končí .apps.googleusercontent.com).")?.trim() || ""
    if (!clientId || !/^[\w.-]+\.apps\.googleusercontent\.com$/.test(clientId)) throw new Error("Google OAuth klient není nastaven. Nejdřív je nutné povolit Gmail a Drive API v Google Cloud.")
    localStorage.setItem("invoice-google-client-id", clientId)
  }
  await loadGoogle()
  const token = await new Promise<TokenResponse>((resolve, reject) => {
    const oauth = (window as GoogleWindow).google?.accounts.oauth2
    if (!oauth) return reject(new Error("Google přihlášení není dostupné."))
    oauth.initTokenClient({ client_id: clientId, scope: scopes, callback: resolve, error_callback: () => reject(new Error("Přihlášení Google bylo přerušeno.")) }).requestAccessToken({ prompt: "select_account" })
  })
  if (!token.access_token || token.error || !scopes.split(" ").every(scope => token.scope?.split(" ").includes(scope))) throw new Error("Google neposkytl všechna potřebná oprávnění.")
  const profile = await request<{ emailAddress: string }>(token.access_token, "https://gmail.googleapis.com/gmail/v1/users/me/profile")
  auth = { token: token.access_token, expires: Date.now() + (token.expires_in || 3600) * 1000, email: profile.emailAddress }
  return auth
}
export function currentGoogleSession() { return auth && auth.expires > Date.now() + 30_000 ? auth : null }
async function request<T>(token: string, url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...init?.headers } })
  if (!res.ok) throw new Error(`Google API: ${res.status}. Zkontroluj připojení a oprávnění.`)
  return res.json() as Promise<T>
}
const json = (body: unknown, method = "POST") => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
function bytesBase64(bytes: Uint8Array) {
  let binary = ""
  for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(binary)
}
const encoded = (text: string) => bytesBase64(new TextEncoder().encode(text))
const wrap = (text: string) => text.match(/.{1,76}/g)?.join("\r\n") || ""
export async function invoiceMime(pdf: Blob, fileName: string, subject: string, key: string) {
  const boundary = "invoice_" + crypto.randomUUID()
  const safeName = fileName.replace(/[^\x20-\x7e]|["\\\r\n]/g, "_")
  const text = [
    `To: ${invoiceRecipient}`, `Subject: =?UTF-8?B?${encoded(subject)}?=`, `Message-ID: <${key}>`,
    "MIME-Version: 1.0", `Content-Type: multipart/mixed; boundary="${boundary}"`, "",
    `--${boundary}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "",
    wrap(encoded("Dobrý den,\n\nv příloze zasílám fakturu.\n\nDěkuji.")), "",
    `--${boundary}`, 'Content-Type: application/pdf', "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`, "",
    wrap(bytesBase64(new Uint8Array(await pdf.arrayBuffer()))), "", `--${boundary}--`, ""
  ].join("\r\n")
  return encoded(text).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")
}
const drive = "https://www.googleapis.com/drive/v3/files"
const gmail = "https://gmail.googleapis.com/gmail/v1/users/me"
const quote = (s: string) => s.replace(/\\/g,"\\\\").replace(/'/g,"\\'")
type DriveFile = { id: string; name: string; webViewLink?: string }
async function listDrive(token: string, q: string) {
  return (await request<{ files: DriveFile[] }>(token, `${drive}?${new URLSearchParams({ q: "trashed = false and " + q, fields: "files(id,name,webViewLink)", pageSize: "100" })}`)).files
}
async function folder(token: string, name: string, parent: string) {
  const found = await listDrive(token, `name = '${quote(name)}' and mimeType = 'application/vnd.google-apps.folder' and '${quote(parent)}' in parents`)
  return found[0]?.id || (await request<DriveFile>(token, drive, json({ name, mimeType: "application/vnd.google-apps.folder", parents: [parent] }))).id
}
export async function archiveInvoice(token: string, id: string, date: string, fileName: string, pdf: Blob, existingId?: string | null) {
  const [year, month] = date.split("-")
  const months = ["Leden","Únor","Březen","Duben","Květen","Červen","Červenec","Srpen","Září","Říjen","Listopad","Prosinec"]
  const root = await folder(token, "Faktury", "root")
  const yearId = await folder(token, year, root)
  const parent = await folder(token, `${month} – ${months[Number(month)-1]}`, yearId)
  const found = await listDrive(token, `appProperties has { key='invoiceId' and value='${quote(id)}' } and '${quote(parent)}' in parents`)
  const fileId = found[0]?.id || existingId || null
  const boundary = "pdf_" + crypto.randomUUID()
  const metadata = { name: fileName, mimeType: "application/pdf", appProperties: { invoiceId: id }, ...(!fileId ? { parents: [parent] } : {}) }
  const body = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`, pdf, `\r\n--${boundary}--\r\n`])
  return request<DriveFile>(token, `https://www.googleapis.com/upload/drive/v3/files${fileId ? "/" + encodeURIComponent(fileId) : ""}?uploadType=multipart&fields=id,name,webViewLink`, { method: fileId ? "PATCH" : "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body })
}
export async function createGmailDraft(token: string, raw: string, existingId?: string | null) {
  // Update only the tracked draft; never send it automatically.
  return request<{id: string; message: { id: string } }>(token, `${gmail}/drafts${existingId ? "/" + encodeURIComponent(existingId) : ""}`, json({ message: { raw } }, existingId ? "PUT" : "POST"))
}
type MessagePart = { filename?: string; mimeType?: string; body?: { attachmentId?: string; data?: string }; parts?: MessagePart[] }
function pdfParts(part: MessagePart): MessagePart[] {
  return [ ...(part.mimeType === "application/pdf" && part.filename ? [part] : []), ...(part.parts || []).flatMap(pdfParts) ]
}
function decodeBase64Url(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")), c=>c.charCodeAt(0))
}
export async function findSentInvoice(token: string, key: string, expectedName: string) {
  const results = await request<{ messages?: { id: string }[] }>(token, `${gmail}/messages?${new URLSearchParams({ q: `in:sent to:${invoiceRecipient} rfc822msgid:${key}`, maxResults: "5" })}`)
  for (const result of results.messages || []) {
    const msg = await request<{ internalDate: string; labelIds: string[]; payload: MessagePart }>(token, `${gmail}/messages/${result.id}?format=full`)
    if (!msg.labelIds.includes("SENT")) continue
    const part = pdfParts(msg.payload).find(p=>p.filename === expectedName)
    if (!part?.body) continue
    const data = part.body.data || (part.body.attachmentId ? (await request<{data: string}>(token,`${gmail}/messages/${result.id}/attachments/${encodeURIComponent(part.body.attachmentId)}`)).data : "")
    if (!data) continue
    return { sentAt: new Date(Number(msg.internalDate)).toISOString(), pdf: new Blob([decodeBase64Url(data)], { type:"application/pdf" }) }
  }
  return null
}
export function gmailDraftUrl(email: string, id?: string) {
  return `https://mail.google.com/mail/u/0/?authuser=${encodeURIComponent(email)}#drafts${id ? "/" + encodeURIComponent(id) : ""}`
}
