import { combineReducers, configureStore, createListenerMiddleware } from '@reduxjs/toolkit';

import { gameReducer, isGameState, logRoundEnd, upgradeSavedGame } from '@features/game';
import { isSetupState, setupReducer, upgradeSavedSetup } from '@features/setup';

import { loadJson, saveJson } from '@lib/storage';

export const STORAGE_KEY = 'phase10:state';

const rootReducer = combineReducers({ setup: setupReducer, game: gameReducer });

export type RootState = ReturnType<typeof rootReducer>;

export function loadPersistedState(): Partial<RootState> {
  const saved = loadJson(STORAGE_KEY);
  if (typeof saved !== 'object' || saved === null) {
    return {};
  }
  const savedSetup = 'setup' in saved ? upgradeSavedSetup(saved.setup) : null;
  const setup = isSetupState(savedSetup) ? { setup: savedSetup } : {};
  const savedGame = 'game' in saved ? upgradeSavedGame(saved.game) : null;
  const game = isGameState(savedGame) ? { game: savedGame } : {};
  return { ...setup, ...game };
}

export function makeStore(preloadedState?: Partial<RootState>) {
  const listener = createListenerMiddleware<RootState>();
  listener.startListening({
    predicate: () => true,
    effect: (_action, api) => {
      const { setup, game } = api.getState();
      saveJson(STORAGE_KEY, { setup, game });
    },
  });
  // Under `vp dev` with a Jev key, each finished round is logged for the Jev stats.
  listener.startListening({
    predicate: () => true,
    effect: (_action, api) => logRoundEnd(api.getState().game, api.getOriginalState().game),
  });

  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().prepend(listener.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];

export const store = makeStore(loadPersistedState());
