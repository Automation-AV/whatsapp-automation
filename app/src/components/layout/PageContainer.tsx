import { ReactNode } from 'react'

interface PageContainerProps {
  children: ReactNode
  className?: string
}

export default function PageContainer({
  children,
  className = '',
}: PageContainerProps) {
  return (
    <div
      className={[
        'mx-auto w-full max-w-[1520px] space-y-8',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  )
}
