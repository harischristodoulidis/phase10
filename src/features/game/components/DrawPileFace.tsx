import { TURN_COPY } from '../constants';

// The face-down draw pile: "PHASE 10" on a card back with a stacked shadow. Decorative.
export function DrawPileFace() {
  return (
    <span className="flex h-[136px] w-24 flex-col items-center justify-center rounded-[14px] border-3 border-surface bg-table-back font-display text-[15px] font-bold tracking-[0.1em] text-white shadow-pile">
      {TURN_COPY.drawPileFace.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </span>
  );
}
