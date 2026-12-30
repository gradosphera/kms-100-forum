import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Typography, Chip, Button } from '@mui/material';
import { Close } from '@mui/icons-material';
import { getTrackIcon, getTrackLabel, quarterToRange } from '@/config/env';
import { Initiative } from '@/services/dataAdapter';

// Inject global styles for panel animation
const STYLE_ID = 'detail-panel-styles';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .detail-backdrop.show {
      opacity: 1 !important;
      pointer-events: auto !important;
    }
    .detail-panel.open {
      transform: translate(-50%, -50%) scale(1) !important;
    }
  `;
  document.head.appendChild(style);
}

interface InitiativeDetailPanelProps {
  initiative: Initiative | null;
  onClose: () => void;
}

export default function InitiativeDetailPanel({ initiative, onClose }: InitiativeDetailPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (initiative) {
      // Small delay to trigger transition
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsOpen(true));
      });
    } else {
      setIsOpen(false);
    }
  }, [initiative]);

  // Close on Escape key
  useEffect(() => {
    if (!initiative) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [initiative, onClose]);

  if (!initiative) return null;

  const {
    id, track, title, location_audience, expected_result, moderator_status,
    moderator_note, dao_proposal_url, ton_wallet, target_year,
    target_quarter_start, target_quarter_end, source, created_at,
  } = initiative;

  const period = target_quarter_start && target_quarter_end
    ? quarterToRange(target_quarter_start, target_quarter_end)
    : target_year || '';

  const statusLabel: Record<string, string> = {
    approved: 'Подтверждена',
    pending: 'В ожидании',
    rejected: 'Отклонена',
  };

  const statusColor: Record<string, string> = {
    approved: '#4caf50',
    pending: '#ff9800',
    rejected: '#f44336',
  };

  const panel = (
    <>
      {/* Backdrop */}
      <Box
        className={`detail-backdrop ${isOpen ? 'show' : ''}`}
        onClick={onClose}
        sx={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.5)',
          opacity: 0,
          pointerEvents: 'none',
          transition: 'opacity 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
          zIndex: 120,
        }}
      />

      {/* Panel */}
      <Box
        className={`detail-panel ${isOpen ? 'open' : ''}`}
        sx={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          width: '100%',
          maxWidth: 560,
          maxHeight: '80vh',
          height: 'auto',
          background: 'white',
          borderRadius: 2,
          border: '1px solid #e0e0e0',
          zIndex: 121,
          transform: 'translate(-50%, -50%) scale(0.9)',
          transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Scrollable content */}
        <Box sx={{ overflow: 'auto', flex: 1, p: 2.5 }}>
          {/* Header */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Chip
              icon={<span style={{ fontSize: '1rem' }}>{getTrackIcon(track)}</span>}
              label={getTrackLabel(track)}
              sx={{ fontWeight: 600 }}
            />
            <Button
              onClick={onClose}
              sx={{
                minWidth: 32,
                width: 32,
                height: 32,
                p: 0,
                color: '#666',
                '&:hover': { bgcolor: '#f5f5f5' },
              }}
            >
              <Close sx={{ fontSize: 20 }} />
            </Button>
          </Box>

          {/* Title */}
          <Typography variant="h5" sx={{ fontWeight: 700, color: '#1a237e', mb: 2, lineHeight: 1.3 }}>
            {title}
          </Typography>

          {/* Info rows */}
          <Box sx={{ mb: 2 }}>
            {[
              { label: 'ID', value: `#${id}` },
              { label: 'Статус', value: statusLabel[moderator_status] || moderator_status, color: statusColor[moderator_status] },
              { label: 'Источник', value: source === 'online' ? 'Онлайн' : 'Офлайн' },
              { label: 'Местоположение', value: location_audience },
              { label: 'Период', value: period || '—' },
              { label: 'Дата подачи', value: new Date(created_at).toLocaleDateString('ru-RU') },
              ...(dao_proposal_url ? [{ label: 'DAO', value: 'Голосование ДАО' }] : []),
              ...(ton_wallet ? [{ label: 'TON кошелёк', value: ton_wallet.slice(0, 8) + '...' + ton_wallet.slice(-4) }] : []),
            ].map((row) => (
              <Box key={row.label} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', py: 1, borderBottom: '1px solid #f0f0f0' }}>
                <Typography variant="body2" sx={{ color: '#999', fontSize: '0.85rem' }}>{row.label}</Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: (row as any).color || '#333',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    textAlign: 'right',
                    maxWidth: '60%',
                    wordBreak: 'break-word',
                  }}
                >
                  {row.value}
                </Typography>
              </Box>
            ))}
          </Box>

          {/* Expected result */}
          {expected_result && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#1a237e', mb: 0.5 }}>
                Ожидаемый результат
              </Typography>
              <Typography variant="body2" sx={{ color: '#333', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                {expected_result}
              </Typography>
            </Box>
          )}

          {/* Moderator note */}
          {moderator_note && (
            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#fff3e0', borderRadius: 2, border: '1px solid #ffe0b2' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#e65100', mb: 0.5 }}>
                Примечание модератора
              </Typography>
              <Typography variant="body2" sx={{ color: '#bf360c', lineHeight: 1.5 }}>
                {moderator_note}
              </Typography>
            </Box>
          )}

          {/* DAO proposal URL */}
          {dao_proposal_url && (
            <Box sx={{ mb: 2 }}>
              <Button
                variant="contained"
                href={dao_proposal_url}
                target="_blank"
                rel="noopener"
                size="small"
                sx={{
                  bgcolor: '#1a237e',
                  '&:hover': { bgcolor: '#283593' },
                  textTransform: 'none',
                }}
              >
                Голосование ДАО →
              </Button>
            </Box>
          )}

          {/* TON wallet */}
          {ton_wallet && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" sx={{ color: '#999', display: 'block', mb: 0.3 }}>
                TON кошелёк
              </Typography>
              <Typography variant="body2" sx={{ color: '#333', fontSize: '0.8rem', wordBreak: 'break-all' }}>
                {ton_wallet}
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
    </>
  );

  return createPortal(panel, document.body);
}
