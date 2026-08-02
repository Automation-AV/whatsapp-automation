import { ButtonHTMLAttributes } from 'react'

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
}

export default function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'ava-button-primary',
    secondary: 'ava-button-secondary',
    danger: 'ava-button-danger',
    ghost: 'ava-button-ghost',
  }

  return (
    <button
      {...props}
      className={[
        'ava-button',
        variants[variant],
        className,
      ].join(' ')}
    >
      {children}
    </button>
  )
}
