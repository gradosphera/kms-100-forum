import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Typography,
  Button,
  Grid,
  Chip,
  Collapse,
  Paper,
} from '@mui/material';
import {
  ChevronLeft,
  ChevronRight,
  ExpandMore,
  ExpandLess,
  LocationOn,
  CalendarToday,
} from '@mui/icons-material';
import toast from 'react-hot-toast';
import {
  TRACKS,
  TRACK_ICONS,
  TRACK_COLORS,
  TAGS,
  LOCATIONS,
  YEARS,
  AUDIENCE_OPTIONS,
  AUDIENCE_ICONS,
  APP_STAGE,
} from '@/config/env';
import {
  Initiative,
  fetchCaptcha,
  submitInitiative,
  fetchPublicInitiatives,
  fetchStatus,
  fetchStats,
} from '@/services/dataAdapter';
import TonConnectBlock from '@/components/TonConnectBlock';

type WizardStep = 1 | 2 | 3 | 'success';

interface WizardState {
  selectedTrack: string | null;
  title: string;
  location: string;
  audience: string[];
  result: string;
  year: string;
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
          {matches.slice(0, 3).map((m) => (
            <Box key={m.id} sx={{ py: 0.5, borderBottom: '1px solid #ffe0b2', fontSize: '0.8rem', color: '#bf360c' }}>
              {'\u2022'} #{m.id} \u00AB{m.title}\u00BB \u2014 {m.target_year}
            </Box>
          ))}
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

function YearRadioGroup({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {YEARS.map((yr) => (
        <Box key={yr} onClick={() => onChange(yr)} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, border: '2px solid', borderColor: value === yr ? 'primary.main' : '#e0e0e0', borderRadius: 2, cursor: 'pointer', transition: 'all 0.2s', bgcolor: value === yr ? '#e8eaf6' : 'transparent', '&:hover': { borderColor: 'primary.main' } }}>
          <input type="radio" name="year" value={yr} checked={value === yr} onChange={() => onChange(yr)} style={{ accentColor: '#1a237e' }} />
          <CalendarToday sx={{ fontSize: 18, color: value === yr ? 'primary.main' : '#999' }} />
          <Typography variant="body2">{yr}</Typography>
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

function Step1({ state, setState }: { state: WizardState; setState: React.Dispatch<React.SetStateAction<WizardState>> }) {
  return (
    <>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 2, color: '#1a237e' }}>Выберите площадку</Typography>
      <Grid container spacing={2}>
        {Object.entries(TRACKS).map(([key, label]) => {
          const selected = state.selectedTrack === key;
          return (
            <Grid item xs={6} key={key}>
              <Box onClick={() => setState((s) => ({ ...s, selectedTrack: key }))} sx={{ p: 2, border: '2px solid', borderColor: selected ? 'primary.main' : '#e0e0e0', borderRadius: 2, cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s', bgcolor: selected ? '#e8eaf6' : '#fafafa', '&:hover': { borderColor: 'primary.main', bgcolor: '#e8eaf6' } }}>
                <Typography variant="h3" sx={{ mb: 1 }}>{TRACK_ICONS[key]}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, color: '#333', fontSize: '0.85rem' }}>{label}</Typography>
              </Box>
            </Grid>
          );
        })}
      </Grid>
      <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
        <Button variant="contained" fullWidth size="large" disabled={!state.selectedTrack} endIcon={<ChevronRight />} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>Далее</Button>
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
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 2, color: '#1a237e' }}>Расскажите подробнее</Typography>
      <TextField fullWidth multiline rows={4} label="Суть инициативы *" value={state.title} onChange={handleTitleChange} placeholder="Опишите вашу идею..." required sx={{ mb: 2 }} />
      {state.selectedTrack && <TagCloud track={state.selectedTrack} onTagClick={handleTagClick} />}
      <DuplicateHint matches={duplicates} />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 3, mb: 1, color: '#333' }}>Где и для кого?</Typography>
      <LocationRadioGroup value={state.location} onChange={(val) => setState((s) => ({ ...s, location: val }))} />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 3, mb: 1, color: '#333' }}>Целевая аудитория</Typography>
      <AudienceCheckboxes value={state.audience} onChange={(vals) => setState((s) => ({ ...s, audience: vals }))} />
      <TextField fullWidth multiline rows={3} label="Ожидаемый результат" value={state.result} onChange={(e) => setState((s) => ({ ...s, result: e.target.value }))} placeholder="Что изменится благодаря вашей инициативе?" sx={{ mt: 3, mb: 2 }} />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 1, mb: 1, color: '#333' }}>Срок реализации</Typography>
      <YearRadioGroup value={state.year} onChange={(val) => setState((s) => ({ ...s, year: val }))} />
      <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
        <Button variant="outlined" fullWidth size="large" startIcon={<ChevronLeft />} onClick={onBack}>Назад</Button>
        <Button variant="contained" fullWidth size="large" disabled={!state.title || !state.location || !state.year} endIcon={<ChevronRight />} onClick={onNext} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>Далее</Button>
      </Box>
    </>
  );
}

