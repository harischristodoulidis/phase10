import { describe, expect, it } from 'vite-plus/test';

import { isSetupState, upgradeSavedSetup } from './isSetupState';

const names = ['A', 'B', '', '', '', ''];
const bots = [false, true, false, false, false, false];

describe('isSetupState', () => {
  it('accepts a valid setup state', () => {
    expect(isSetupState({ playerCount: 2, names, bots })).toBe(true);
  });

  it('rejects a player count outside 2–6', () => {
    expect(isSetupState({ playerCount: 1, names, bots })).toBe(false);
    expect(isSetupState({ playerCount: 7, names, bots })).toBe(false);
    expect(isSetupState({ playerCount: '4', names, bots })).toBe(false);
  });

  it('rejects names of the wrong length or type', () => {
    expect(isSetupState({ playerCount: 4, names: ['A', 'B'], bots })).toBe(false);
    expect(isSetupState({ playerCount: 4, names: ['A', 'B', 'C', 'D', 'E', 6], bots })).toBe(false);
    expect(isSetupState({ playerCount: 4, names: 'ABCDEF', bots })).toBe(false);
  });

  it('rejects bot flags of the wrong length or type', () => {
    expect(isSetupState({ playerCount: 4, names, bots: [true] })).toBe(false);
    expect(isSetupState({ playerCount: 4, names, bots: names })).toBe(false);
  });

  it('rejects non-objects and missing fields', () => {
    expect(isSetupState(null)).toBe(false);
    expect(isSetupState('setup')).toBe(false);
    expect(isSetupState({ playerCount: 4 })).toBe(false);
    expect(isSetupState({ playerCount: 4, names })).toBe(false);
  });
});

describe('upgradeSavedSetup', () => {
  it('makes every seat human in a setup saved before bots existed', () => {
    expect(isSetupState(upgradeSavedSetup({ playerCount: 2, names }))).toBe(true);
  });

  it('leaves current setups and junk alone', () => {
    const setup = { playerCount: 2, names, bots };

    expect(upgradeSavedSetup(setup)).toBe(setup);
    expect(upgradeSavedSetup(42)).toBe(42);
  });
});
