import type { ChoiceResponse } from '@typesafe-ai/sdk';
import { describe, expect, it } from 'vite-plus/test';

import { botView, type GameState } from '@features/game-engine';

import { makeGame, num, skip, wild } from '../test/makeGame';
import { JEV_MIN_CONFIDENCE } from './constants';
import { jevMove, jevRequest } from './jevQuestions';

function answer(choice: string, confidence: number, probability = 0.5): ChoiceResponse {
  return { type: 'choice', choice, confidence, probabilities: { [choice]: probability } };
}

function playView(game: GameState) {
  return botView({ ...game, turnStep: 'play' });
}

describe('jevRequest', () => {
  it('asks which pile to draw from, without revealing hidden cards', () => {
    const game = makeGame([num(4), num(4, 'blue'), num(9)], { discardPile: [num(4, 'green')] });
    const request = jevRequest(botView(game));
    const hidden = [...game.drawPile, ...game.players.slice(1).flatMap((p) => p.hand)];
    const json = JSON.stringify(request);

    expect(Object.keys(request?.questions ?? {})).toEqual(['draw']);
    expect(Object.keys(request?.questions.draw?.criteria ?? {})).toEqual(['deck', 'discard']);
    expect(request?.state).toContain('Your hand: red 4, blue 4, red 9.');
    expect(hidden.filter((card) => json.includes(`"${card.id}"`))).toEqual([]);
  });

  it('asks nothing when only one pile can be drawn', () => {
    expect(jevRequest(botView(makeGame([num(1)], { discardPile: [skip()] })))).toBeNull();
  });

  it('offers every card in hand as a discard, and asks for a Skip target only with a Skip', () => {
    const hand = [num(4), num(9), wild()];
    const plain = jevRequest(playView(makeGame(hand)));
    const withSkip = jevRequest(playView(makeGame([...hand, skip()])));

    expect(Object.keys(plain?.questions.discard?.criteria ?? {})).toEqual(hand.map((c) => c.id));
    expect(Object.keys(plain?.questions ?? {})).toEqual(['discard']);
    expect(Object.keys(withSkip?.questions.skipTarget?.criteria ?? {})).toEqual(['p2', 'p3']);
  });

  it('asks nothing when the last card has to go', () => {
    expect(jevRequest(playView(makeGame([num(4)])))).toBeNull();
  });
});

describe('jevMove', () => {
  const game = makeGame([num(4), num(9)], { discardPile: [num(4, 'green')] });

  it('turns a confident answer into a move', () => {
    expect(jevMove(botView(game), { draw: answer('discard', 0.8) })).toEqual({
      kind: 'draw',
      source: 'discard',
    });
    const view = playView(game);
    expect(jevMove(view, { discard: answer(view.hand[1].id, 0.9) })).toEqual({
      kind: 'discard',
      cardId: view.hand[1].id,
    });
  });

  it('gives up on an unsure answer, an unknown label or a missing answer', () => {
    const view = playView(game);

    expect(jevMove(botView(game), { draw: answer('deck', 0.2) })).toBeNull();
    expect(jevMove(view, { discard: answer('not-a-card', 0.99) })).toBeNull();
    expect(jevMove(view, {})).toBeNull();
  });

  it('needs the minimum confidence, however many votes the pick got', () => {
    expect(jevMove(botView(game), { draw: answer('deck', JEV_MIN_CONFIDENCE) })).toEqual({
      kind: 'draw',
      source: 'deck',
    });
    expect(jevMove(botView(game), { draw: answer('deck', JEV_MIN_CONFIDENCE - 0.01) })).toBeNull();
    // A near coin flip between two piles: most of the votes, but almost no confidence.
    expect(jevMove(botView(game), { draw: answer('deck', 0.02, 0.51) })).toBeNull();
  });

  it('uses Jev’s Skip target, and gives up when Jev is unsure of it or names someone else', () => {
    const s = skip();
    const view = playView(makeGame([num(4), s]));
    const discard = answer(s.id, 0.9);

    expect(jevMove(view, { discard, skipTarget: answer('p3', 0.7) })).toEqual({
      kind: 'discard',
      cardId: s.id,
      skipTargetId: 'p3',
    });
    expect(jevMove(view, { discard, skipTarget: answer('p3', 0.1) })).toBeNull();
    expect(jevMove(view, { discard, skipTarget: answer('p1', 0.9) })).toBeNull();
  });

  it('plays a lone Skip on Jev’s target without needing a discard answer', () => {
    const s = skip();
    const view = playView(makeGame([s]));

    expect(jevRequest(view)?.questions).not.toHaveProperty('discard');
    expect(jevMove(view, { skipTarget: answer('p3', 0.8) })).toEqual({
      kind: 'discard',
      cardId: s.id,
      skipTargetId: 'p3',
    });
  });
});
