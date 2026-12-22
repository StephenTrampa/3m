import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { InvoiceDocument } from "../../src/components/invoice-document"
import { createInvoicePdf } from "../../src/lib/invoice-pdf"
import type { InvoiceDraft } from "../../src/lib/invoice"
import type { SupplierSettings } from "../../src/lib/supplier-settings"
import "../../src/index.css"

const root = createRoot(document.getElementById("root")!)
window.addEventListener("invoice:test", (event) => {
  const props = (
    event as CustomEvent<{
      draft: InvoiceDraft
      supplierSettings: SupplierSettings
      total: number
      qrDataUrl: string
    }>
  ).detail
  root.render(
    <StrictMode>
      <div className="app-cockpit">
        <header>Ovládání aplikace se nesmí tisknout</header>
        <section className="invoice-preview-overlay fixed inset-0 flex flex-col bg-background">
          <div className="no-print">Ovládání náhledu se nesmí tisknout</div>
          <div className="invoice-stage invoice-preview-stage">
            <InvoiceDocument {...props} />
          </div>
        </section>
      </div>
    </StrictMode>
  )
})
document.documentElement.dataset.fixtureReady = "true"

window.addEventListener("invoice:download", async () => {
  const blob = await createInvoicePdf(document.getElementById("invoice-print")!)
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "test-invoice.pdf"
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
})
