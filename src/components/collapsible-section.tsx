import { useId, useState, type ReactNode } from "react"
import { ChevronDownIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { SectionDragHandle } from "@/components/reorderable-sections"

/** Each panel keeps its own open/closed state; nothing is removed from the list. */
export function CollapsibleSection({
  storageKey,
  title,
  icon,
  summary,
  description,
  className,
  panel = false,
  children,
}: {
  storageKey: string
  title: string
  icon?: ReactNode
  summary?: ReactNode
  description?: string
  className?: string
  panel?: boolean
  children: ReactNode
}) {
  const id = useId()
  const key = `invoice-fold:${storageKey}`
  const [expanded, setExpanded] = useState(() => {
    try { return localStorage.getItem(key) !== "closed" } catch { return true }
  })
  const toggle = () => {
    const next = !expanded
    setExpanded(next)
    try { localStorage.setItem(key, next ? "open" : "closed") } catch { /* Storage is optional. */ }
  }
  const Header = panel ? "h2" : "h3"
  const contents = (
    <>
      <div className="invoice-fold-header">
        <SectionDragHandle />
        <Header className="min-w-0 flex-1">
        <button
          type="button"
          className="invoice-fold-heading"
          aria-expanded={expanded}
          aria-controls={id}
          data-testid={`fold-${storageKey}`}
          onClick={toggle}
        >
          <span className="invoice-fold-main">
            <span className="invoice-fold-title">
              {icon}
              <span>{title}</span>
            </span>
            {summary && <span className="invoice-fold-summary">{summary}</span>}
          </span>
          <ChevronDownIcon aria-hidden="true" className={cn("size-5 shrink-0 transition-transform", !expanded && "-rotate-90")} />
        </button>
        </Header>
      </div>
      <div id={id} hidden={!expanded} className="invoice-fold-body">
        {description && <p className="invoice-fold-description">{description}</p>}
        {children}
      </div>
    </>
  )
  if (panel) {
    return <Card className={cn("app-panel invoice-fold-panel min-w-0 gap-0 py-0", className)}>{contents}</Card>
  }
  return <section className={cn("invoice-fold-section min-w-0 rounded-xl border", className)}>{contents}</section>
}
