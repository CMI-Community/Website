import { useEffect, useRef, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { X, Check, Globe2, MessagesSquare } from 'lucide-react'
import { names, type Platform } from './studio'
export type Panel = '文稿' | '素材' | '版本'
export type Popup =
  | 'library'
  | 'workspace'
  | 'import'
  | 'source'
  | 'cover'
  | 'export'
  | 'newAsset'
  | 'integration'
  | 'new'
  | 'save'
  | 'link'
  | 'clip'
  | 'variant'
  | 'ai'
  | 'route'
  | null
export function Dialog({
  title,
  close,
  children,
  large = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  large?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={large ? 'large' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <section className="frame">
        <header>
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="关闭">
            <X />
          </button>
        </header>
        {children}
      </section>
      <Toaster duration={2500} richColors position="bottom-center" />
    </dialog>
  )
}
export function Icon({
  label,
  active,
  action,
  children,
  disabled = false,
}: {
  label: string
  active?: boolean
  action: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={'icon ' + (active ? 'chosen' : '')}
      title={label}
      aria-label={label}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
    >
      {children}
    </button>
  )
}
export function Brand({ id }: { id: Platform }) {
  return (
    <span className={'channel-logo ' + id} aria-hidden>
      {id === 'wechat' ? (
        <MessagesSquare />
      ) : id === 'xhs' ? (
        '小红书'
      ) : id === 'blog' ? (
        <Globe2 />
      ) : (
        <svg viewBox="0 0 20 20" fill="currentColor">
          <path d="M3 2H17V4H3ZM3 6H17V8H3ZM3 10H17V19L10 15L3 19Z" />
        </svg>
      )}
    </span>
  )
}
export function ChannelToggle({ id, on, toggle }: { id: Platform; on: boolean; toggle: () => void }) {
  return (
    <button className="channel" onClick={toggle} aria-pressed={on}>
      <Brand id={id} />
      {names[id]}
      <span className={'check ' + (on ? 'on' : '')}>{on && <Check />}</span>
    </button>
  )
}
export function Dot({ state }: { state: string }) {
  return <span className="dot" data-state={state} />
}
