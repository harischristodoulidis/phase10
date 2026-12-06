import { useAppDispatch, useAppSelector } from '@app/hooks';
import { FINAL_PHASES, getPhase } from '@features/game-engine';

import { Card } from '@ui/Card';
import { SegmentedControl } from '@ui/SegmentedControl';

import { SETUP_COPY } from '../constants';
import { selectFinalPhase } from '../selectors';
import { finalPhaseChanged } from '../setupSlice';

const HEADING_ID = 'setup-final-phase-heading';

export function FinalPhasePicker() {
  const dispatch = useAppDispatch();
  const finalPhase = useAppSelector(selectFinalPhase);

  return (
    <Card as="section" padding="lg" className="gap-4">
      <h2 id={HEADING_ID} className="text-lg font-bold text-ink">
        {SETUP_COPY.finalPhaseHeading}
      </h2>
      <SegmentedControl
        options={FINAL_PHASES}
        value={finalPhase}
        labelledBy={HEADING_ID}
        layout="wrap"
        onChange={(phase) => dispatch(finalPhaseChanged(phase))}
      />
      <p className="text-[15px] text-muted">
        {SETUP_COPY.finalPhaseNote(finalPhase, getPhase(finalPhase).label)}
      </p>
    </Card>
  );
}
