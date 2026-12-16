import { Box, Typography, Chip, Paper } from '@mui/material';
import { CalendarToday } from '@mui/icons-material';
import StatusBadge, { StageBadge, RewardBadge } from '@/components/StatusBadge';
import { getTrackIcon, getTrackLabel, quarterToRange } from '@/config/env';
import { Initiative } from '@/services/dataAdapter';

interface InitiativeCardProps {
  initiative: Initiative;
  onOpenDetail: (init: Initiative) => void;
}

function truncateText(text: string | undefined, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

export default function InitiativeCard({ initiative, onOpenDetail }: InitiativeCardProps) {
  const { id, track, title, location_audience, expected_result, moderator_status, source, stage, reward_status, ton_wallet, target_quarter_start, target_quarter_end, target_year, created_at, dao_proposal_url } = initiative;

  const period = target_quarter_start && target_quarter_end
    ? quarterToRange(target_quarter_start, target_quarter_end)
    : target_year || '';

  return (
    <Paper
      sx={{
        p: 2,
        mb: 1,
        borderRadius: 2,
        border: '1px solid rgba(19,19,20,0.16)',
        boxShadow: '0px 2px 16px rgba(114,138,150,0.08)',
        bgcolor: 'white',
        transition: 'box-shadow 0.2s',
        '&:hover': { boxShadow: '0px 4px 20px rgba(114,138,150,0.14)' },
      }}
    >
      {/* ID + badges */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1a237e' }}>
          #{id}
          <Chip label={source === 'online' ? 'Онлайн' : 'Офлайн'} size="small" sx={{ ml: 1, fontSize: '0.7rem', height: 20 }} />
          {moderator_status === 'approved' && <StatusBadge status="approved" size="small" />}
        </Typography>
        <Chip
          icon={<span style={{ fontSize: '0.8rem' }}>{getTrackIcon(track)}</span>}
          label={getTrackLabel(track)}
          size="small"
          sx={{ fontSize: '0.7rem', height: 22 }}
        />
      </Box>

      {/* Stage badge */}
      {stage && (
        <Box sx={{ mb: 0.75 }}>
          <StageBadge stage={stage} />
        </Box>
      )}

      {/* Title */}
      <Typography
        variant="body2"
        sx={{
          fontWeight: 600,
          color: '#333',
          mb: 0.75,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          lineHeight: 1.4,
        }}
      >
        {title}
      </Typography>

      {/* Expected result (truncated) */}
      {expected_result && (
        <Typography
          variant="body2"
          sx={{
            color: '#555',
            mb: 1,
            fontSize: '0.85rem',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            lineHeight: 1.4,
          }}
        >
          {truncateText(expected_result, 200)}
        </Typography>
      )}

      {/* Location + period */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1 }}>
        <Typography variant="caption" sx={{ color: '#666' }}>{location_audience}</Typography>
        {period && (
          <Chip label={period} size="small" sx={{ fontSize: '0.65rem', height: 18, bgcolor: '#e8eaf6', color: '#1a237e' }} />
        )}
        <CalendarToday sx={{ fontSize: 14, color: '#999' }} />
        <Typography variant="caption" sx={{ color: '#999' }}>
          {new Date(created_at).toLocaleDateString('ru-RU')}
        </Typography>
      </Box>

      {/* Reward status and TON wallet */}
      {(reward_status === 'eligible' || reward_status === 'minted') && (
        <Box sx={{ mb: 0.75 }}>
          <RewardBadge status={reward_status} />
        </Box>
      )}
      {ton_wallet && (
        <Typography variant="caption" sx={{ color: '#666', display: 'block', mb: 0.75 }}>
          TON: {ton_wallet.slice(0, 4)}...{ton_wallet.slice(-4)}
        </Typography>
      )}

      {/* DAO proposal link or "Подробнее" button */}
      {dao_proposal_url ? (
        <Box sx={{ mt: 0.5 }}>
          <a
            href={dao_proposal_url}
            target="_blank"
            rel="noopener"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '6px 16px',
              borderRadius: 40,
              fontSize: '0.8rem',
              fontWeight: 600,
              textDecoration: 'none',
              color: 'white',
              backgroundColor: '#1a237e',
            }}
          >
            Обсудить на форуме →
          </a>
        </Box>
      ) : (
        <Box sx={{ mt: 0.5 }}>
          <button
            onClick={() => onOpenDetail(initiative)}
            style={{
              display: 'flex',
              alignItems: 'center',
              height: 32,
              padding: '0 12px',
              borderRadius: 40,
              fontSize: 13,
              fontWeight: 700,
              border: '1px solid #4bb34b',
              background: 'rgba(75,179,75,0.10)',
              color: '#4bb34b',
              cursor: 'pointer',
              transition: '0.2s all',
            }}
            onMouseEnter={(e) => {
              (e.target as HTMLButtonElement).style.background = 'rgba(75,179,75,0.18)';
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLButtonElement).style.background = 'rgba(75,179,75,0.10)';
            }}
          >
            Подробнее
          </button>
        </Box>
      )}
    </Paper>
  );
}
