'use client';

import type { CSSProperties, ReactNode, Ref } from 'react';
import { useI18n } from '@/app/providers';
import { localePath } from '@/lib/i18n';
import { GameCover } from './GameCover';
import { SharePage } from './SharePage';
import { TransitionLink } from './TransitionLink';
import { VirtualPad, type PadButton } from './VirtualPad';

function IconBack() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="15" cy="7" r="1.6" fill="currentColor" />
      <circle cx="9" cy="12" r="1.6" fill="currentColor" />
      <circle cx="16" cy="17" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function PlayShell({
  title,
  shareUrl,
  coverUrl,
  stageRef,
  stageStyle,
  stage,
  onButton,
  touchPlayers = 1,
  onMenu,
  menu,
  coverTransitionName,
  starting = false,
}: {
  title: string;
  shareUrl: string;
  coverUrl?: string | null;
  stageRef?: Ref<HTMLDivElement>;
  stageStyle?: CSSProperties;
  stage?: ReactNode;
  onButton?: (button: PadButton, pressed: boolean, player: 1 | 2) => void;
  touchPlayers?: 1 | 2;
  onMenu?: () => void;
  menu?: ReactNode;
  coverTransitionName?: string;
  starting?: boolean;
}) {
  const { locale, m } = useI18n();
  return (
    <div className={`emulator${starting ? ' is-starting' : ''}`}>
      <div className="play-top">
        <TransitionLink href={localePath(locale, '/')} className="play-icon-btn" aria-label={m.backAria}>
          <IconBack />
        </TransitionLink>
        <h1 className="play-title">{title}</h1>
        <SharePage url={shareUrl} title={title} variant="icon" align="end" />
        <button type="button" className="play-icon-btn" aria-label={m.settingsAria} onClick={onMenu} disabled={!onMenu}>
          <IconSettings />
        </button>
      </div>
      <div className={touchPlayers === 2 ? 'play-layout two-player' : 'play-layout'}>
        <div className="stage-fit">
          <div ref={stageRef} className="stage" style={stageStyle}>
            {stage ?? (
              <div className="stage-skeleton" aria-label={m.loading}>
                <span />
                <span />
                <span />
              </div>
            )}
            {coverUrl ? (
              <GameCover
                className="stage-cover"
                src={coverUrl}
                title={title}
                transitionName={coverTransitionName}
              />
            ) : null}
          </div>
        </div>
        <VirtualPad onButton={(button, pressed) => onButton?.(button, pressed, 1)} />
        {touchPlayers === 2 ? (
          <VirtualPad slot="p2" onButton={(button, pressed) => onButton?.(button, pressed, 2)} />
        ) : null}
      </div>
      {menu}
    </div>
  );
}
