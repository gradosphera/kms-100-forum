import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Typography,
  Button,
  Chip,
  Collapse,
  Paper,
  LinearProgress,
} from '@mui/material';
import {
  ChevronLeft,
  ChevronRight,
  ExpandMore,
  ExpandLess,
  LocationOn,
} from '@mui/icons-material';
import toast from 'react-hot-toast';
import {
  TRACKS,
  TAGS,
  LOCATIONS,
  AUDIENCE_OPTIONS,
  AUDIENCE_ICONS,
  APP_STAGE,
  quarterToRange,
  getTrackIcon,
  getTrackLabel,
  getTrackById,
  TrackOption,
} from '@/config/env';
import {
  Initiative,
  fetchCaptcha,
  submitInitiative,
  fetchPublicInitiatives,
  fetchStatus,
} from '@/services/dataAdapter';
import { getFromCache, setToCache, cacheKey } from '@/services/cache';
import TonConnectBlock from '@/components/TonConnectBlock';
import { useTabContext, useDetailContext } from '@/components/Layout';
import TrackSelector from '@/components/TrackSelector';
import QuarterRangeSlider from '@/components/QuarterRangeSlider';
import MyInitiativesList from '@/components/MyInitiativesList';
import InitiativeCard from '@/components/InitiativeCard';
import LoadingSkeleton from '@/components/LoadingSkeleton';

type WizardStep = 1 | 2 | 3 | 'success';

interface WizardState {
  selectedTrack: string | null;
  title: string;
  location: string;
  audience: string[];
  result: string;
  quarterStart: number;
  quarterEnd: number;
}

function DuplicateHint({ matches }: { matches: Initiative[] }) {
  const [expanded, setExpanded] = useState(true);
  if (matches.length === 0) return null;
  return (
    <Paper variant="outlined" sx={{ borderColor: '#ffcc80', bgcolor: '#fff3e0', borderRadius: 2, mt: 1 }}>
      <Box sx={{ p: 1.5, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 600, color: '#e65100', fontSize: '0.85rem' }} onClick={() => setExpanded(!expanded)}>
        <span>Похожие идеи, которые уже предложили:</span>
        {expanded ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
      </Box>
      <Collapse in={expanded}>
        <Box sx={{ px: 2, pb: 1.5 }}>
          {matches.slice(0, 3).map((m) => {
            const period = m.target_quarter_start && m.target_quarter_end
              ? quarterToRange(m.target_quarter_start, m.target_quarter_end)
              : m.target_year || '';
            return (
              <Box key={m.id} sx={{ py: 0.5, borderBottom: '1px solid #ffe0b2', fontSize: '0.8rem', color: '#bf360c' }}>
                {'•'} #{m.id} «{m.title}» — {period}
              </Box>
            );
          })}
        </Box>
      </Collapse>
    </Paper>
  );
}

function TagCloud({ track, onTagClick }: { track: string; onTagClick: (tag: string) => void }) {
  const tags = TAGS[track] || [];
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
      {tags.map((tag) => (
        <Chip key={tag} label={tag} onClick={() => onTagClick(tag)} sx={{ bgcolor: '#e8eaf6', borderColor: '#c5cae9', color: '#1a237e', fontSize: '0.75rem', '&:hover': { bgcolor: '#c5cae9' } }} />
      ))}
    </Box>
  );
}

function LocationRadioGroup({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {LOCATIONS.map((loc) => (
        <Box key={loc} onClick={() => onChange(loc)} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, border: '2px solid', borderColor: value === loc ? 'primary.main' : '#e0e0e0', borderRadius: 2, cursor: 'pointer', transition: 'all 0.2s', bgcolor: value === loc ? '#e8eaf6' : 'transparent', '&:hover': { borderColor: 'primary.main' } }}>
          <input type="radio" name="location" value={loc} checked={value === loc} onChange={() => onChange(loc)} style={{ accentColor: '#1a237e' }} />
          <LocationOn sx={{ fontSize: 18, color: value === loc ? 'primary.main' : '#999' }} />
          <Typography variant="body2">{loc}</Typography>
        </Box>
      ))}
    </Box>
  );
}

