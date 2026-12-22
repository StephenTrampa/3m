import {
  createContext, useContext, useEffect, useRef, useState,
  type KeyboardEvent, type PointerEvent, type ReactNode,
} from "react"
import { GripVerticalIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { moveSection, normalizeSectionOrder, type DropSide } from "@/lib/section-order"

type SectionItem = { id: string; label: string; content: ReactNode; hidden?: boolean }
type DropTarget = { id: string; side: DropSide }
type Drag = { id: string; pointerId: number; startY: number; y: number; active: boolean; target: DropTarget | null }
type Handle = {
  label: string
  dragging: boolean
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerMove: (event: PointerEvent<HTMLButtonElement>) => void
  onPointerUp: (event: PointerEvent<HTMLButtonElement>) => void
  onCancel: (event: PointerEvent<HTMLButtonElement>) => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}
const HandleContext = createContext<Handle | null>(null)

export function SectionDragHandle() {
  const handle = useContext(HandleContext)
  if (!handle) return null
  return (
    <button
      type="button"
      className="invoice-drag-handle"
      data-drag-handle
      title={`Přetáhni oddíl ${handle.label} nebo použij šipky nahoru a dolů`}
      aria-label={`Přesunout oddíl ${handle.label}`}
      aria-description="Přetáhni nebo použij šipky nahoru a dolů."
      data-dragging={handle.dragging || undefined}
      onPointerDown={handle.onPointerDown}
      onPointerMove={handle.onPointerMove}
      onPointerUp={handle.onPointerUp}
      onPointerCancel={handle.onCancel}
      onLostPointerCapture={handle.onCancel}
      onKeyDown={handle.onKeyDown}
    >
      <GripVerticalIcon aria-hidden="true" className="size-5" />
    </button>
  )
}

/** Independent pointer/touch and keyboard reorder list. No invoice data is altered. */
export function ReorderableSections({storageKey, items, className}: {
  storageKey: string
  items: SectionItem[]
  className?: string
}) {
  const key = `invoice-section-order:${storageKey}`
  const [saved, setSaved] = useState<unknown>(() => {
    try { return JSON.parse(localStorage.getItem(key) || "[]") } catch { return [] }
  })
  const ids = items.map(item=>item.id)
  const order = normalizeSectionOrder(saved, ids)
  const ordered = order.map(id=>items.find(item=>item.id===id)!).filter(item=>!item.hidden)
  const visibleIds = ordered.map(item=>item.id)
  const nodes = useRef(new Map<string, HTMLDivElement>())
  const drag = useRef<Drag | null>(null)
  const animation = useRef<number | null>(null)
  const [dragView, setDragView] = useState<{id:string; target:DropTarget | null} | null>(null)
  const [announcement,setAnnouncement] = useState("")

  useEffect(()=>{
    try { localStorage.setItem(key,JSON.stringify(saved)) } catch { /* Optional display preference. */ }
  },[key,saved])
  useEffect(()=>()=>{ if(animation.current!==null) cancelAnimationFrame(animation.current) },[])

  function updateTarget() {
    const current = drag.current
    if (!current?.active) return
    const others = visibleIds.filter(id=>id!==current.id)
    let target: DropTarget | null = null
    for (const id of others) {
      const rect=nodes.current.get(id)?.getBoundingClientRect()
      if (!rect) continue
      if (current.y < rect.top+rect.height/2) {
        target={id,side:"before"}
        break
      }
      target={id,side:"after"}
    }
    const previous=current.target
    current.target=target
    if (previous?.id!==target?.id || previous?.side!==target?.side)
      setDragView({id:current.id,target})
  }

  function tick() {
    const current=drag.current
    if (!current?.active) { animation.current=null; return }
    // Scroll the page while keeping the pointer captured by the handle, including on touch.
    const edge=80
    const height=window.innerHeight
    const speed=current.y<edge ? -Math.ceil((edge-current.y)/5) :
      current.y>height-edge ? Math.ceil((current.y-height+edge)/5) : 0
    if (speed) window.scrollBy(0, Math.max(-28,Math.min(28,speed)))
    updateTarget()
    animation.current=requestAnimationFrame(tick)
  }

  function reorder(source:string,target:DropTarget) {
    const next=moveSection(order,source,target.id,target.side)
    if (next.every((id,i)=>id===order[i])) return
    setSaved(next)
    const label=items.find(item=>item.id===source)?.label || source
    const newVisible=next.filter(id=>visibleIds.includes(id))
    setAnnouncement(`${label}: pozice ${newVisible.indexOf(source)+1} z ${newVisible.length}.`)
  }

  function finish(commit:boolean) {
    const current=drag.current
    if (commit && current?.active) {
      updateTarget()
      if (current.target) reorder(current.id,current.target)
    }
    drag.current=null
    if (animation.current!==null) cancelAnimationFrame(animation.current)
    animation.current=null
    setDragView(null)
  }

  function handleFor(item:SectionItem):Handle|null {
    if (visibleIds.length < 2) return null
    return {
      label:item.label,
      dragging:dragView?.id===item.id,
      onPointerDown(event) {
        if (!event.isPrimary || (event.pointerType==="mouse" && event.button!==0)) return
        event.stopPropagation()
        event.currentTarget.focus({preventScroll:true})
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current={id:item.id,pointerId:event.pointerId,startY:event.clientY,y:event.clientY,active:false,target:null}
      },
      onPointerMove(event) {
        const current=drag.current
        if (!current || current.pointerId!==event.pointerId || current.id!==item.id) return
        current.y=event.clientY
        if (!current.active && Math.abs(current.y-current.startY)>=5) {
          current.active=true
          setDragView({id:item.id,target:null})
          animation.current=requestAnimationFrame(tick)
        }
        if (current.active) {
          event.preventDefault()
          updateTarget()
        }
      },
      onPointerUp(event) {
        const current=drag.current
        if (!current || current.pointerId!==event.pointerId || current.id!==item.id) return
        current.y=event.clientY
        finish(true)
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
      },
      onCancel(event) {
        if (drag.current?.pointerId===event.pointerId) finish(false)
      },
      onKeyDown(event) {
        if(event.key==="Escape" && drag.current) { event.preventDefault(); finish(false); return }
        if(event.key!=="ArrowUp" && event.key!=="ArrowDown" && event.key!=="Home" && event.key!=="End") return
        event.preventDefault()
        event.stopPropagation()
        const index=visibleIds.indexOf(item.id)
        const targetIndex=event.key==="Home" ? 0 : event.key==="End" ? visibleIds.length-1 :
          index+(event.key==="ArrowUp" ? -1 : 1)
        if(targetIndex>=0 && targetIndex<visibleIds.length && targetIndex!==index)
          reorder(item.id,{id:visibleIds[targetIndex],side:targetIndex<index?"before":"after"})
      },
    }
  }

  return (
    <div className={cn("invoice-reorder-list grid min-w-0 gap-3",className)} data-reorder-list={storageKey}>
      {ordered.map(item=>(
        <div
          key={item.id}
          ref={node=>{ if(node) nodes.current.set(item.id,node); else nodes.current.delete(item.id) }}
          data-reorder-item={item.id}
          data-dragging={dragView?.id===item.id || undefined}
          data-drop={dragView?.target?.id===item.id ? dragView.target.side : undefined}
          className="invoice-reorder-item relative min-w-0"
        >
          <HandleContext.Provider value={handleFor(item)}>{item.content}</HandleContext.Provider>
        </div>
      ))}
      <span className="sr-only" aria-live="polite">{announcement}</span>
    </div>
  )
}
