import { Chip } from '@mui/material';

interface StatusBadgeProps {
  status: 'approved' | 'pending' | 'rejected';
  size?: 'small' | 'medium';
}

const STATUS_CONFIG = {
  approved: { label: '✓ Подтверждена', color: '#4caf50', bg: '#e8f5e9' },
  pending: { label: '⏳ В ожидании', color: '#ff9800', bg: '#fff3e0' },
  rejected: { label: '✗ Отклонена', color: '#f44336', bg: '#ffebee' },
};

export default function StatusBadge({ status, size = 'small' }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  return (
    <Chip
      label={config.label}
      size={size}
      sx={{
        bgcolor: config.bg,
        color: config.color,
        fontWeight: 600,
        fontSize: size === 'small' ? '0.7rem' : '0.8rem',
        height: size === 'small' ? 22 : 28,
        border: `1px solid ${config.color}33`,
      }}
    />
  );
}

// --- Stage badge ---

interface StageBadgeProps {
  stage: string;
  size?: 'small' | 'medium';
}

const STAGE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  pre_forum: { label: 'Подано до слёта', color: '#757575', bg: '#f5f5f5' },
  forum_offline: { label: 'Итог слёта 11.12.2026', color: '#1565c0', bg: '#e3f2fd' },
  post_forum: { label: 'Новая идея (2027–2032)', color: '#2e7d32', bg: '#e8f5e9' },
};

export function StageBadge({ stage, size = 'small' }: StageBadgeProps) {
  const config = STAGE_CONFIG[stage];
  if (!config) return null;
  return (
    <Chip
      label={config.label}
      size={size}
      sx={{
        bgcolor: config.bg,
        color: config.color,
        fontWeight: 600,
        fontSize: size === 'small' ? '0.65rem' : '0.75rem',
        height: size === 'small' ? 20 : 26,
        border: `1px solid ${config.color}33`,
      }}
    />
  );
}

// --- Reward status badge ---

interface RewardBadgeProps {
  status: string;
  size?: 'small' | 'medium';
}

const REWARD_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  eligible: { label: 'Ожидает начисления BLG', color: '#e65100', bg: '#fff3e0' },
  minted: { label: 'Начислен жетон Благо', color: '#2e7d32', bg: '#e8f5e9' },
};

export function RewardBadge({ status, size = 'small' }: RewardBadgeProps) {
  const config = REWARD_CONFIG[status];
  if (!config) return null;
  return (
    <Chip
      label={config.label}
      size={size}
      sx={{
        bgcolor: config.bg,
        color: config.color,
        fontWeight: 600,
        fontSize: size === 'small' ? '0.65rem' : '0.75rem',
        height: size === 'small' ? 20 : 26,
        border: `1px solid ${config.color}33`,
      }}
    />
  );
}
