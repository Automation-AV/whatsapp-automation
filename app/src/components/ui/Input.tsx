import { InputHTMLAttributes } from 'react'

interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export default function Input({
  label,
  error,
  className = '',
  ...props
}: InputProps) {
  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-sm font-medium text-ava-textSecondary">
          {label}
        </label>
      )}

      <input
        {...props}
        className={[
          'w-full rounded-xl',
          'border border-ava-border',
          'bg-ava-surface',
          'px-4 py-3',
          'text-ava-text',
          'placeholder:text-ava-textMuted',
          'transition',
          'focus:border-cyan-400',
          'focus:outline-none',
          'focus:ring-2',
          'focus:ring-cyan-400/20',
          className,
        ].join(' ')}
      />

      {error && (
        <p className="text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}
