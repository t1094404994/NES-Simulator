'use client';

import { Text } from '@radix-ui/themes';
import { useI18n } from '@/app/providers';

export function Loading({ label }: { label?: string }) {
  const { m } = useI18n();
  return (
    <div className="loading-screen">
      <div className="loading-mark" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <Text color="gray">{label ?? m.loading}</Text>
    </div>
  );
}
