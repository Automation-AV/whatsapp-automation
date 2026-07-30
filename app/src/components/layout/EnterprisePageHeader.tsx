import { ReactNode } from "react";

interface Props {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export default function EnterprisePageHeader({
  eyebrow,
  title,
  description,
  actions,
}: Props) {
  return (
    <header className="ava-glass-strong ava-card-highlight mb-10 overflow-hidden rounded-[32px] p-8 sm:p-10">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div>
          {eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-[0.30em] text-ava-primary">
              {eyebrow}
            </p>
          )}

          <h1 className="mt-3 text-5xl font-bold text-ava-text">{title}</h1>

          {description && (
            <p className="mt-5 max-w-3xl text-lg leading-8 text-ava-textSecondary">
              {description}
            </p>
          )}
        </div>

        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </header>
  );
}
