import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  applyBotMove,
  arrangeHand,
  currentPlayer,
  discard,
  draw,
  hit,
  LAST_PHASE,
  layDown,
  resolveBotMove,
  revealHand,
  startGame,
  startNextRound,
  type BotMove,
  type DrawSource,
  type GameState,
  type PhaseNumber,
  type Result,
  type Seat,
} from '@features/game-engine';

type GameSliceState = GameState | null;

// Failed moves leave the state as it was: the engine is the guard.
function apply(
  state: GameSliceState,
  move: (game: GameState) => Result<GameState>
): GameSliceState {
  if (state === null) {
    return state;
  }
  const result = move(state);
  return result.ok ? result.value : state;
}

export const gameSlice = createSlice({
  name: 'game',
  initialState: null as GameSliceState,
  reducers: {
    gameStarted: {
      reducer(
        state,
        action: PayloadAction<{ seats: Seat[]; seed: number; finalPhase: PhaseNumber }>
      ) {
        const { seats, seed, finalPhase } = action.payload;
        const result = startGame(seats, seed, finalPhase);
        return result.ok ? result.value : state;
      },
      prepare(seats: readonly Seat[], finalPhase: PhaseNumber = LAST_PHASE) {
        return {
          payload: { seats: seats.map((seat) => ({ ...seat })), seed: Date.now(), finalPhase },
        };
      },
    },
    // A refused move (say, a bad answer from a remote decider) falls back to the local bot.
    botMoved(state, action: PayloadAction<BotMove>) {
      if (state === null || state.view !== 'turn' || !currentPlayer(state).isBot) {
        return state;
      }
      return apply(state, (game) => applyBotMove(game, resolveBotMove(game, action.payload)));
    },
    handRevealed(state) {
      return apply(state, revealHand);
    },
    handArranged(state, action: PayloadAction<string[]>) {
      return apply(state, (game) => arrangeHand(game, action.payload));
    },
    cardDrawn(state, action: PayloadAction<DrawSource>) {
      return apply(state, (game) => draw(game, action.payload));
    },
    phaseLaidDown(state, action: PayloadAction<string[][]>) {
      return apply(state, (game) => layDown(game, action.payload));
    },
    cardHit(state, action: PayloadAction<{ cardIds: string[]; groupId: string }>) {
      return apply(state, (game) => hit(game, action.payload.cardIds, action.payload.groupId));
    },
    cardDiscarded(state, action: PayloadAction<{ cardId: string; skipTargetId?: string }>) {
      return apply(state, (game) =>
        discard(game, action.payload.cardId, action.payload.skipTargetId)
      );
    },
    nextRoundStarted(state) {
      return apply(state, startNextRound);
    },
    gameReset() {
      return null;
    },
  },
});

export const {
  botMoved,
  gameStarted,
  handRevealed,
  handArranged,
  cardDrawn,
  phaseLaidDown,
  cardHit,
  cardDiscarded,
  nextRoundStarted,
  gameReset,
} = gameSlice.actions;
export const gameReducer = gameSlice.reducer;
