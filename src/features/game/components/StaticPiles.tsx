import type { Card } from '@features/game-engine';

import { CardFace } from '@ui/CardFace';

import { cardFace, cardName } from '../cardView';
import { TURN_COPY } from '../constants';
import { DrawPileFace } from './DrawPileFace';

type StaticPilesProps = {
  topDiscard: Card | undefined;
};

// The piles as a bot's turn shows them: visible, but not for anyone to draw from.
export function StaticPiles({ topDiscard }: StaticPilesProps) {
  return (
    <div className="flex gap-5">
      <figure className="flex flex-col items-center gap-2">
        <span aria-hidden="true">
          <DrawPileFace />
        </span>
        <figcaption className="text-[13px] text-table-muted">{TURN_COPY.drawPile}</figcaption>
      </figure>
      <figure className="flex flex-col items-center gap-2">
        {topDiscard === undefined ? (
          <span className="block h-34 w-24 rounded-[14px] border-2 border-dashed border-table-line" />
        ) : (
          <span aria-hidden="true">
            <CardFace size="pile" {...cardFace(topDiscard)} />
          </span>
        )}
        <figcaption className="text-[13px] text-table-muted">
          {TURN_COPY.discardPile}
          <span className="sr-only">
            : {topDiscard === undefined ? TURN_COPY.emptyDiscard : cardName(topDiscard)}
          </span>
        </figcaption>
      </figure>
    </div>
  );
}
