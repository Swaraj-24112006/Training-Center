import { SkillLevel } from '../types/training';

interface SkillQuadrantGlyphProps {
  level: SkillLevel;
  size?: number;
  showLabel?: boolean;
}

const LEVEL_META: Record<
  SkillLevel,
  { label: string; title: string; fill: string; badgeClass: string }
> = {
  NONE: {
    label: '—',
    title: 'Not Yet Certified',
    fill: '#64748b',
    badgeClass: 'mis-badge-muted',
  },
  I: {
    label: 'I',
    title: 'Level I — Basic Operator (Under Supervision)',
    fill: 'var(--blue)',
    badgeClass: 'mis-badge-blue',
  },
  L: {
    label: 'L',
    title: 'Level L — Independent Operator (TPM Trained)',
    fill: 'var(--cyan)',
    badgeClass: 'mis-badge-cyan',
  },
  O: {
    label: 'O',
    title: 'Level O — Critical Station Specialist',
    fill: 'var(--purple)',
    badgeClass: 'mis-badge-purple',
  },
  U: {
    label: 'U',
    title: 'Level U — Master Trainer & Kaizen Leader',
    fill: 'var(--green)',
    badgeClass: 'mis-badge-green',
  },
};

export function SkillQuadrantGlyph({
  level,
  size = 18,
  showLabel = true,
}: SkillQuadrantGlyphProps) {
  const meta = LEVEL_META[level];
  const fill = meta.fill;
  const empty = 'var(--bg-input)';
  const stroke = 'var(--border)';

  const q1 = level === 'I' || level === 'L' || level === 'O' || level === 'U';
  const q2 = level === 'L' || level === 'O' || level === 'U';
  const q3 = level === 'O' || level === 'U';
  const q4 = level === 'U';

  return (
    <span className="inline-flex items-center gap-1.5" title={meta.title}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M12 2 A10 10 0 0 1 22 12 L12 12 Z"
          fill={q1 ? fill : empty}
          stroke={stroke}
          strokeWidth="1.25"
        />
        <path
          d="M22 12 A10 10 0 0 1 12 22 L12 12 Z"
          fill={q2 ? fill : empty}
          stroke={stroke}
          strokeWidth="1.25"
        />
        <path
          d="M12 22 A10 10 0 0 1 2 12 L12 12 Z"
          fill={q3 ? fill : empty}
          stroke={stroke}
          strokeWidth="1.25"
        />
        <path
          d="M2 12 A10 10 0 0 1 12 2 L12 12 Z"
          fill={q4 ? fill : empty}
          stroke={stroke}
          strokeWidth="1.25"
        />
      </svg>
      {showLabel && (
        <span className={`mis-badge mis-badge-pill tabular-nums ${meta.badgeClass}`}>
          {meta.label}
        </span>
      )}
    </span>
  );
}
