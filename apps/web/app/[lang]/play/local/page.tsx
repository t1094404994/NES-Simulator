'use client';

import { Button, Flex, Heading, Text } from '@radix-ui/themes';
import { useRouter } from 'next/navigation';
import { useRef, useState, type DragEvent } from 'react';
import { Emulator } from '@/components/Emulator';
import { LanguageSwitch } from '@/components/SiteHeader';
import { SharePage } from '@/components/SharePage';
import { TransitionLink } from '@/components/TransitionLink';
import { useI18n } from '@/app/providers';
import { localePath } from '@/lib/i18n';
import { absoluteUrl } from '@/lib/seo';
import { errorHref, readRomError } from '@/lib/rom';

export default function LocalPlayPage() {
  const router = useRouter();
  const { locale, m } = useI18n();
  const shareUrl = absoluteUrl(locale, '/play/local');
  const [rom, setRom] = useState<ArrayBuffer | null>(null);
  const [title, setTitle] = useState(m.localRom);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) {
      return;
    }
    setError('');
    try {
      const buffer = await file.arrayBuffer();
      const problem = readRomError(buffer);
      if (problem) {
        router.push(errorHref(locale, problem));
        return;
      }
      setTitle(file.name.replace(/\.nes$/i, ''));
      setRom(buffer);
    } catch {
      setError(m.readFileFailed);
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void onFile(event.dataTransfer.files?.[0]);
  }

  if (rom) {
    return (
      <Emulator
        rom={rom}
        title={title}
        shareUrl={shareUrl}
        onError={(message) => router.replace(errorHref(locale, message))}
      />
    );
  }

  return (
    <main className="page-shell local-page">
      <Flex className="local-head" justify="end" align="center" gap="3">
        <SharePage url={shareUrl} title={m.localRom} align="end" />
        <LanguageSwitch />
        <Button asChild variant="soft" color="gray">
          <TransitionLink href={localePath(locale, '/')}>{m.back}</TransitionLink>
        </Button>
      </Flex>
      <section className="local-intro">
        <span className="eyebrow">{m.localPrivacy}</span>
        <Heading size="8" as="h1">{m.localRom}</Heading>
        <Text size="4" color="gray">{m.fileStaysLocal}</Text>
      </section>
      <div
        className={`rom-dropzone${dragging ? ' is-dragging' : ''}`}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setDragging(false);
          }
        }}
        onDrop={onDrop}
      >
        <button type="button" className="dropzone-action" onClick={() => fileInputRef.current?.click()}>
          <span className="cartridge-icon" aria-hidden="true">
            <i />
            <b>NES</b>
          </span>
          <strong>{m.dropNesFile}</strong>
          <span>{m.dropNesHint}</span>
          <small>{m.localPrivacy}</small>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".nes,.NES,application/octet-stream"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void onFile(file);
          }}
        />
      </div>
      {error ? <Text className="local-error" color="red">{error}</Text> : null}
    </main>
  );
}
