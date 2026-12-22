import { createRoot } from "react-dom/client"
import { useState } from "react"
import { SavedInvoicesCard } from "../../src/App"
import { ReorderableSections } from "../../src/components/reorderable-sections"
import { CollapsibleSection } from "../../src/components/collapsible-section"
import type { InvoiceSummary } from "../../src/lib/invoice-repository"
import "../../src/index.css"
const base: InvoiceSummary = {
  id:"", invoice_number:"", customer_name:"Firma", contact_name:"",contact_email:"",contact_phone:"",
  issue_date:"2026-01-01",due_date:"2099-01-01",project_title:"",project_subtitle:"",
  status:"draft",paid_at:null,total_amount:100,exported_at:null,export_count:0,last_reminded_at:null,updated_at:"",
  hidden_at:null,sent_at:null,google_drive_file_id:null,gmail_draft_id:null,gmail_message_key:null,google_account:null,crm_job_id:null,crm_start_date:null,crm_planned_work:null,crm_import_source:null
}
export function Fixture() {
  const [invoices,setInvoices]=useState<InvoiceSummary[]>([
    {...base,id:"1",invoice_number:"001",project_title:"Alfa",customer_name:"Zákazník Alfa",crm_job_id:"test-job",crm_start_date:"2026-01-01",crm_planned_work:"Plán test",crm_import_source:"email"},
    {...base,id:"2",invoice_number:"002",project_title:"Beta",status:"paid",total_amount:300},
    {...base,id:"3",invoice_number:"003",project_title:"Gama",status:"issued",due_date:"2000-01-01",total_amount:200},
    {...base,id:"4",invoice_number:"004",project_title:"Delta",exported_at:"2026-01-01T10:00:00Z",total_amount:400},
    {...base,id:"5",invoice_number:"005",project_title:"Epsilon",status:"issued",total_amount:500},
  ])
  return <main className="mx-auto w-full max-w-[1500px] min-w-0 p-3 sm:p-4 md:p-6"><ReorderableSections storageKey="fixture-panels" items={[{id:"fixture",label:"Přehled",content:<CollapsibleSection storageKey="fixture-panel" title="Přehled" panel>Test</CollapsibleSection>},{id:"invoices",label:"Uložené faktury",content:<SavedInvoicesCard invoices={invoices} supplierName="Test" isLoading={false}
    onHide={(id,hide)=>setInvoices(items=>items.map(i=>i.id===id?{...i,hidden_at:hide?"2026-01-01T00:00:00Z":null}:i))}
    onDelete={()=>{throw new Error("Mazání není součástí tohoto testu")}} onLoad={()=>{}} onDuplicate={()=>{}} onMarkSent={()=>{}} onTogglePaid={()=>{}} />}]}/></main>
}
createRoot(document.getElementById("root")!).render(<Fixture/>)
