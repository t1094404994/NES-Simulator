import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { messagesFor, resolveLocale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const locale = resolveLocale((await params).lang);
  const messages = messagesFor(locale);
  return pageMeta({
    title: messages.terms,
    heading: messages.terms,
    description: messages.terms,
    path: '/terms',
    locale,
  });
}

export default async function TermsPage({ params }: PageProps) {
  return <LegalPage locale={resolveLocale((await params).lang)} kind="terms" />;
}
