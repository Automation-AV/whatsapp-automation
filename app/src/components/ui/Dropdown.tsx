import { ReactNode } from 'react'

interface DropdownProps {
  open: boolean
  children: ReactNode
}

export default function Dropdown({
  open,
  children,
}: DropdownProps) {
  if (!open) {
    return null
  }

  return (
    <div
      className="
        absolute
        right-0
        top-full
        mt-2
        w-64
        overflow-hidden
        rounded-2xl
        border
        border-ava-border
        bg-ava-surface
        shadow-2xl
        z-50
      "
    >
      {children}
    </div>
  )
}
