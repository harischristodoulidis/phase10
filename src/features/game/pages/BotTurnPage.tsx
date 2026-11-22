import { useAppDispatch } from '@app/hooks';
import { currentPlayer, type GameState } from '@features/game-engine';

import { BotTable } from '../components/BotTable';
import { GameShell } from '../components/GameShell';
import { BOT_COPY } from '../constants';
import { gameReset } from '../gameSlice';
import { useBotTurn } from '../hooks/useBotTurn';
import { nextPlayerId } from '../turnInfo';

type BotTurnPageProps = {
  game: GameState;
};

export function BotTurnPage({ game }: BotTurnPageProps) {
  const dispatch = useAppDispatch();
  const status = useBotTurn(game);

  return (
    <>
      <title>{BOT_COPY.pageTitle(currentPlayer(game).name)}</title>
      <GameShell
        game={game}
        nextPlayerId={nextPlayerId(game)}
        onReset={() => dispatch(gameReset())}
      >
        <BotTable game={game} status={status} />
      </GameShell>
    </>
  );
}
