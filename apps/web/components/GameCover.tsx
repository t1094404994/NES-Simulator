'use client';

import { useEffect, useState, type CSSProperties } from 'react';

export function GameCover({
  src,
  title,
  className = 'cover',
  transitionName,
}: {
  src?: string | null;
  title: string;
  className?: string;
  transitionName?: string;
}) {
  const [failed, setFailed] = useState(!src);
  useEffect(() => setFailed(!src), [src]);
  const style = transitionName ? { viewTransitionName: transitionName } as CSSProperties : undefined;

  if (failed || !src) {
    return (
      <span className={`${className} cover-fallback`} style={style} role="img" aria-label={title}>
        <span aria-hidden="true">NES</span>
        <strong>{title}</strong>
      </span>
    );
  }

  return (
    <img
      className={className}
      style={style}
      src={src}
      alt={title}
      onError={() => setFailed(true)}
    />
  );
}
