/** Generate a downloadable A4 PDF from the same paginated preview the user checks. */
export async function createInvoicePdf(container: HTMLElement): Promise<Blob> {
  if (container.dataset.pagination !== "ready") {
    throw new Error("Stránky faktury ještě nejsou připravené.")
  }
  const pages = Array.from(container.querySelectorAll<HTMLElement>(":scope > article.invoice-sheet"))
  if (!pages.length) throw new Error("Faktura nemá žádné stránky.")
  await document.fonts.ready
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ])
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true })
  for (const [index, page] of pages.entries()) {
    await Promise.all(Array.from(page.querySelectorAll("img")).map((image) => image.decode()))
    const canvas = await html2canvas(page, {
      scale: 2.5,
      backgroundColor: "#ffffff",
      logging: false,
      onclone: (cloned) => {
        for (const element of cloned.querySelectorAll<HTMLElement>(".invoice-stage, .invoice-preview-overlay")) {
          element.style.overflow = "visible"
          element.style.height = "auto"
        }
        for (const sheet of cloned.querySelectorAll<HTMLElement>(".invoice-sheet")) {
          sheet.style.boxShadow = "none"
        }
      },
    })
    if (!canvas.width || !canvas.height) throw new Error("Nepodařilo se vykreslit stránku faktury.")
    if (index) pdf.addPage("a4", "portrait")
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297, undefined, "FAST")
    canvas.width = canvas.height = 0
  }
  return pdf.output("blob")
}
