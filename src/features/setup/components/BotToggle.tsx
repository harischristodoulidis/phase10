import { SETUP_COPY } from '../constants';

type BotToggleProps = {
  seat: number;
  isBot: boolean;
  onToggle: () => void;
};

export function BotToggle({ seat, isBot, onToggle }: BotToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={isBot}
      aria-label={SETUP_COPY.botToggleLabel(seat)}
      onClick={onToggle}
      className={`min-h-13 min-w-16 shrink-0 rounded-[14px] border-2 px-3 text-[15px] font-semibold ${
        isBot ? 'border-ink bg-ink text-white' : 'border-line bg-subtle text-ink hover:bg-page'
      }`}
    >
      {SETUP_COPY.botToggle}
    </button>
  );
}
