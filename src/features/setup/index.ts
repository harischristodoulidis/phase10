export { SetupPage } from './pages/SetupPage';
export type { SetupState } from './types';
export { isSetupState, upgradeSavedSetup } from './isSetupState';
export {
  selectActiveNames,
  selectActiveSeats,
  selectCanStart,
  selectPlayerCount,
} from './selectors';
export {
  playerBotToggled,
  playerCountChanged,
  playerNameChanged,
  setupReducer,
  setupReset,
  setupSlice,
} from './setupSlice';
