import type { ReactNode } from "react";

export function PageHeader({ title, intro, actions, back }: { title: string; intro?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="page-header">
      {back && <p className="back-link">{back}</p>}
      <div className="row wrap">
        <h1>{title}</h1>
        {actions && <div className="header-actions">{actions}</div>}
      </div>
      {intro && <p className="muted lead">{intro}</p>}
    </div>
  );
}
