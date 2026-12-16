import { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Chip,
  LinearProgress,
} from '@mui/material';
import { FORUM_PIN, TRACKS, DAO_JETTON_MASTER, DAO_DECIMALS, getTrackLabel, getTrackColor } from '@/config/env';
import {
  Initiative,
  adminInitiatives,
  updateInitiative,
  updateState,
  fetchSyncStatus,
  syncFromSupabase,
  syncToSupabase,
  exportSync,
  importSync as importSyncFn,
  exportBlagoRewards,
} from '@/services/dataAdapter';
import toast from 'react-hot-toast';

// --- PIN Auth ---

function PinAuth({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    if (pin === FORUM_PIN) {
      localStorage.setItem('kms100_admin_auth', 'true');
      onAuthenticated();
    } else {
      setError('Неверный PIN');
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', bgcolor: '#f5f7fa' }}>
      <Paper sx={{ p: 4, textAlign: 'center', borderRadius: 2, width: 300 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: '#1a237e' }}>Панель администратора</Typography>
        <TextField
          fullWidth
          type="password"
          label="PIN-код"
          value={pin}
          onChange={(e) => { setPin(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
          sx={{ mb: 2 }}
        />
        {error && <Typography variant="caption" sx={{ color: '#f44336', display: 'block', mb: 1 }}>{error}</Typography>}
        <Button variant="contained" fullWidth onClick={handleSubmit} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>
          Войти
        </Button>
      </Paper>
    </Box>
  );
}

// --- Status Bar ---

function StatusBar({ isOpen, onToggle }: { isOpen: boolean; onToggle: (open: boolean) => void }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, p: 2, bgcolor: isOpen ? '#e8f5e9' : '#ffebee', borderRadius: 2 }}>
      <Typography variant="body1" sx={{ fontWeight: 600, color: isOpen ? '#2e7d32' : '#c62828' }}>
        {isOpen ? 'Приём открыт' : 'Закрыт'}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" size="small" onClick={() => onToggle(true)} sx={{ bgcolor: '#4caf50', '&:hover': { bgcolor: '#388e3c' } }}>Открыть</Button>
        <Button variant="contained" size="small" onClick={() => onToggle(false)} sx={{ bgcolor: '#f44336', '&:hover': { bgcolor: '#d32f2f' } }}>Закрыть</Button>
      </Box>
    </Box>
  );
}

// --- Status Cell ---

function StatusCell({ initiative, onUpdate }: { initiative: Initiative; onUpdate: (id: number, data: any) => void }) {
  const statusColors: Record<string, string> = {
    approved: '#4caf50',
    rejected: '#f44336',
    pending: '#ff9800',
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'flex-start' }}>
      <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <Chip label={initiative.moderator_status} size="small" sx={{ bgcolor: statusColors[initiative.moderator_status] || '#9e9e9e', color: 'white', fontSize: '0.7rem' }} />
        <Button size="small" onClick={() => onUpdate(initiative.id, { moderator_status: 'approved' })} sx={{ fontSize: '0.65rem', textTransform: 'none', minWidth: 0, px: 0.5, color: '#4caf50' }}>Одобрить</Button>
        <Button size="small" onClick={() => onUpdate(initiative.id, { moderator_status: 'rejected' })} sx={{ fontSize: '0.65rem', textTransform: 'none', minWidth: 0, px: 0.5, color: '#f44336' }}>Отклонить</Button>
      </Box>
      <TextField
        size="small"
        placeholder="DAO-ссылка..."
        value={initiative.dao_proposal_url || ''}
        onChange={(e) => onUpdate(initiative.id, { dao_proposal_url: e.target.value })}
        sx={{ width: '100%', '& .MuiOutlinedInput-root': { fontSize: '0.7rem', height: 28 } }}
      />
    </Box>
  );
}

// --- Admin Table ---

