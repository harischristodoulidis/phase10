import { describe, expect, it } from 'vite-plus/test';

import { describeBotMove } from './botMoveText';
import { BOT_COPY } from './constants';
import { makeGame, num, setOf, skip, withPlayer } from './test/makeGame';

describe('describeBotMove', () => {
  it('says which pile the bot drew from', () => {
    const game = makeGame([num(1)], { discardPile: [num(7, 'blue')] });

    expect(describeBotMove(game, { kind: 'draw', source: 'deck' })).toBe(BOT_COPY.drewDeck('Ana'));
    expect(describeBotMove(game, { kind: 'draw', source: 'discard' })).toBe(
      BOT_COPY.tookDiscard('Ana', 'a blue 7')
    );
  });

  it('describes laying down, hitting and discarding', () => {
    const five = num(5, 'yellow');
    const s = skip();
    const game = withPlayer(makeGame([five, s]), 'Ben', { laidGroups: [setOf(5, 'p2-g1')] });

    expect(describeBotMove(game, { kind: 'layDown', slots: [] })).toBe(BOT_COPY.laidDown('Ana', 1));
    expect(describeBotMove(game, { kind: 'hit', cardIds: [five.id], groupId: 'p2-g1' })).toBe(
      BOT_COPY.hit('Ana', 'a yellow 5', 'set of 3 (5s)', 'Ben')
    );
    expect(describeBotMove(game, { kind: 'discard', cardId: five.id })).toBe(
      BOT_COPY.discarded('Ana', 'a yellow 5')
    );
    expect(describeBotMove(game, { kind: 'discard', cardId: s.id, skipTargetId: 'p3' })).toBe(
      BOT_COPY.skipped('Ana', 'Cy')
    );
  });
});
