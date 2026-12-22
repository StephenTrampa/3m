import test from "node:test"
import assert from "node:assert/strict"
import { invoiceMime, archiveInvoice, createGmailDraft } from "../src/lib/google-invoice.ts"
test("MIME contains recipient, Czech subject, and original PDF bytes",async()=>{
  const pdf=new Blob(["%PDF-1.4\nTEST"],{type:"application/pdf"})
  const raw=await invoiceMime(pdf,"Faktura-Židlík.pdf","Faktura Židlík","test@example.invalid")
  const mail=Buffer.from(raw,"base64url").toString("utf8")
  assert.match(mail,/To: fakturace@3menergy\.cz/)
  assert.match(mail,/Message-ID: <test@example.invalid>/)
  assert.match(mail,/Content-Type: application\/pdf/)
  assert.ok(mail.includes(Buffer.from(await pdf.arrayBuffer()).toString("base64")))
  assert.ok(mail.includes("Faktura-%C5%BDidl%C3%ADk.pdf"))
})
test("Drive archive uses existing file, draft creation never sends",async()=>{
  const calls=[]
  const original=globalThis.fetch
  globalThis.fetch=async (url,options)=>{
    calls.push({url:String(url),method:options?.method||"GET"})
    if(String(url).includes("upload/drive")) return Response.json({id:"same-id"})
    if(String(url).includes("/drafts"))return Response.json({id:"draft-id",message:{id:"msg"}})
    if(String(url).includes("appProperties"))return Response.json({files:[{id:"same-id"}]})
    return Response.json({files:[{id:"folder-id"}]})
  }
  try{
    await archiveInvoice("test","invoice-id","2026-12-22","file.pdf",new Blob(["PDF"]))
    await createGmailDraft("test","raw","draft-id")
    assert.ok(calls.some(c=>c.method==="PATCH"&&c.url.includes("/same-id?")))
    assert.ok(calls.some(c=>c.method==="PUT"&&c.url.endsWith("/drafts/draft-id")))
    assert.ok(!calls.some(c=>c.url.includes("/send")))
  }finally{globalThis.fetch=original}
})
