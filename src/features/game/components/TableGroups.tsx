import { useId } from 'react';

import type { Player } from '@features/game-engine';

import { BOT_COPY, TURN_COPY } from '../constants';
import { groupDetail, groupLabel } from '../hitAction';
import { GroupCards } from './GroupCards';

type TableGroupsProps = {
  players: readonly Player[];
};

// Every player's laid phase, read-only, as the table looks during a bot's turn.
export function TableGroups({ players }: TableGroupsProps) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-[1_1_340px] flex-col gap-2.5">
      <h2 id={headingId} className="text-sm font-semibold text-table-muted">
        {BOT_COPY.table}
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] items-start gap-3">
        {players.map((player) => (
          <li
            key={player.id}
            className="flex flex-col gap-3 rounded-[14px] bg-table-raised px-4 py-3.5 text-sm"
          >
            <div className="flex justify-between gap-2">
              <span className="font-semibold">{player.name}</span>
              <span className="text-table-muted">
                {TURN_COPY.opponentStatus(player.hand.length, player.hasLaidDown)}
              </span>
            </div>
            {player.laidGroups.map((group) => (
              <div key={group.id} className="flex flex-col gap-1.5">
                <span className="text-[13px] text-table-muted">
                  {groupLabel(group)} · {groupDetail(group)}
                </span>
                <GroupCards cards={group.cards} size="sm" />
              </div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
