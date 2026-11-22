import { useId } from 'react';

import type { Player } from '@features/game-engine';

import { BOT_COPY } from '../constants';
import { CardBack } from './CardBack';

type BotHandProps = {
  bot: Player;
  status: string;
};

// A bot's hand stays face down; only the card count and its latest move show.
export function BotHand({ bot, status }: BotHandProps) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="mt-auto flex flex-col gap-4 rounded-[20px] bg-table-deep p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-sm font-semibold text-table-muted">
          {BOT_COPY.hand(bot.name, bot.hand.length)}
        </h2>
        <p role="status" className="text-[15px] text-white">
          {status}
        </p>
      </div>
      <p className="sr-only">{BOT_COPY.hiddenHand(bot.name, bot.hand.length)}</p>
      <div aria-hidden="true" className="flex flex-wrap gap-2.5">
        {bot.hand.map((card) => (
          <CardBack key={card.id} className="shadow-card" />
        ))}
      </div>
    </section>
  );
}
