import { useToast } from "@/hooks/use-toast"
import { AnimatePresence, motion } from "framer-motion"
import { useEffect } from "react"

const AUTO_DISMISS_MS = 5000

function ToastItem({ id, title, description, variant, dismiss }: {
  id: string
  title?: React.ReactNode
  description?: React.ReactNode
  variant?: string
  dismiss: (id: string) => void
}) {
  useEffect(() => {
    const t = setTimeout(() => dismiss(id), AUTO_DISMISS_MS)
    return () => clearTimeout(t)
  }, [id, dismiss])

  return (
    <motion.div
      key={id}
      initial={{ opacity: 0, x: 40, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, scale: 0.95 }}
      transition={{ duration: 0.18 }}
      className="pointer-events-auto rounded-xl border shadow-2xl px-4 py-3.5 flex items-start gap-3 w-[340px]"
      style={{
        background: variant === 'destructive' ? 'rgba(25,6,6,0.98)' : 'rgba(10,13,22,0.98)',
        borderColor: variant === 'destructive' ? 'rgba(239,68,68,0.45)' : 'rgba(255,255,255,0.13)',
        backdropFilter: 'blur(16px)',
        boxShadow: variant === 'destructive'
          ? '0 4px 24px rgba(239,68,68,0.2), 0 8px 40px rgba(0,0,0,0.6)'
          : '0 4px 24px rgba(0,0,0,0.5)',
      }}
    >
      <span className="text-lg leading-none shrink-0 mt-0.5">
        {variant === 'destructive' ? '⚠️' : 'ℹ️'}
      </span>
      <div className="flex-1 min-w-0">
        {title && (
          <div
            className="text-sm font-bold leading-snug"
            style={{ color: variant === 'destructive' ? '#fca5a5' : 'rgba(255,255,255,0.9)' }}
          >
            {title}
          </div>
        )}
        {description && (
          <div className="text-xs mt-0.5 leading-relaxed" style={{ color: 'rgba(255,255,255,0.45)' }}>
            {description}
          </div>
        )}
      </div>
      <button
        onClick={() => dismiss(id)}
        className="shrink-0 mt-0.5 w-5 h-5 flex items-center justify-center rounded transition-colors hover:bg-white/10"
        style={{ color: 'rgba(255,255,255,0.35)' }}
        aria-label="Close"
      >
        ✕
      </button>
    </motion.div>
  )
}

export function Toaster() {
  const { toasts, dismiss } = useToast()

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.filter(t => t.open !== false).map(({ id, title, description, variant }) => (
          <ToastItem
            key={id}
            id={id}
            title={title}
            description={description}
            variant={variant}
            dismiss={dismiss}
          />
        ))}
      </AnimatePresence>
    </div>
  )
}
