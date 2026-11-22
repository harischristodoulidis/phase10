import type { Card } from '@features/game-engine';

import { TURN_COPY } from '../constants';
import type { TurnState } from '../hooks/useTurnState';
import { DiscardPile } from './DiscardPile';
import { DrawPileFace } from './DrawPileFace';
import { Pile } from './Pile';

type PilesProps = {
  turn: TurnState;
  topDiscard: Card | undefined;
};

export function Piles({ turn, topDiscard }: PilesProps) {
  return (
    <div className="flex gap-5">
      <Pile
        item={{ kind: 'deck' }}
        caption={TURN_COPY.drawPile}
        actionLabel={TURN_COPY.drawPileAction}
        canDraw={turn.canDrawDeck}
        onTap={turn.canDrawDeck ? () => turn.draw('deck') : null}
      >
        <DrawPileFace />
      </Pile>
      <DiscardPile turn={turn} topDiscard={topDiscard} />
    </div>
  );
}
