import { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  strong?: boolean;
}

export default function Card({
  children,
  className = "",
  interactive = true,
  strong = false,
}: CardProps) {
  return (
    <article
      className={[
        "ava-card-highlight",
        strong ? "ava-glass-strong" : "ava-glass",
        interactive ? "ava-glass-interactive" : "",
        "rounded-3xl",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="relative z-[1]">{children}</div>
    </article>
  );
}