function AdminTable({ initiatives, onUpdate }: { initiatives: Initiative[]; onUpdate: (id: number, data: any) => void }) {
  const [search, setSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [rewardFilter, setRewardFilter] = useState('all');

  const filtered = initiatives.filter((i) => {
    if (trackFilter !== 'all' && i.track !== trackFilter) return false;
    if (stageFilter !== 'all' && i.stage !== stageFilter) return false;
    if (rewardFilter !== 'all' && i.reward_status !== rewardFilter) return false;
    if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <Paper sx={{ mb: 2 }}>
      <Box sx={{ p: 2, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField size="small" placeholder="Поиск..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ flex: 1, minWidth: 200 }} />
      </Box>
      <Box sx={{ px: 2, pb: 1, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <Typography variant="caption" sx={{ color: '#666', fontWeight: 600 }}>Направление:</Typography>
        <Chip label="Все" onClick={() => setTrackFilter('all')} sx={{ bgcolor: trackFilter === 'all' ? '#1a237e' : '#f5f5f5', color: trackFilter === 'all' ? 'white' : '#333', fontSize: '0.7rem', cursor: 'pointer' }} />
        {TRACKS.map((track) => (
          <Chip key={track.id} label={`${track.icon} ${track.label}`} onClick={() => setTrackFilter(track.id)} sx={{ bgcolor: trackFilter === track.id ? '#1a237e' : '#f5f5f5', color: trackFilter === track.id ? 'white' : '#333', fontSize: '0.7rem', cursor: 'pointer' }} />
        ))}
        <Typography variant="caption" sx={{ color: '#666', fontWeight: 600, ml: 1 }}>Этап:</Typography>
        <Chip label="Все" onClick={() => setStageFilter('all')} sx={{ bgcolor: stageFilter === 'all' ? '#1a237e' : '#f5f5f5', color: stageFilter === 'all' ? 'white' : '#333', fontSize: '0.7rem', cursor: 'pointer' }} />
        <Chip label="Слёт 11 декабря" onClick={() => setStageFilter('forum_offline')} sx={{ bgcolor: stageFilter === 'forum_offline' ? '#1a237e' : '#e3f2fd', color: stageFilter === 'forum_offline' ? 'white' : '#1565c0', fontSize: '0.7rem', cursor: 'pointer' }} />
        <Chip label="Онлайн до слёта" onClick={() => setStageFilter('pre_forum')} sx={{ bgcolor: stageFilter === 'pre_forum' ? '#1a237e' : '#f5f5f5', color: stageFilter === 'pre_forum' ? 'white' : '#333', fontSize: '0.7rem', cursor: 'pointer' }} />
        <Chip label="Новые после слёта" onClick={() => setStageFilter('post_forum')} sx={{ bgcolor: stageFilter === 'post_forum' ? '#1a237e' : '#e8f5e9', color: stageFilter === 'post_forum' ? 'white' : '#2e7d32', fontSize: '0.7rem', cursor: 'pointer' }} />
        <Typography variant="caption" sx={{ color: '#666', fontWeight: 600, ml: 1 }}>БЛГ:</Typography>
        <Chip label="Все" onClick={() => setRewardFilter('all')} sx={{ bgcolor: rewardFilter === 'all' ? '#1a237e' : '#f5f5f5', color: rewardFilter === 'all' ? 'white' : '#333', fontSize: '0.7rem', cursor: 'pointer' }} />
        <Chip label="Не начислено" onClick={() => setRewardFilter('none')} sx={{ bgcolor: rewardFilter === 'none' ? '#1a237e' : '#f5f5f5', color: rewardFilter === 'none' ? 'white' : '#333', fontSize: '0.7rem', cursor: 'pointer' }} />
        <Chip label="К начислению" onClick={() => setRewardFilter('eligible')} sx={{ bgcolor: rewardFilter === 'eligible' ? '#1a237e' : '#fff3e0', color: rewardFilter === 'eligible' ? 'white' : '#e65100', fontSize: '0.7rem', cursor: 'pointer' }} />
        <Chip label="Выплачено" onClick={() => setRewardFilter('minted')} sx={{ bgcolor: rewardFilter === 'minted' ? '#1a237e' : '#e8f5e9', color: rewardFilter === 'minted' ? 'white' : '#2e7d32', fontSize: '0.7rem', cursor: 'pointer' }} />
      </Box>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: '#f5f5f5' }}>
              <TableCell>#</TableCell>
              <TableCell>Направление</TableCell>
              <TableCell>Название</TableCell>
              <TableCell>Местоположение</TableCell>
              <TableCell>Этап</TableCell>
              <TableCell>Статус</TableCell>
              <TableCell>TON-кошелёк</TableCell>
              <TableCell>БЛГ</TableCell>
              <TableCell>Период</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((init) => (
              <TableRow key={init.id} sx={{ '&:hover': { bgcolor: '#f5f5f5' } }}>
                <TableCell sx={{ fontWeight: 700, color: '#1a237e' }}>{init.id}</TableCell>
                <TableCell>
                  <Chip label={getTrackLabel(init.track)} size="small" sx={{ bgcolor: getTrackColor(init.track), color: 'white', fontSize: '0.7rem' }} />
                </TableCell>
                <TableCell>{init.title}</TableCell>
                <TableCell>{init.location_audience}</TableCell>
                <TableCell>{init.stage || '\u2014'}</TableCell>
                <TableCell><StatusCell initiative={init} onUpdate={onUpdate} /></TableCell>
                <TableCell>{init.wallet_masked || '\u2014'}</TableCell>
                <TableCell>{init.reward_status || 'none'}</TableCell>
                <TableCell>
                  {init.target_quarter_start && init.target_quarter_end
                    ? `${init.target_quarter_start}–${init.target_quarter_end}`
                    : init.target_year || '\u2014'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

// --- Sync Section ---

function SyncSection({ pin, initiatives, onUpdate }: { pin: string; initiatives: Initiative[]; onUpdate: (id: number, data: any) => void }) {
  const [syncStatus, setSyncStatus] = useState<any>(null);
  const [syncResult, setSyncResult] = useState('');
  const [minting, setMinting] = useState(false);
  const [mintProgress, setMintProgress] = useState(0);

  useEffect(() => {
    loadSyncStatus();
  }, [pin]);

  const loadSyncStatus = async () => {
    try {
      const data = await fetchSyncStatus(pin);
      setSyncStatus(data);
    } catch { /* ignore */ }
  };

  const handleSyncFrom = async () => {
    setSyncResult('Загрузка из Supabase...');
    try {
      const data = await syncFromSupabase(pin);
      setSyncResult(`Импортировано: ${data.imported}, Пропущено: ${data.skipped}`);
      loadSyncStatus();
    } catch { setSyncResult('Error loading'); }
  };

  const handleSyncTo = async () => {
    setSyncResult('Загрузка в Supabase...');
    try {
      const data = await syncToSupabase(pin);
      setSyncResult(`Синхронизировано: ${data.synced}, Ошибок: ${data.errors.length}`);
      loadSyncStatus();
    } catch { setSyncResult('Ошибка загрузки'); }
  };

  const handleExportSync = async () => {
    const blob = await exportSync(pin);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sync-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSync = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setSyncResult('Importing...');
    try {
      const data = await importSyncFn(pin, e.target.files[0]);
      setSyncResult(`Imported: ${data.imported}, Skipped: ${data.skipped}`);
    } catch { setSyncResult('Ошибка импорта'); }
  };

  const handleExportBlago = async () => {
    const blob = await exportBlagoRewards(pin);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'blago-rewards.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportDAO = async () => {
    const data = {
      strategy: 'one-wallet-one-vote',
      jetton_master: DAO_JETTON_MASTER,
      decimals: DAO_DECIMALS,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dao-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleMassMint = async () => {
    const eligible = initiatives.filter((i) => i.reward_status === 'eligible');
    if (eligible.length === 0) {
      toast.error('Нет инициатив с статусом "К начислению"');
      return;
    }
    setMinting(true);
    setMintProgress(0);
    let completed = 0;
    for (const init of eligible) {
      try {
        await onUpdate(init.id, { reward_status: 'minted' });
        completed++;
      } catch { /* ignore individual failures */ }
      setMintProgress(Math.round((completed / eligible.length) * 100));
    }
    setMinting(false);
    toast.success(`Отмечено ${completed} из ${eligible.length} инициатив как начисленные`);
  };

  return (
    <Box sx={{ mt: 2 }}>
      <Paper sx={{ p: 2, mb: 2, bgcolor: '#e8eaf6', borderRadius: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Синхронизация с Supabase</Typography>
        {syncStatus ? (
          <Typography variant="body2" sx={{ mb: 1, color: syncStatus.supabase_connected ? '#4caf50' : '#f44336' }}>
            {syncStatus.supabase_connected
              ? `Подключено к Supabase | Онлайн: ${syncStatus.supabase_count} | Локально: ${syncStatus.local_count} | Несинхр: ${syncStatus.unsynced_local}`
              : 'Supabase недоступен'}
          </Typography>
        ) : (
          <Typography variant="body2" sx={{ mb: 1, color: '#666' }}>Подключение...</Typography>
        )}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" size="small" onClick={handleSyncFrom}>Загрузить из Supabase</Button>
          <Button variant="outlined" size="small" onClick={handleSyncTo}>Загрузить в Supabase</Button>
        </Box>
        {syncResult && <Typography variant="caption" sx={{ mt: 1, display: 'block' }}>{syncResult}</Typography>}
      </Paper>

      <Paper sx={{ p: 2, mb: 2, bgcolor: '#fff3e0', borderRadius: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Массовые операции</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant="outlined"
            size="small"
            onClick={handleMassMint}
            disabled={minting}
            sx={{ fontSize: '0.75rem' }}
          >
            {minting ? 'Обработка...' : 'Отметить все как начисленные'}
          </Button>
          {minting && <LinearProgress variant="determinate" value={mintProgress} sx={{ flex: 1, minWidth: 100, height: 6, borderRadius: 3 }} />}
        </Box>
      </Paper>

      <Paper sx={{ p: 2, mb: 2, bgcolor: '#fff3e0', borderRadius: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Экспорт</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" size="small" onClick={handleExportSync}>Скачать пакет синхронизации</Button>
          <Button variant="outlined" size="small" onClick={handleExportBlago}>Экспорт наград БЛГ</Button>
          <Button variant="outlined" size="small" onClick={handleExportDAO}>Экспорт DAO JSON</Button>
        </Box>
        <Box sx={{ mt: 1 }}>
          <Typography variant="caption" sx={{ display: 'block', mb: 0.5 }}>Загрузить пакет синхронизации:</Typography>
          <input type="file" accept=".json" onChange={handleImportSync} />
        </Box>
      </Paper>
    </Box>
  );
}

// --- Main Admin Page ---

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [pin] = useState(FORUM_PIN);
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('kms100_admin_auth');
    if (saved) setAuthenticated(true);
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    const load = async () => {
      try {
        const data = await adminInitiatives(pin);
        setInitiatives(data);
      } catch { /* ignore */ }
    };
    load();
  }, [authenticated, pin]);

  const handleUpdate = async (id: number, data: any) => {
    try {
      const success = await updateInitiative(pin, id, data);
      if (success) {
        setInitiatives((prev) => prev.map((i) => i.id === id ? { ...i, ...data } : i));
        toast.success('Успешно обновлено');
      }
    } catch (e: any) {
      toast.error(e.message || 'Ошибка обновления');
    }
  };

  const handleToggleState = async (open: boolean) => {
    try {
      const success = await updateState(pin, open);
      if (success) {
        setIsOpen(open);
        toast.success(open ? 'Открыто' : 'Закрыто');
      }
    } catch (e: any) {
      toast.error(e.message || 'Не удалось обновить состояние');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('kms100_admin_auth');
    setAuthenticated(false);
  };

  if (!authenticated) return <PinAuth onAuthenticated={() => setAuthenticated(true)} />;

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, color: '#1a237e' }}>Панель администратора</Typography>
        <Button variant="outlined" onClick={handleLogout}>Выйти</Button>
      </Box>
      <StatusBar isOpen={isOpen} onToggle={handleToggleState} />
      <AdminTable initiatives={initiatives} onUpdate={handleUpdate} />
      <SyncSection pin={pin} initiatives={initiatives} onUpdate={handleUpdate} />
    </Box>
  );
}
