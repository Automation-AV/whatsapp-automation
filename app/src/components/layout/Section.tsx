import { ReactNode } from 'react'

interface SectionProps {
  title?: string
  children: ReactNode
  className?: string
}

export default function Section({
  title,
  children,
  className = '',
}: SectionProps) {
  return (
    <section className={['space-y-4', className].join(' ')}>
      {title && (
        <h2 className="text-lg font-semibold text-ava-text">
          {title}
        </h2>
      )}

      {children}
    </section>
  )
}