function AudienceCheckboxes({ value, onChange }: { value: string[]; onChange: (vals: string[]) => void }) {
  const toggle = (val: string) => {
    const next = value.includes(val) ? value.filter((v) => v !== val) : [...value, val];
    onChange(next);
  };
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
      {AUDIENCE_OPTIONS.map((opt) => {
        const selected = value.includes(opt);
        return (
          <Chip key={opt} label={`${AUDIENCE_ICONS[opt]} ${opt}`} onClick={() => toggle(opt)} sx={{ bgcolor: selected ? 'primary.main' : '#f5f5f5', color: selected ? 'white' : '#333', border: '2px solid', borderColor: selected ? 'primary.main' : '#e0e0e0', fontSize: '0.8rem', '&:hover': { bgcolor: selected ? 'primary.dark' : '#e8eaf6' } }} />
        );
      })}
    </Box>
  );
}

// --- Track Info Card ---

function TrackInfoCard({ track }: { track: TrackOption }) {
  return (
    <Paper
      sx={{
        p: 2.5,
        mb: 3,
        bgcolor: '#f0f7ff',
        border: '1px solid #bbdefb',
        borderRadius: 2,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <Typography variant="h3" sx={{ fontSize: '2.2rem' }}>{track.icon}</Typography>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#1a237e', lineHeight: 1.2 }}>{track.label}</Typography>
          <Typography variant="body2" sx={{ color: '#666' }}>{track.description}</Typography>
        </Box>
      </Box>

      <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#1565c0', mb: 1 }}>
        📋 Вопросы для обсуждения:
      </Typography>
      <Box sx={{ mb: 2, pl: 1 }}>
        {track.questions.map((q, i) => (
          <Typography key={i} variant="body2" sx={{ color: '#333', mb: 0.5, lineHeight: 1.5 }}>
            {'•'} {q}
          </Typography>
        ))}
      </Box>

      <Box sx={{ bgcolor: '#e8f5e9', border: '1px solid #a5d6a7', borderRadius: 2, p: 1.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#2e7d32', mb: 0.5 }}>
          🎯 Ожидаемый результат:
        </Typography>
        <Typography variant="body2" sx={{ color: '#1b5e20', lineHeight: 1.5 }}>{track.expectedResult}</Typography>
      </Box>
    </Paper>
  );
}

function Step1({ state, setState, onNext }: { state: WizardState; setState: React.Dispatch<React.SetStateAction<WizardState>>; onNext: () => void }) {
  return (
    <>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 2, color: '#1a237e' }}>Выберите направление</Typography>
      <TrackSelector
        value={state.selectedTrack || undefined}
        onChange={(trackId) => setState((s) => ({ ...s, selectedTrack: trackId }))}
        error={!state.selectedTrack}
        helperText={!state.selectedTrack ? 'Выберите направление для инициативы' : ''}
      />
      <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
        <Button variant="contained" fullWidth size="large" disabled={!state.selectedTrack} onClick={onNext} endIcon={<ChevronRight />} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>Далее</Button>
      </Box>
    </>
  );
}

function Step2({ state, setState, onBack, onNext }: { state: WizardState; setState: React.Dispatch<React.SetStateAction<WizardState>>; onBack: () => void; onNext: () => void }) {
  const [duplicates, setDuplicates] = useState<Initiative[]>([]);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const handleTitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    setState((s) => ({ ...s, title: value }));
    if (debounceTimer) clearTimeout(debounceTimer);
    if (value.length >= 4) {
      const timer = setTimeout(async () => {
        try {
          const all = await fetchPublicInitiatives(state.selectedTrack || undefined, 50);
          const words = value.match(/\w{4,}/g);
          if (!words || words.length === 0) return;
          const matches = all.filter((init) => words.some((word) => init.title.toLowerCase().includes(word.toLowerCase())));
          setDuplicates(matches);
        } catch { /* ignore */ }
      }, 300);
      debounceTimer = timer;
    } else { setDuplicates([]); }
  }, [state.selectedTrack]);

  const handleTagClick = (tag: string) => { setState((s) => ({ ...s, title: (s.title + ' ' + tag).trim() })); };

  return (
    <>
      {state.selectedTrack && (
        <TrackInfoCard track={getTrackById(state.selectedTrack)!} />
      )}
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 2, color: '#1a237e' }}>Расскажите подробнее</Typography>
      <TextField fullWidth multiline rows={4} label="Суть инициативы *" value={state.title} onChange={handleTitleChange} placeholder="Например: Создать пешеходную тропу от парка им. Гагарина до набережной с информационными стендами об истории города..." required sx={{ mb: 2 }} />
      <Typography variant="caption" sx={{ color: '#999', display: 'block', mb: 2 }}>
        Опишите конкретную идею: что именно хотите реализовать и почему это важно для города
      </Typography>
      {state.selectedTrack && <TagCloud track={state.selectedTrack} onTagClick={handleTagClick} />}
      <DuplicateHint matches={duplicates} />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 3, mb: 1, color: '#333' }}>Где и для кого?</Typography>
      <Typography variant="caption" sx={{ color: '#999', display: 'block', mb: 1 }}>
        Укажите территорию, на которой будет реализована инициатива
      </Typography>
      <LocationRadioGroup value={state.location} onChange={(val) => setState((s) => ({ ...s, location: val }))} />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 3, mb: 1, color: '#333' }}>Целевая аудитория</Typography>
      <AudienceCheckboxes value={state.audience} onChange={(vals) => setState((s) => ({ ...s, audience: vals }))} />
      <Typography variant="caption" sx={{ color: '#999', display: 'block', mb: 1 }}>
        Выберите всех, кто будет пользоваться результатом инициативы
      </Typography>
      <TextField fullWidth multiline rows={3} label="Ожидаемый результат" value={state.result} onChange={(e) => setState((s) => ({ ...s, result: e.target.value }))} placeholder="Например: Будет обустроено 5 км пешеходной маршрутной сети с навигацией и информационными указателями..." sx={{ mt: 3, mb: 2 }} />
      <Typography variant="caption" sx={{ color: '#999', display: 'block', mb: 2 }}>
        Измеримый результат: что конкретно изменится в городе после реализации
      </Typography>
      <QuarterRangeSlider
        value={{ start: state.quarterStart, end: state.quarterEnd }}
        onChange={(q) => setState((s) => ({ ...s, quarterStart: q.start, quarterEnd: q.end }))}
        error={!state.quarterStart || !state.quarterEnd}
        helperText={!state.quarterStart ? 'Укажите период реализации' : ''}
      />
      <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
        <Button variant="outlined" fullWidth size="large" startIcon={<ChevronLeft />} onClick={onBack}>Назад</Button>
        <Button variant="contained" fullWidth size="large" disabled={!state.title || !state.location || !state.quarterStart || !state.quarterEnd} endIcon={<ChevronRight />} onClick={onNext} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>Далее</Button>
      </Box>
    </>
  );
}

