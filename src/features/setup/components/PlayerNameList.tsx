import { SEAT_COLORS } from '@features/game-engine';

import { PlayerNameInput } from './PlayerNameInput';

type PlayerNameListProps = {
  names: readonly string[];
  bots: readonly boolean[];
  onNameChange: (seat: number, name: string) => void;
  onBotToggle: (seat: number) => void;
  labelledBy: string;
};

export function PlayerNameList({
  names,
  bots,
  onNameChange,
  onBotToggle,
  labelledBy,
}: PlayerNameListProps) {
  const dealerSeat = names.length - 1;
  return (
    <ol aria-labelledby={labelledBy} className="flex flex-col gap-3">
      {SEAT_COLORS.slice(0, names.length).map((color, seat) => (
        <PlayerNameInput
          key={color}
          seat={seat}
          color={color}
          name={names[seat] ?? ''}
          isBot={bots[seat] ?? false}
          isDealer={seat === dealerSeat}
          onChange={(name) => onNameChange(seat, name)}
          onBotToggle={() => onBotToggle(seat)}
        />
      ))}
    </ol>
  );
}