function Step3({ state, walletAddress, setWalletAddress, onBack }: { state: WizardState; walletAddress: string; setWalletAddress: (addr: string) => void; onBack: () => void }) {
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
      const body: any = {
        track: state.selectedTrack!,
        title: state.title,
        location_audience: state.location + (state.audience.length ? ' \u00b7 ' + state.audience.join(', ') : ''),
        expected_result: state.result,
        target_year: state.year,
        ton_wallet: walletAddress || null,
      };
      if (APP_STAGE !== 'FORUM_OFFLINE') body.stage = APP_STAGE.toLowerCase().replace(/_/g, '_');
      if (captcha) { body.captcha_session = captcha.session_id; body.captcha_answer = parseInt(captchaAnswer); }
      await submitInitiative(body);
      toast.success('\u0421\u043f\u0430\u0441\u0438\u0431\u043e! \u0412\u0430\u0448\u0430 \u0438\u0434\u0435\u044f \u043f\u0440\u0438\u043d\u044f\u0442\u0430!');
    } catch (e: any) {
      const msg = e.message || '\u041e\u0448\u0438\u0431\u043a\u0430 \u043e\u0442\u043f\u0440\u0430\u0432\u043a\u0438';
      if (msg.includes('\u043a\u0430\u043f\u0447') || msg.includes('\u041a\u0430\u043f\u0447')) {
        setCaptchaError(msg);
        const newCaptcha = await fetchCaptcha().catch(() => null);
        if (newCaptcha) setCaptcha(newCaptcha);
      } else {
        toast.error(msg);
      }
    } finally { setSubmitting(false); }
  };

  const previewLines = [
    { label: '\u041f\u043b\u043e\u0449\u0430\u0434\u043a\u0430', value: TRACK_ICONS[state.selectedTrack!] + ' ' + TRACKS[state.selectedTrack!] },
    { label: '\u0421\u0443\u0442\u044c \u0438\u043d\u0438\u0446\u0438\u0430\u0442\u0438\u0432\u044b', value: state.title },
    { label: '\u0413\u0434\u0435 \u0438 \u0434\u043b\u044f \u043a\u043e\u0433\u043e', value: state.location + (state.audience.length ? ' \u00b7 ' + state.audience.join(', ') : '') },
    { label: '\u041e\u0436\u0438\u0434\u0430\u0435\u043c\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442', value: state.result || '\u2014' },
    { label: '\u0421\u0440\u043e\u043a \u0440\u0435\u0430\u043b\u0438\u0437\u0430\u0446\u0438\u0438', value: state.year },
  ];

  return (
    <>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 2, color: '#1a237e' }}>\u041f\u0440\u043e\u0432\u0435\u0440\u044c\u0442\u0435 \u0438 \u043e\u0442\u043f\u0440\u0430\u0432\u044c\u0442\u0435</Typography>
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
            \ud83d\udc8e \u0416\u0435\u0442\u043e\u043d \u00AB\u0411\u043b\u0430\u0433\u043e\u00BB (BLG)
          </Typography>
          <Typography variant="body2" sx={{ color: '#388e3c', mb: 2, lineHeight: 1.5 }}>
            \u041d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e. \u0423\u043a\u0430\u0436\u0438\u0442\u0435 TON-\u043a\u043e\u0448\u0435\u043b\u044c\u043a, \u0435\u0441\u043b\u0438 \u0445\u043e\u0442\u0438\u0442\u0435 \u043f\u043e\u043b\u0443\u0447\u0438\u0442\u044c \u0432\u043e\u0437\u043d\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043d\u0438\u0435 \u0432 \u0436\u0435\u0442\u043e\u043d\u0430\u0445 \u0411\u043b\u0430\u0433\u043e (BLG) \u043f\u043e\u0441\u043b\u0435 \u0440\u0430\u0441\u0441\u043c\u043e\u0442\u0440\u0435\u043d\u0438\u044f \u0438\u043d\u0438\u0446\u0438\u0430\u0442\u0438\u0432\u044b \u0438 \u0443\u0447\u0430\u0441\u0442\u0432\u043e\u0432\u0430\u0442\u044c \u0432 \u0433\u043e\u043b\u043e\u0441\u043e\u0432\u0430\u043d\u0438\u0438 \u0414\u0410\u041e \u00AB\u0413\u0440\u0430\u0434\u043e\u0441\u0444\u0435\u0440\u0430\u00BB.
          </Typography>
          <Button size="small" onClick={() => setShowBlago(!showBlago)} sx={{ mb: 1, textTransform: 'none' }}>
            {showBlago ? '\u0421\u043a\u0440\u044b\u0442\u044c \u0440\u0443\u0447\u043d\u043e\u0439 \u0432\u0432\u043e\u0434' : '\u0418\u043b\u0438 \u0432\u0432\u0435\u0434\u0438\u0442\u0435 \u0430\u0434\u0440\u0435\u0441 \u0432\u0440\u0443\u0447\u043d\u0443\u044e'}
          </Button>
          <Collapse in={showBlago}>
            <TonConnectBlock onWalletChange={handleWalletChange} />
          </Collapse>
        </CardContent>
      </Card>
      {captcha && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
            \u0420\u0435\u0448\u0438\u0442\u0435 \u043f\u0440\u0438\u043c\u0435\u0440 \u0434\u043b\u044f \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u0438\u044f
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Typography variant="h6" sx={{ color: '#1a237e', whiteSpace: 'nowrap' }}>{captcha.question}</Typography>
            <TextField size="small" type="number" value={captchaAnswer} onChange={(e) => { setCaptchaAnswer(e.target.value); setCaptchaError(''); }} placeholder="\u041e\u0442\u0432\u0435\u0442" sx={{ width: 120 }} />
          </Box>
          {captchaError && <Typography variant="caption" sx={{ color: '#c62828', mt: 0.5, display: 'block' }}>{captchaError}</Typography>}
        </Box>
      )}
      <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
        <Button variant="outlined" fullWidth size="large" startIcon={<ChevronLeft />} onClick={onBack}>
          \u041d\u0430\u0437\u0430\u0434
        </Button>
        <Button variant="contained" fullWidth size="large" disabled={submitting} onClick={handleSubmit} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>
          {submitting ? '\u041e\u0442\u043f\u0440\u0430\u0432\u043a\u0430...' : '\u041e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0438\u043d\u0438\u0446\u0438\u0430\u0442\u0438\u0432\u0443'}
        </Button>
      </Box>
    </>
  );
}