function Step3({ state, walletAddress, setWalletAddress, onBack, onSuccess }: { state: WizardState; walletAddress: string; setWalletAddress: (addr: string) => void; onBack: () => void; onSuccess: () => void }) {
  const [captcha, setCaptcha] = useState<{ question: string; answer: number; session_id: string } | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  const [showBlago, setShowBlago] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchCaptcha().then(setCaptcha).catch(() => {});
  }, []);

  const handleWalletChange = useCallback((addr: string) => { setWalletAddress(addr); }, [setWalletAddress]);

  const handleSubmit = async () => {
    if (captcha && parseInt(captchaAnswer) !== captcha.answer) {
      setCaptchaError('Неверный ответ на капчу');
      const newCaptcha = await fetchCaptcha().catch(() => null);
      if (newCaptcha) setCaptcha(newCaptcha);
      return;
    }
    setSubmitting(true);
    try {
      // Get or generate user_id
      let userId = localStorage.getItem('kms100_user_id');
      if (!userId) {
        userId = crypto.randomUUID();
        localStorage.setItem('kms100_user_id', userId);
      }
      const body: any = {
        track: state.selectedTrack!,
        title: state.title,
        location_audience: state.location + (state.audience.length ? ' · ' + state.audience.join(', ') : ''),
        expected_result: state.result,
        target_quarter_start: state.quarterStart,
        target_quarter_end: state.quarterEnd,
        user_id: userId,
        ton_wallet: walletAddress || null,
        stage: APP_STAGE !== 'FORUM_OFFLINE' ? APP_STAGE.toLowerCase().replace(/_/g, '_') : undefined,
      };
      // Map quarters to legacy target_year for backward compatibility
      if (state.quarterStart && state.quarterEnd) {
        const startYear = 2027 + Math.floor((state.quarterStart - 1) / 4);
        const endYear = 2027 + Math.floor((state.quarterEnd - 1) / 4);
        body.target_year = startYear === endYear ? String(startYear) : `${startYear}–${endYear}`;
      }
      if (captcha) { body.captcha_session = captcha.session_id; body.captcha_answer = parseInt(captchaAnswer); }
      await submitInitiative(body);
      toast.success('Спасибо! Ваша идея принята!');
      onSuccess();
    } catch (e: any) {
      console.error('Submit error:', e);
      let msg = e.message || 'Ошибка отправки';

      // Handle timeout and network errors
      if (e.name === 'TimeoutError' || e.message.includes('Failed to fetch') || e.message.includes('fetch failed')) {
        msg = 'Сервер не отвечает. Проверьте интернет и попробуйте снова.';
      }
      // Supabase IP block / rate limit indicator
      if (e.message.includes('429') || e.message.includes('rate limit') || e.message.includes('Too Many Requests')) {
        msg = 'Слишком много запросов. Подождите минуту и попробуйте снова.';
      }
      // Supabase constraint errors
      if (msg.includes('null value in column') || msg.includes('violates')) {
        msg = 'Ошибка сервера. Попробуйте через минуту.';
      }
      // Captcha errors
      if (msg.includes('капч') || msg.includes('Капч')) {
        setCaptchaError(msg);
        const newCaptcha = await fetchCaptcha().catch(() => null);
        if (newCaptcha) setCaptcha(newCaptcha);
      } else {
        toast.error(msg);
      }
    } finally { setSubmitting(false); }
  };

  const previewLines = [
    { label: 'Площадка', value: getTrackIcon(state.selectedTrack!) + ' ' + getTrackLabel(state.selectedTrack!) },
    { label: 'Суть инициативы', value: state.title },
    { label: 'Где и для кого', value: state.location + (state.audience.length ? ' · ' + state.audience.join(', ') : '') },
    { label: 'Ожидаемый результат', value: state.result || '—' },
    { label: 'Срок реализации', value: quarterToRange(state.quarterStart, state.quarterEnd) },
  ];

  return (
    <>
      {state.selectedTrack && (
        <TrackInfoCard track={getTrackById(state.selectedTrack)!} />
      )}
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 2, color: '#1a237e' }}>Проверьте и отправьте</Typography>
      <Paper sx={{ bgcolor: '#f5f7fa', borderRadius: 2, p: 2, mb: 2 }}>
        {previewLines.map((line) => (
          <Box key={line.label} sx={{ mb: 1.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: '#666', display: 'block' }}>{line.label}</Typography>
            <Typography variant="body2" sx={{ color: '#333' }}>{line.value}</Typography>
          </Box>
        ))}
      </Paper>
      <Card sx={{ borderColor: '#4caf50', borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 2 }}>
          <Typography variant="subtitle1" sx={{ color: '#2e7d32', fontWeight: 600, mb: 1 }}>
            💎 Жетон «Благо» (BLG)
          </Typography>
          <Typography variant="body2" sx={{ color: '#388e3c', mb: 2, lineHeight: 1.5 }}>
            Необязательно. Укажите TON-кошельк, если хотите получить вознаграждение в жетонах Благо (BLG) после рассмотрения инициативы и участвовать в голосовании ДАО «Градосфера».
          </Typography>
          <Button size="small" onClick={() => setShowBlago(!showBlago)} sx={{ mb: 1, textTransform: 'none' }}>
            {showBlago ? 'Скрыть ручной ввод' : 'Или введите адрес вручную'}
          </Button>
          <Collapse in={showBlago}>
            <TonConnectBlock onWalletChange={handleWalletChange} />
          </Collapse>
        </CardContent>
      </Card>
      {captcha && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
            Решите пример для подтверждения
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Typography variant="h6" sx={{ color: '#1a237e', whiteSpace: 'nowrap' }}>{captcha.question}</Typography>
            <TextField size="small" type="number" value={captchaAnswer} onChange={(e) => { setCaptchaAnswer(e.target.value); setCaptchaError(''); }} placeholder="Ответ" sx={{ width: 120 }} />
          </Box>
          {captchaError && <Typography variant="caption" sx={{ color: '#c62828', mt: 0.5, display: 'block' }}>{captchaError}</Typography>}
        </Box>
      )}
      {submitting && <LinearProgress sx={{ mb: 2 }} />}
      <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
        <Button variant="outlined" fullWidth size="large" startIcon={<ChevronLeft />} onClick={onBack}>
          Назад
        </Button>
        <Button variant="contained" fullWidth size="large" disabled={submitting} onClick={handleSubmit} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>
          {submitting ? 'Отправка...' : 'Отправить инициативу'}
        </Button>
      </Box>
    </>
  );
}

