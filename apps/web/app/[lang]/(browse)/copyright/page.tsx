import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { messagesFor, resolveLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = resolveLocale((await params).lang);
  const messages = messagesFor(locale);
  return pageMeta({
    title: messages.copyrightNotice,
    heading: messages.copyrightNotice,
    description: messages.copyrightNotice,
    path: '/copyright',
    locale,
  });
}

export default async function CopyrightPage({ params }: PageProps) {
  return <LegalPage locale={resolveLocale((await params).lang)} kind="copyright" />;
}