function InitiativesList({ trackFilter, setTrackFilter }: { trackFilter: string; setTrackFilter: (t: string) => void }) {
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchPublicInitiatives(trackFilter !== 'all' ? trackFilter : undefined, 100);
        setInitiatives(data);
      } catch { /* ignore */ }
      setLoading(false);
    };
    load();
  }, [trackFilter]);

  const filtered = initiatives.filter((i) => {
    if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) return <Typography sx={{ textAlign: 'center', py: 4, color: '#666' }}>Loading...</Typography>;

  if (filtered.length === 0) {
    return <Typography sx={{ textAlign: 'center', py: 4, color: '#666' }}>No initiatives yet</Typography>;
  }

  return (
    <Box>
      <TextField
        fullWidth
        placeholder="Search initiatives..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 2 }}
      />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Chip label="All" onClick={() => setTrackFilter('all')} sx={{ bgcolor: trackFilter === 'all' ? '#1a237e' : '#f5f5f5', color: trackFilter === 'all' ? 'white' : '#333', fontSize: '0.8rem' }} />
        {Object.entries(TRACKS).map(([key, label]) => (
          <Chip
            key={key}
            label={TRACK_ICONS[key] + ' ' + label}
            onClick={() => setTrackFilter(key)}
            sx={{
              bgcolor: trackFilter === key ? '#1a237e' : '#f5f5f5',
              color: trackFilter === key ? 'white' : '#333',
              fontSize: '0.8rem',
            }}
          />
        ))}
      </Box>
      {filtered.map((init) => (
        <Paper key={init.id} sx={{ p: 2, mb: 1, borderRadius: 2, borderLeft: '4px solid', borderColor: TRACK_COLORS[init.track] || '#1a237e' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1a237e' }}>
              #{init.id}
              <Chip label={init.source === 'online' ? 'Online' : 'Offline'} size="small" sx={{ ml: 1, fontSize: '0.7rem', height: 20 }} />
            </Typography>
            <Chip label={init.track} size="small" sx={{ bgcolor: TRACK_COLORS[init.track] || '#1a237e', color: 'white', fontSize: '0.7rem' }} />
          </Box>
          <Typography variant="body2" sx={{ fontWeight: 600, color: '#333', mb: 0.5 }}>{init.title}</Typography>
          <Typography variant="caption" sx={{ color: '#666' }}>{init.location_audience} \u00b7 {init.target_year} \u00b7 {new Date(init.created_at).toLocaleDateString('ru-RU')}</Typography>
          {init.dao_proposal_url && (
            <Box sx={{ mt: 1 }}>
              <a href={init.dao_proposal_url} target="_blank" rel="noopener" style={{ color: '#1a237e', fontSize: '0.8rem', fontWeight: 600, textDecoration: 'none' }}>
                DAO Voting \u2192
              </a>
            </Box>
          )}
        </Paper>
      ))}
    </Box>
  );
}

export default function ParticipantPage() {
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [wizardState, setWizardState] = useState<WizardState>({
    selectedTrack: null,
    title: '',
    location: '',
    audience: [],
    result: '',
    year: '',
  });
  const [walletAddress, setWalletAddress] = useState('');
  const [isClosed, setIsClosed] = useState(false);
  const [tabValue, setTabValue] = useState(0);
  const [trackFilter, setTrackFilter] = useState('all');
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchStatus().then((res) => {
      if (!cancelled && !res.is_open) setIsClosed(true);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadCount = async () => {
      if (cancelled) return;
      try {
        const stats = await fetchStats();
        setTotalCount(stats.total);
      } catch { /* ignore */ }
    };
    loadCount();
    const interval = setInterval(loadCount, 30000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;
      if (hash === '#list') setTabValue(1);
    }
  }, []);

  

  const handleNext2 = () => {
    if (!wizardState.title || !wizardState.location || !wizardState.year) {
      toast.error('Please fill in all required fields');
      return;
    }
    setWizardStep(3);
  };

  

  const resetWizard = () => {
    setWizardStep(1);
    setWizardState({ selectedTrack: null, title: '', location: '', audience: [], result: '', year: '' });
    setWalletAddress('');
  };

  if (isClosed) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, bgcolor: '#fff3e0', borderRadius: 2, border: '2px solid #ff9800' }}>
        <Typography variant="h5" sx={{ color: '#e65100', fontWeight: 700, mb: 1 }}>Submission Closed</Typography>
        <Typography variant="body2" sx={{ color: '#bf360c' }}>Initiative collection is currently closed. Please try again later.</Typography>
      </Box>
    );
  }

  if (wizardStep === 'success') {
    return (
      <Box>
        <Paper sx={{ bgcolor: '#e8f5e9', borderRadius: 2, p: 3, mb: 2, textAlign: 'center' }}>
          <Typography variant="h5" sx={{ color: '#2e7d32', fontWeight: 700, mb: 1 }}>Thank you! Your idea is accepted!</Typography>
          <Typography variant="h3" sx={{ color: '#1b5e20', fontWeight: 800 }}>#Success</Typography>
        </Paper>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button variant="outlined" fullWidth size="large" onClick={() => setTabValue(1)}>View All Ideas</Button>
          <Button variant="contained" fullWidth size="large" onClick={resetWizard} sx={{ bgcolor: '#1a237e', '&:hover': { bgcolor: '#283593' } }}>Submit Another</Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      <Paper elevation={0} sx={{ borderBottom: 2, borderColor: 'divider', mb: 2 }}>
        <Box sx={{ display: 'flex', px: 1 }}>
          <Box sx={{ flex: 1, py: 1.5, textAlign: 'center', cursor: 'pointer', fontWeight: 600, color: tabValue === 0 ? '#1a237e' : '#666', borderBottom: tabValue === 0 ? '3px solid #1a237e' : '3px solid transparent', bgcolor: tabValue === 0 ? '#e8eaf6' : 'transparent' }} onClick={() => setTabValue(0)}>
            Submit Initiative
          </Box>
          <Box sx={{ flex: 1, py: 1.5, textAlign: 'center', cursor: 'pointer', fontWeight: 600, color: tabValue === 1 ? '#1a237e' : '#666', borderBottom: tabValue === 1 ? '3px solid #1a237e' : '3px solid transparent', bgcolor: tabValue === 1 ? '#e8eaf6' : 'transparent' }} onClick={() => setTabValue(1)}>
            Existing Ideas ({totalCount})
          </Box>
        </Box>
      </Paper>

      {tabValue === 0 && (
        <Paper sx={{ p: 3, borderRadius: 2, bgcolor: 'white' }}>
          <Box sx={{ display: 'flex', gap: 1, mb: 3 }}>
            <Box sx={{ flex: 1, height: 4, bgcolor: wizardStep >= 1 ? '#1a237e' : '#e0e0e0', borderRadius: 2 }} />
            <Box sx={{ flex: 1, height: 4, bgcolor: wizardStep > 1 ? '#4caf50' : wizardStep === 1 ? '#1a237e' : '#e0e0e0', borderRadius: 2 }} />
            <Box sx={{ flex: 1, height: 4, bgcolor: wizardStep > 2 ? '#4caf50' : wizardStep === 2 ? '#1a237e' : '#e0e0e0', borderRadius: 2 }} />
          </Box>
          {wizardStep === 1 && <Step1 state={wizardState} setState={setWizardState} />}
          {wizardStep === 2 && <Step2 state={wizardState} setState={setWizardState} onBack={() => setWizardStep(1)} onNext={handleNext2} />}
          {wizardStep === 3 && <Step3 state={wizardState} walletAddress={walletAddress} setWalletAddress={setWalletAddress} onBack={() => setWizardStep(2)} />}
        </Paper>
      )}

      {tabValue === 1 && <InitiativesList trackFilter={trackFilter} setTrackFilter={setTrackFilter} />}
    </Box>
  );
}
