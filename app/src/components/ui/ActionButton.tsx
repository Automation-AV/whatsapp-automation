import { ButtonHTMLAttributes, ReactNode } from "react";

type ActionButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: ReactNode;
  variant?: ActionButtonVariant;
  loading?: boolean;
}

const variantClasses: Record<ActionButtonVariant, string> = {
  primary: "ava-button-primary",
  secondary: "ava-button-secondary",
  ghost: "ava-button-ghost",
  danger: "ava-button-danger",
};

function LoadingSpinner() {
  return (
    <span
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
      aria-hidden="true"
    />
  );
}

export default function ActionButton({
  icon,
  children,
  variant = "secondary",
  loading = false,
  disabled,
  className = "",
  type = "button",
  ...props
}: ActionButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      {...props}
      type={type}
      disabled={isDisabled}
      aria-busy={loading}
      className={["ava-button", variantClasses[variant], className]
        .filter(Boolean)
        .join(" ")}
    >
      {loading ? <LoadingSpinner /> : icon}

      <span>{children}</span>
    </button>
  );
}
