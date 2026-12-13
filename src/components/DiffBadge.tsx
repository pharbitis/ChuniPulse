import type { DifficultyCode } from '@shared/types';

interface DiffBadgeProps {
  code: DifficultyCode;
  constant?: number;
  level?: string;
}

export function DiffBadge({ code, constant, level }: DiffBadgeProps) {
  const rightText =
    constant !== undefined
      ? level
        ? `${level} · ${constant.toFixed(1)}`
        : constant.toFixed(1)
      : level;

  return (
    <span className={`diff-plate ${code}`}>
      <span className={`diff-plate-code ${rightText === undefined ? 'solo' : ''}`}>{code}</span>
      {rightText !== undefined && <span className="diff-plate-val">{rightText}</span>}
    </span>
  );
}
