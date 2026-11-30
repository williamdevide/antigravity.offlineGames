import type React from 'react';

interface GameBackdropProps {
  backgroundUrl: string;
  children: React.ReactNode;
  overlayClassName?: string;
  onPointerMove?: React.PointerEventHandler<HTMLDivElement>;
  onPointerUp?: React.PointerEventHandler<HTMLDivElement>;
  onPointerCancel?: React.PointerEventHandler<HTMLDivElement>;
}

/**
 * Fundo imersivo em tela cheia (100dvh) atrás do tabuleiro nos 4 jogos,
 * mantendo leitura nítida do HUD no modo claro e escuro.
 */
export function GameBackdrop({
  backgroundUrl,
  children,
  overlayClassName = 'bg-slate-50/30 dark:bg-slate-950/55',
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: GameBackdropProps) {
  return (
    <div
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-900"
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <img
        src={backgroundUrl}
        alt=""
        aria-hidden="true"
        data-game-backdrop="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
      />
      <div className={`pointer-events-none absolute inset-0 ${overlayClassName}`} />
      <div className="relative z-10 flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
