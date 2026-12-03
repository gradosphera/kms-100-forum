import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Chip,
} from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import { TRACKS, getTrackColor, getTrackLabel } from '@/config/env';
import { fetchStats, fetchPublicInitiatives, Initiative } from '@/services/dataAdapter';

interface StatsData {
  total: number;
  by_track: Record<string, number>;
  is_open: boolean;
}

function StatBar({ label, count, maxCount, color }: { label: string; count: number; maxCount: number; color: string }) {
  const pct = maxCount > 0 ? (count / maxCount * 100) : 0;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
      <Typography variant="caption" sx={{ color: '#b0bec5', minWidth: 140 }}>{label}</Typography>
      <Box sx={{ flex: 1, height: 14, bgcolor: 'rgba(255,255,255,0.1)', borderRadius: 7, overflow: 'hidden' }}>
        <Box sx={{ height: '100%', width: pct + '%', bgcolor: color, borderRadius: 7, transition: 'width 0.5s ease' }} />
      </Box>
      <Typography variant="body2" sx={{ fontWeight: 700, color: 'white', minWidth: 30, textAlign: 'right' }}>{count}</Typography>
    </Box>
  );
}

function FeedCard({ init }: { init: Initiative }) {
  const color = getTrackColor(init.track);
  const label = getTrackLabel(init.track);
  return (
    <Paper
      sx={{
        p: 2,
        bgcolor: 'rgba(255,255,255,0.08)',
        borderRadius: 2,
        borderLeft: '5px solid',
        borderColor: color,
        animation: 'slideIn 0.4s ease',
        backdropFilter: 'blur(4px)',
      }}
    >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#90caf9' }}>#{init.id}</Typography>
          <Chip label={label} size="small" sx={{ bgcolor: color, color: 'white', fontSize: '0.7rem' }} />
          <Chip label={init.source === 'online' ? 'Онлайн' : 'Офлайн'} size="small" sx={{ fontSize: '0.7rem', bgcolor: init.source === 'online' ? 'rgba(33,150,243,0.3)' : 'rgba(76,175,80,0.3)', color: init.source === 'online' ? '#90caf9' : '#a5d6a7' }} />
        </Box>
      <Typography variant="body1" sx={{ fontWeight: 700, color: 'white', lineHeight: 1.3 }}>{init.title}</Typography>
      <Typography variant="caption" sx={{ color: '#90a4ae', mt: 0.5, display: 'block' }}>
        {'📍'} {init.location_audience} {'·'} {'📅'} {init.target_year || ''}
      </Typography>
      {init.expected_result && (
        <Typography variant="body2" sx={{ color: '#b0bec5', mt: 1, fontStyle: 'italic' }}>
          {'✨'} {init.expected_result}
        </Typography>
      )}
    </Paper>
  );
}

export default function BoardPage() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [isClosed, setIsClosed] = useState(false);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const data = await fetchStats();
        setStats(data);
        setIsClosed(!data.is_open);
      } catch { /* ignore */ }
    };
    const loadInitiatives = async () => {
      try {
        const data = await fetchPublicInitiatives(undefined, 10);
        // Sort by created_at descending (newest first)
        data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setInitiatives(data);
      } catch { /* ignore */ }
    };
    loadStats();
    loadInitiatives();
    const statsInterval = setInterval(loadStats, 5000);
    const initInterval = setInterval(loadInitiatives, 3000);
    return () => { clearInterval(statsInterval); clearInterval(initInterval); };
  }, []);

  const maxCount = stats ? Math.max(...Object.values(stats.by_track), 1) : 1;

  const wifiSsid = 'KMS-100-FORUM';
  const wifiPass = '';
  const pageUrl = typeof window !== 'undefined' ? window.location.origin + '/#' : '#';

  if (isClosed) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, bgcolor: 'rgba(255,152,0,0.15)', borderRadius: 2, border: '2px solid #FF9800', m: 2 }}>
        <Typography variant="h4" sx={{ color: '#ffca28', fontWeight: 700, mb: 1 }}>Приём завершён</Typography>
        <Typography variant="body1" sx={{ color: '#b0bec5' }}>Работа по тематическим направлениям идёт</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', height: '100vh', bgcolor: '#0a1628', color: '#e8eaf6' }}>
      {/* LEFT COLUMN */}
      <Box sx={{ width: '35%', p: 3, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', borderRight: '2px solid rgba(255,255,255,0.1)', bgcolor: 'linear-gradient(135deg, #0d1f3c 0%, #162d50 100%)', gap: 2 }}>
        <Typography variant="h3" sx={{ fontWeight: 800, textAlign: 'center', lineHeight: 1.2, color: 'white', textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
          Слёт городских сообществ
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <QRCodeSVG value={`WIFI:T:${wifiPass};S:${wifiSsid};;`} size={200} bgColor="transparent" fgColor="#ffffff" />
          <Typography variant="body2" sx={{ textAlign: 'center', color: '#b0bec5', lineHeight: 1.6 }}>
            {'1. Отсканируйте QR-код\n2. Подключитесь к Wi-Fi KMS-100-FORUM\n3. Заполните форму на телефоне'}
          </Typography>
          <QRCodeSVG value={pageUrl} size={100} bgColor="transparent" fgColor="#ffffff" />
        </Box>
        {stats && (
          <Paper sx={{ width: '100%', p: 2, bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 2 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, textAlign: 'center', mb: 1, color: '#ffca28' }}>Статистика</Typography>
            {TRACKS.map((track) => (
              <StatBar key={track.id} label={track.label} count={stats.by_track[track.id] || 0} maxCount={maxCount} color={getTrackColor(track.id)} />
            ))}
            <Typography variant="h6" sx={{ textAlign: 'center', mt: 1, fontWeight: 800, color: '#ffca28', borderTop: '1px solid rgba(255,255,255,0.1)', pt: 1 }}>
              Итого: {stats.total} инициатив
            </Typography>
          </Paper>
        )}
      </Box>

      {/* RIGHT COLUMN */}
      <Box sx={{ width: '65%', p: 3, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Typography variant="h4" sx={{ fontWeight: 800, mb: 2, color: 'white', textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
          Последние инициативы
        </Typography>
        <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
          {initiatives.length === 0 ? (
            <Typography sx={{ textAlign: 'center', py: 8, color: '#546e7a', fontSize: '1.2rem' }}>Инициатив пока нет. Будьте первым!</Typography>
          ) : (
            initiatives.map((init) => <FeedCard key={init.id} init={init} />)
          )}
        </Box>
      </Box>
    </Box>
  );
}
