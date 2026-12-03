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