function InitiativesList({ trackFilter, setTrackFilter, onOpenDetail }: { trackFilter: string; setTrackFilter: (t: string) => void; onOpenDetail: (init: Initiative) => void }) {
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicInitiatives(
        trackFilter !== 'all' ? trackFilter : undefined,
        100,
        undefined,
        showAll ? undefined : 'approved'
      );
      setInitiatives(data);
      if (data.length > 0) {
        setToCache(cacheKey(trackFilter !== 'all' ? trackFilter : undefined, showAll), data);
      }
    } catch (e: any) {
      console.error('Failed to load initiatives:', e);
      // On error, try to restore from cache
      const key = cacheKey(trackFilter !== 'all' ? trackFilter : undefined, showAll);
      const cached = getFromCache<Initiative[]>(key);
      if (cached && cached.length > 0) {
        console.log('Restoring from cache:', cached.length, 'items');
        setInitiatives(cached);
        setLoading(false);
        return;
      }
      if (e.name === 'TimeoutError' || e.message?.includes('timed out')) {
        setError('Сервер не отвечает. Проверьте интернет и нажмите «Повторить».');
      } else {
        setError('Не удалось загрузить инициативы. Нажмите «Повторить».');
      }
    } finally {
      setLoading(false);
    }
  }, [trackFilter, showAll]);

  // Initial load: try cache first, then fetch fresh data
  useEffect(() => {
    let cancelled = false;
    const key = cacheKey(trackFilter !== 'all' ? trackFilter : undefined, showAll);
    const cached = getFromCache<Initiative[]>(key);

    if (cached && cached.length > 0 && !cancelled) {
      setInitiatives(cached);
      setLoading(false);
      setError(null);
    }

    // Always fetch fresh data in background
    load();
  }, [load]);

  const filtered = initiatives.filter((i) => {
    if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) return <LoadingSkeleton count={3} />;

  if (error) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <Typography variant="body2" sx={{ color: '#f44336', mb: 2 }}>{error}</Typography>
        <Button variant="outlined" size="small" onClick={load}>Повторить</Button>
      </Box>
    );
  }

  if (filtered.length === 0) {
    return <Typography sx={{ textAlign: 'center', py: 4, color: '#666' }}>Инициатив пока нет</Typography>;
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <Typography variant="body2" sx={{ color: '#666' }}>
          Показано: {showAll ? 'все статусы' : 'только одобренные'}
        </Typography>
        <Chip
          label={showAll ? 'Одобренные' : 'Все'}
          onClick={() => setShowAll(!showAll)}
          size="small"
          sx={{
            bgcolor: showAll ? '#f5f5f5' : '#e8f5e9',
            color: showAll ? '#333' : '#2e7d32',
            border: showAll ? '1px solid #e0e0e0' : '1px solid #a5d6a7',
            fontSize: '0.7rem',
            height: 24,
            cursor: 'pointer',
          }}
        />
      </Box>
      <TextField
        fullWidth
        placeholder="Поиск..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 2 }}
      />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Chip label="Все" onClick={() => setTrackFilter('all')} sx={{ bgcolor: trackFilter === 'all' ? '#1a237e' : '#f5f5f5', color: trackFilter === 'all' ? 'white' : '#333', fontSize: '0.8rem' }} />
        {TRACKS.map((track) => (
          <Chip
            key={track.id}
            label={`${track.icon} ${track.label}`}
            onClick={() => setTrackFilter(track.id)}
            sx={{
              bgcolor: trackFilter === track.id ? '#1a237e' : '#f5f5f5',
              color: trackFilter === track.id ? 'white' : '#333',
              fontSize: '0.8rem',
            }}
          />
        ))}
      </Box>
      {filtered.map((init) => (
        <InitiativeCard key={init.id} initiative={init} onOpenDetail={onOpenDetail} />
      ))}
    </Box>
  );
}

