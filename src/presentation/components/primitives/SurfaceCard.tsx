import { ReactNode } from 'react';

export interface SurfaceCardProps {
  readonly title?: string;
  readonly children: ReactNode;
  readonly className?: string;
}

export function SurfaceCard({ title, children, className }: SurfaceCardProps) {
  return (
    <section className={className}>
      {title && <h3>{title}</h3>}
      <div>{children}</div>
    </section>
  );
}
