import { useEffect, useId, useRef, useState } from "react"
import type { KeyboardEvent as ReactKeyboardEvent } from "react"

export type SelectOption = { value: string; label: string }
type SelectProps = {
  value: string | number
  onChange: (value: string) => void
  options: SelectOption[]
  className?: string
  placeholder?: string
  name?: string
  required?: boolean
  disabled?: boolean
  "aria-label"?: string
}

export function Select({ value, onChange, options, className = "", placeholder = "Select an option", name, required, disabled, "aria-label": ariaLabel }: SelectProps) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const selected = options.find(option => option.value === String(value))
  const enabledOptions = options
  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    const closeEscape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus() } }
    document.addEventListener("pointerdown", closeOutside)
    document.addEventListener("keydown", closeEscape)
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", closeEscape) }
  }, [open])
  function choose(option: SelectOption) { onChange(option.value); setOpen(false); trigger.current?.focus() }
  function handleKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      if (!open) { setActive(Math.max(0, options.findIndex(option => option.value === String(value)))); setOpen(true); return }
      if (event.key === "ArrowDown") setActive(index => Math.min(enabledOptions.length - 1, index + 1))
      else if (event.key === "ArrowUp") setActive(index => Math.max(0, index - 1))
      else if (enabledOptions[active]) choose(enabledOptions[active])
    } else if (event.key === "Home" && open) { event.preventDefault(); setActive(0) }
    else if (event.key === "End" && open) { event.preventDefault(); setActive(enabledOptions.length - 1) }
    else if (open && event.key.length === 1 && /[a-z0-9 ]/i.test(event.key)) { const next = enabledOptions.findIndex(option => option.label.toLowerCase().startsWith(event.key.toLowerCase())); if (next >= 0) setActive(next) }
  }
  return <div ref={root} className="relative min-w-0">
    {name && <input type="hidden" name={name} value={String(value)} />}
    <button ref={trigger} type="button" disabled={disabled} aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-required={required || undefined} aria-activedescendant={open ? `${id}-option-${active}` : undefined} onKeyDown={handleKey} onClick={() => { setOpen(current => !current); setActive(Math.max(0, options.findIndex(option => option.value === String(value)))) }} className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] border border-[#c6bad5] bg-white px-3 py-2 text-left text-sm text-ink shadow-[0_1px_2px_#211a300a] transition-colors hover:border-[#a995c8] focus-visible:border-brand focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#6940d022] disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted ${className}`}>
      <span className={selected ? "truncate" : "truncate text-muted"}>{selected?.label ?? placeholder}</span>
      <svg aria-hidden="true" viewBox="0 0 20 20" className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m5 7.5 5 5 5-5"/></svg>
    </button>
    {open && <div id={id} role="listbox" aria-label={ariaLabel ?? placeholder} className="absolute z-50 mt-1 max-h-64 w-full min-w-0 overflow-y-auto rounded-xl border border-[#ddd4e8] bg-white p-1 shadow-[0_12px_32px_#211a3020]">
      {options.map((option, index) => <button id={`${id}-option-${index}`} key={option.value} type="button" role="option" aria-selected={option.value === String(value)} tabIndex={-1} onMouseEnter={() => setActive(index)} onClick={() => choose(option)} className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${option.value === String(value) ? "bg-[#eee8ff] font-semibold text-[#5226ab]" : active === index ? "bg-[#f7f5fa] text-ink" : "text-ink"}`}>
        <span className="min-w-0 truncate">{option.label}</span>{option.value === String(value) && <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2"><path d="m4 10 4 4 8-8"/></svg>}
      </button>)}
    </div>}
  </div>
}
