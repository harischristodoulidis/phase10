import { getPhase, type Player } from '@features/game-engine';

import { focusOnMount } from '@lib/focusOnMount';

import { TURN_COPY } from '../constants';

type TurnHeadingProps = {
  player: Player;
  eyebrow?: string;
  lastAction?: string | null;
};

export function TurnHeading({
  player,
  eyebrow = TURN_COPY.eyebrow,
  lastAction = null,
}: TurnHeadingProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold tracking-[0.06em] text-table-muted uppercase">
        {eyebrow}
      </span>
      <h1
        ref={focusOnMount}
        tabIndex={-1}
        className="font-display text-[34px] leading-tight font-bold outline-none"
      >
        {player.name}
      </h1>
      <p className="text-table-soft">
        {TURN_COPY.phase(player.phase)}
        <strong className="text-white">{getPhase(player.phase).label}</strong>
      </p>
      {lastAction !== null && lastAction !== '' && (
        <p className="text-sm text-table-muted">{TURN_COPY.lastAction(lastAction)}</p>
      )}
    </div>
  );
}
