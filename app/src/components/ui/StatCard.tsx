import { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: ReactNode;
  change?: string;
  icon?: ReactNode;
  delay?: 0 | 1 | 2 | 3 | 4;
}

const delayClasses = {
  0: "",
  1: "ava-enter-delay-1",
  2: "ava-enter-delay-2",
  3: "ava-enter-delay-3",
  4: "ava-enter-delay-4",
};

export default function StatCard({
  title,
  value,
  change,
  icon,
  delay = 0,
}: StatCardProps) {
  return (
    <article
      className={[
        "ava-glass",
        "ava-glass-interactive",
        "ava-card-highlight",
        "ava-enter",
        delayClasses[delay],
        "group relative overflow-hidden",
        "rounded-3xl p-6",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className={[
          "pointer-events-none",
          "absolute -right-12 -top-12",
          "h-36 w-36 rounded-full",
          "bg-ava-primary/10 blur-3xl",
          "transition-all duration-700",
          "group-hover:scale-125",
          "group-hover:bg-ava-primary/20",
        ].join(" ")}
      />

      <div
        className={[
          "pointer-events-none",
          "absolute -bottom-16 -left-14",
          "h-28 w-28 rounded-full",
          "bg-ava-secondary/5 blur-3xl",
          "transition-all duration-700",
          "group-hover:bg-ava-secondary/10",
        ].join(" ")}
      />

      <div className="relative z-[1] flex items-start justify-between gap-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ava-textMuted">
            {title}
          </p>

          <div className="ava-kpi-value mt-4 text-4xl font-bold tracking-[-0.04em]">
            {value}
          </div>

          {change && (
            <p className="mt-3 text-sm font-semibold text-ava-primary">
              {change}
            </p>
          )}
        </div>

        {icon && (
          <div className="ava-icon-surface flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-ava-primary transition-transform duration-300 group-hover:scale-105">
            {icon}
          </div>
        )}
      </div>
    </article>
  );
}
