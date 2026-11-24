import type { ReactNode } from "react";

interface PortalHeroProps {
  title: string;
  eyebrow: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PortalHero({ title, eyebrow, description, actions }: PortalHeroProps) {
  return (
    <header className="portal-hero">
      <div className="portal-hero-content">
        <p className="portal-hero-context">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="portal-hero-description">{description}</p>}
        {actions && <div className="portal-hero-actions">{actions}</div>}
      </div>
    </header>
  );
}
