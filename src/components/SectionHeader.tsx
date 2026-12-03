import type { ReactNode } from "react";

export function SectionHeader({ eyebrow, title, description, icon, actions }: {
  eyebrow: string;
  title: string;
  description: string;
  icon: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="section-header">
      <div className="section-header-main">
        <div className="section-icon" aria-hidden="true">{icon}</div>
        <div className="min-w-0">
          <div className="section-eyebrow">{eyebrow}</div>
          <h2 className="section-title">{title}</h2>
          <p className="section-description">{description}</p>
        </div>
      </div>
      {actions ? <div className="section-header-actions">{actions}</div> : null}
    </header>
  );
}
