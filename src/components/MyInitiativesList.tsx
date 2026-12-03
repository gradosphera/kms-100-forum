import { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Chip,
} from '@mui/material';
import { CalendarToday } from '@mui/icons-material';
import StatusBadge from '@/components/StatusBadge';
import { quarterToRange, getTrackIcon, getTrackLabel } from '@/config/env';
import { Initiative, fetchUserInitiatives } from '@/services/dataAdapter';

export default function MyInitiativesList() {
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    // Get or generate user_id
    let uid = localStorage.getItem('kms100_user_id');
    if (!uid) {
      uid = crypto.randomUUID();
      localStorage.setItem('kms100_user_id', uid);
    }
    setUserId(uid);

    const load = async () => {
      try {
        const data = await fetchUserInitiatives(uid);
        setInitiatives(data);
      } catch {
        /* ignore */
      }
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return <Typography sx={{ textAlign: 'center', py: 4, color: '#666' }}>Загрузка...</Typography>;

  if (!userId) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: '#f5f5f5', borderRadius: 2 }}>
        <Typography sx={{ color: '#666' }}>Не удалось определить пользователя</Typography>
      </Paper>
    );
  }

  if (initiatives.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center', bgcolor: '#f5f5f5', borderRadius: 2 }}>
        <Typography variant="h6" sx={{ color: '#666', mb: 1 }}>Вы ещё не подавали инициатив</Typography>
        <Typography variant="body2" sx={{ color: '#999' }}>
          Подайте свою первую инициативу, чтобы она появилась здесь
        </Typography>
      </Paper>
    );
  }

  return (
    <Box>
      <Typography variant="h6" sx={{ fontWeight: 600, mb: 2, color: '#1a237e' }}>
        Мои инициативы ({initiatives.length})
      </Typography>
      {initiatives.map((init) => (
        <Paper
          key={init.id}
          sx={{
            p: 2,
            mb: 1.5,
            borderRadius: 2,
            borderLeft: '4px solid',
            borderColor: init.moderator_status === 'approved' ? '#4caf50' : init.moderator_status === 'rejected' ? '#f44336' : '#ff9800',
            bgcolor: 'white',
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.5, flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1a237e' }}>
                #{init.id} {getTrackIcon(init.track)} {getTrackLabel(init.track)}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600, color: '#333', mt: 0.5 }}>
                {init.title}
              </Typography>
            </Box>
            <StatusBadge status={init.moderator_status as 'approved' | 'pending' | 'rejected'} />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, flexWrap: 'wrap' }}>
            <CalendarToday sx={{ fontSize: 14, color: '#999' }} />
            <Typography variant="caption" sx={{ color: '#666' }}>
              {new Date(init.created_at).toLocaleDateString('ru-RU')}
            </Typography>
            {init.target_quarter_start && init.target_quarter_end && (
              <Chip
                label={quarterToRange(init.target_quarter_start, init.target_quarter_end)}
                size="small"
                sx={{ fontSize: '0.7rem', height: 20, bgcolor: '#e8eaf6', color: '#1a237e' }}
              />
            )}
          </Box>

          {init.moderator_note && (
            <Box sx={{ mt: 1.5, p: 1, bgcolor: '#fff3e0', borderRadius: 1, border: '1px solid #ffe0b2' }}>
              <Typography variant="caption" sx={{ color: '#e65100', fontWeight: 600, display: 'block', mb: 0.3 }}>
                Примечание модератора:
              </Typography>
              <Typography variant="body2" sx={{ color: '#bf360c', fontSize: '0.85rem' }}>
                {init.moderator_note}
              </Typography>
            </Box>
          )}
        </Paper>
      ))}
    </Box>
  );
}
