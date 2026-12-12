import { useEffect, useRef, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null),
    latest = useRef(onClose)
  latest.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement
    const target =
      ref.current?.querySelector<HTMLElement>('[data-autofocus]') ||
      ref.current?.querySelector<HTMLElement>(
        'input:not([type=checkbox]),button',
      )
    target?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        latest.current()
      }
      if (e.key === 'Tab') {
        const nodes = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input:not(:disabled),select,textarea,[tabindex="0"]',
          ) || [],
        ).filter((n) => n.getClientRects().length)
        const first = nodes[0],
          last = nodes.at(-1)
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        }
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      prev?.focus()
    }
  }, [])
  return (
    <motion.div
      className="backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={'modal ' + (wide ? 'wide' : '')}
        initial={{ opacity: 0, y: 12, scale: 0.982 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 410, damping: 33 }}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <button
            className="icon-btn"
            onClick={onClose}
            aria-label="Close panel"
          >
            <X size={17} />
          </button>
        </header>
        {children}
      </motion.div>
    </motion.div>
  )
}
export function Keys({ shortcut }: { shortcut: string }) {
  return (
    <span className="keys">
      {shortcut.split('+').map((k) => (
        <kbd key={k}>
          {k === 'Control' ? 'Ctrl' : k === 'Super' ? 'Win' : k}
        </kbd>
      ))}
    </span>
  )
}
export function Switch({
  value,
  onChange,
  label,
}: {
  value: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={value}
      className={'switch ' + (value ? 'on' : '')}
      onClick={onChange}
    >
      <span />
    </button>
  )
}
export function ShortcutInput({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (v: string) => void
  label: string
}) {
  return (
    <input
      aria-label={label}
      title="Press your shortcut, or type it, for example Control+Alt+O"
      value={value}
      placeholder="Press a shortcut"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (
          ['Control', 'Alt', 'Shift', 'Meta', 'Tab', 'Escape'].includes(e.key)
        )
          return
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault()
          onChange('')
          return
        }
        if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) return
        e.preventDefault()
        const key = e.code === 'Space' ? 'Space' : e.key.toUpperCase()
        if (!/^(Space|[A-Z0-9]|F[0-9]{1,2})$/.test(key)) return
        onChange(
          [
            e.ctrlKey && 'Control',
            e.altKey && 'Alt',
            e.shiftKey && 'Shift',
            e.metaKey && 'Super',
            key,
          ]
            .filter(Boolean)
            .join('+'),
        )
      }}
    />
  )
}
