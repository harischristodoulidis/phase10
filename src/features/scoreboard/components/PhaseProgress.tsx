import { PHASES, type PhaseNumber } from '@features/game-engine';

import { SCOREBOARD_COPY } from '../constants';

type PhaseProgressProps = {
  name: string;
  phase: PhaseNumber;
  total: PhaseNumber;
};

export function PhaseProgress({ name, phase, total }: PhaseProgressProps) {
  return (
    <div
      role="img"
      aria-label={SCOREBOARD_COPY.progressLabel(name, phase, total)}
      className="grid auto-cols-fr grid-flow-col gap-1"
    >
      {PHASES.slice(0, total).map((requirement) => (
        <span
          key={requirement.phase}
          className={`h-2 rounded-sm ${requirement.phase <= phase ? 'bg-ink' : 'bg-line'}`}
        />
      ))}
    </div>
  );
}
