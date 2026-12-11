'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps, MouseEvent } from 'react';

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

export function TransitionLink({ onClick, href, ...props }: ComponentProps<typeof Link>) {
  const router = useRouter();
  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (
      event.defaultPrevented
      || event.button !== 0
      || event.metaKey
      || event.ctrlKey
      || event.shiftKey
      || event.altKey
      || props.target === '_blank'
      || typeof href !== 'string'
    ) {
      return;
    }
    const start = (document as ViewTransitionDocument).startViewTransition;
    if (!start) {
      return;
    }
    event.preventDefault();
    start.call(document, () => router.push(href));
  }
  return <Link href={href} onClick={navigate} {...props} />;
}
