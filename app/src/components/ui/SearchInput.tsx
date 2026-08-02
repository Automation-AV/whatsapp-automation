import { InputHTMLAttributes } from 'react'

interface SearchInputProps
  extends InputHTMLAttributes<HTMLInputElement> {}

export default function SearchInput({
  className = '',
  ...props
}: SearchInputProps) {
  return (
    <div className="relative">

      <svg
        className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ava-textMuted"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <circle
          cx="11"
          cy="11"
          r="7"
        />

        <path d="m20 20-4-4" />
      </svg>

      <input
        {...props}
        className={[
          'w-full rounded-xl',
          'border border-ava-border',
          'bg-ava-surface',
          'py-3 pl-11 pr-4',
          'text-ava-text',
          'placeholder:text-ava-textMuted',
          'focus:border-cyan-400',
          'focus:outline-none',
          'focus:ring-2',
          'focus:ring-cyan-400/20',
          className,
        ].join(' ')}
      />

    </div>
  )
}
