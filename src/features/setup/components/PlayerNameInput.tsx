import type { SeatColor } from '@features/game-engine';

import { Badge } from '@ui/Badge';
import { SeatBadge } from '@ui/SeatBadge';

import { MAX_NAME_LENGTH, SETUP_COPY } from '../constants';
import { BotToggle } from './BotToggle';

type PlayerNameInputProps = {
  seat: number;
  color: SeatColor;
  name: string;
  isBot: boolean;
  isDealer: boolean;
  onChange: (name: string) => void;
  onBotToggle: () => void;
};

export function PlayerNameInput({
  seat,
  color,
  name,
  isBot,
  isDealer,
  onChange,
  onBotToggle,
}: PlayerNameInputProps) {
  const id = `player-name-${seat}`;
  const seatNumber = seat + 1;
  return (
    <li className="flex flex-wrap items-center gap-3.5 sm:flex-nowrap">
      <SeatBadge variant="badge" tone={color} seat={seatNumber} />
      <label htmlFor={id} className="sr-only">
        {SETUP_COPY.nameLabel(seatNumber)}
      </label>
      <input
        id={id}
        type="text"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        placeholder={isBot ? SETUP_COPY.botName(seatNumber) : SETUP_COPY.placeholder(seatNumber)}
        onChange={(e) => onChange(e.target.value)}
        className="h-13 w-full min-w-0 flex-1 rounded-xl border border-line-strong bg-field px-4 text-[17px] text-ink placeholder:text-muted"
      />
      <BotToggle seat={seatNumber} isBot={isBot} onToggle={onBotToggle} />
      {isDealer && <Badge size="sm">{SETUP_COPY.dealsFirst}</Badge>}
    </li>
  );
}