export default function ParticipantPage() {
  const { tabValue, setTabValue } = useTabContext();
  const { setSelectedInitiative } = useDetailContext();
  const [searchParams] = useSearchParams();
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [wizardState, setWizardState] = useState<WizardState>({
    selectedTrack: null,
    title: '',
    location: '',
    audience: [],
    result: '',
    quarterStart: 1,
    quarterEnd: 4,
  });
  const [walletAddress, setWalletAddress] = useState('');
  const [isClosed, setIsClosed] = useState(false);
  const [trackFilter, setTrackFilter] = useState('all');

  // Auto-select track from URL (?track=...)
  useEffect(() => {
    const track = searchParams.get('track');
    if (track) {
      const validTracks = TRACKS.map((t) => t.id);
      if (validTracks.includes(track)) {
        setWizardState((s) => ({ ...s, selectedTrack: track }));
        setTrackFilter(track);
        setTabValue(0);
      }
    }
  }, [searchParams, setTabValue]);

  useEffect(() => {
    let cancelled = false;
    fetchStatus().then((res) => {
      if (!cancelled && !res.is_open) setIsClosed(true);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const handleNext2 = () => {
    if (!wizardState.title || !wizardState.location || !wizardState.quarterStart || !wizardState.quarterEnd) {
      toast.error('Заполните все обязательные поля');
      return;
    }
    setWizardStep(3);
  };

  const resetWizard = () => {
    setWizardStep(1);
    setWizardState({ selectedTrack: null, title: '', location: '', audience: [], result: '', quarterStart: 1, quarterEnd: 4 });
    setWalletAddress('');
  };

  if (isClosed) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, bgcolor: '#fff3e0', borderRadius: 2, border: '2px solid #ff9800' }}>
        <Typography variant="h5" sx={{ color: '#e65100', fontWeight: 700, mb: 1 }}>Приём закрыт</Typography>
        <Typography variant="body2" sx={{ color: '#bf360c' }}>Сбор инициатив временно закрыт. Попробуйте позже.</Typography>
      </Box>
    );
  }

  if (wizardStep === 'success') {
    return (
      <Box>
        <Paper sx={{ bgcolor: '#e8f5e9', borderRadius: 2, p: 3, mb: 2, textAlign: 'center' }}>
          <Typography variant="h5" sx={{ color: '#2e7d32', fontWeight: 700, mb: 1 }}>Спасибо! Ваша идея принята!</Typography>
          <Typography variant="h3" sx={{ color: '#1b5e20', fontWeight: 800 }}>#Успех</Typography>
        </Paper>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button variant="outlined" fullWidth size="large" onClick={() => setTabValue(1)}>Все идеи</Button>
          <Button variant="contained" fullWidth size="large" onClick={resetWizard} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>Подать ещё</Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      {tabValue === 0 && (
        <Paper sx={{ p: 3, borderRadius: 2, bgcolor: 'white' }}>
          <Box sx={{ display: 'flex', gap: 1, mb: 3 }}>
            <Box sx={{ flex: 1, height: 4, bgcolor: wizardStep >= 1 ? '#1a237e' : '#e0e0e0', borderRadius: 2 }} />
            <Box sx={{ flex: 1, height: 4, bgcolor: wizardStep > 1 ? '#4caf50' : wizardStep === 1 ? '#1a237e' : '#e0e0e0', borderRadius: 2 }} />
            <Box sx={{ flex: 1, height: 4, bgcolor: wizardStep > 2 ? '#4caf50' : wizardStep === 2 ? '#1a237e' : '#e0e0e0', borderRadius: 2 }} />
          </Box>
          {wizardStep === 1 && <Step1 state={wizardState} setState={setWizardState} onNext={() => setWizardStep(2)} />}
          {wizardStep === 2 && <Step2 state={wizardState} setState={setWizardState} onBack={() => setWizardStep(1)} onNext={handleNext2} />}
          {wizardStep === 3 && <Step3 state={wizardState} walletAddress={walletAddress} setWalletAddress={setWalletAddress} onBack={() => setWizardStep(2)} onSuccess={() => { setWizardStep('success'); setWizardState({ selectedTrack: null, title: '', location: '', audience: [], result: '', quarterStart: 1, quarterEnd: 4 }); setWalletAddress(''); }} />}
        </Paper>
      )}

      {tabValue === 1 && <InitiativesList trackFilter={trackFilter} setTrackFilter={setTrackFilter} onOpenDetail={setSelectedInitiative} />}
      {tabValue === 2 && <MyInitiativesList onOpenDetail={setSelectedInitiative} />}
    </Box>
  );
}
