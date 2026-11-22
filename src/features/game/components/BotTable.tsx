import { currentPlayer, type GameState, type Player } from '@features/game-engine';

import { BOT_COPY } from '../constants';
import { isJevAvailable } from '../jev/constants';
import { BotHand } from './BotHand';
import { StaticPiles } from './StaticPiles';
import { TableGroups } from './TableGroups';
import { TurnHeading } from './TurnHeading';

type BotTableProps = {
  game: GameState;
  status: string | null;
};

const thinking = (bot: Player) =>
  bot.brain === 'jev' && isJevAvailable
    ? BOT_COPY.askingJev(bot.name)
    : BOT_COPY.thinking(bot.name);

export function BotTable({ game, status }: BotTableProps) {
  const bot = currentPlayer(game);

  return (
    <main className="flex min-w-0 flex-[999_1_640px] flex-col gap-5.5 rounded-3xl bg-table p-4 text-white focus-ring-dark sm:p-6">
      <TurnHeading player={bot} eyebrow={BOT_COPY.eyebrow} />
      <div className="flex flex-wrap items-start gap-6">
        <StaticPiles topDiscard={game.discardPile.at(-1)} />
        <TableGroups players={game.players.filter((p) => !p.isSittingOut)} />
      </div>
      <BotHand bot={bot} status={status ?? thinking(bot)} />
    </main>
  );
}
