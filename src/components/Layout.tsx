import { useState, useEffect, useRef, createContext, useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box,
  Container,
  Paper,
  Tabs,
  Tab,
  Typography,
  
} from '@mui/material';
import { Initiative } from '@/services/dataAdapter';
import InitiativeDetailPanel from '@/components/InitiativeDetailPanel';

// --- Tab Context ---

interface TabContextValue {
  tabValue: number;
  setTabValue: (v: number) => void;
}

const TabContext = createContext<TabContextValue>({ tabValue: 0, setTabValue: () => {} });

function useTabContext() {
  return useContext(TabContext);
}

// --- Initiative Detail Context ---

interface DetailContextValue {
  selectedInitiative: Initiative | null;
  setSelectedInitiative: (init: Initiative | null) => void;
}

const DetailContext = createContext<DetailContextValue>({
  selectedInitiative: null,
  setSelectedInitiative: () => {},
});

function useDetailContext() {
  return useContext(DetailContext);
}

export { useTabContext, useDetailContext };

// --- Types ---

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tabpanel-${index}`}
      aria-labelledby={`tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

// --- Stage banner ---

function StageBanner({ stage }: { stage: string }) {
  const messages: Record<string, string> = {
    PRE_FORUM: '📋 Предварительный сбор инициатив к Слёту городских сообществ 11 декабря',
    POST_FORUM: '📋 Сбор и мониторинг инициатив к 100-летию Комсомольска-на-Амуре (2027–2032)',
    FORUM_OFFLINE: '📍 Режим офлайн-форума',
  };

  const message = messages[stage];
  if (!message) return null;

  return (
    <Box
      sx={{
        bgcolor: '#fff3e0',
        color: '#e65100',
        px: 2,
        py: 1.5,
        textAlign: 'center',
        fontSize: '0.95rem',
        fontWeight: 600,
        borderBottom: '2px solid #ff9800',
      }}
    >
      {message}
    </Box>
  );
}

// --- Layout ---

interface LayoutProps {
  stage: string;
  children: React.ReactNode;
}

export default function Layout({ stage, children }: LayoutProps) {
  const [searchParams] = useSearchParams();
  const embedMode = searchParams.get('embed') === 'true';
  // isMobile removed - unused
  const [tabValue, setTabValue] = useState(0);
  const [selectedInitiative, setSelectedInitiative] = useState<Initiative | null>(null);

  // Initialize Telegram WebApp
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp) {
      (window as any).Telegram.WebApp.ready();
      (window as any).Telegram.WebApp.expand();
    }
  }, []);

  // Iframe resize reporting via ResizeObserver
  const resizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sendResize = () => {
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
      resizeTimerRef.current = setTimeout(() => {
        window.parent.postMessage({ type: 'kms-forum-resize', height: document.body.scrollHeight }, '*');
      }, 500);
    };
    const observer = new ResizeObserver(sendResize);
    observer.observe(document.body);
    sendResize();
    return () => {
      observer.disconnect();
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
    };
  }, []);

  // Auto-switch tab based on route
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;
      if (hash === '#list') {
        setTabValue(1);
      } else if (hash === '#my') {
        setTabValue(2);
      } else {
        setTabValue(0);
      }
    }
  }, []);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    if (newValue === 0) {
      window.location.hash = '';
    } else if (newValue === 1) {
      window.location.hash = 'list';
    } else {
      window.location.hash = 'my';
    }
  };

  return (
    <DetailContext.Provider value={{ selectedInitiative, setSelectedInitiative }}>
      <Box
        sx={{
          minHeight: '100vh',
          bgcolor: 'background.default',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Stage banner */}
        {!embedMode && <StageBanner stage={stage} />}

        {/* Header */}
        {!embedMode && (
          <Box
            sx={{
              bgcolor: 'primary.main',
              color: 'white',
              py: { xs: 1.5, sm: 2 },
              px: { xs: 2, sm: 3 },
            }}
          >
            <Container maxWidth="sm" sx={{ textAlign: 'center' }}>
              <Typography
                variant="h5"
                component="h1"
                sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.5rem' } }}
              >
                Слёт городских сообществ
              </Typography>
              <Typography
                variant="body2"
                sx={{ opacity: 0.85, fontSize: { xs: '0.8rem', sm: '0.9rem' } }}
              >
                «Вызов 100-летия» — Комсомольск-на-Амуре
              </Typography>
            </Container>
          </Box>
        )}

        {/* Tabs */}
        {!embedMode && (
          <Paper elevation={0} sx={{ borderBottom: 2, borderColor: 'divider' }}>
            <Container maxWidth="sm">
              <Tabs
                value={tabValue}
                onChange={handleTabChange}
                variant="fullWidth"
                textColor="primary"
                indicatorColor="primary"
              >
                <Tab label="Подать инициативу" />
                <Tab
                  label={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      Уже предложенные идеи
                    </Box>
                  }
                />
                <Tab label="Мои инициативы" />
              </Tabs>
            </Container>
          </Paper>
        )}

        {/* Main content */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <TabContext.Provider value={{ tabValue, setTabValue }}>
            {embedMode ? children : (
              <>
                <TabPanel value={tabValue} index={0}>
                  {children}
                </TabPanel>
                <TabPanel value={tabValue} index={1}>
                  {children}
                </TabPanel>
                <TabPanel value={tabValue} index={2}>
                  {children}
                </TabPanel>
              </>
            )}
          </TabContext.Provider>
        </Box>

        {/* Toast notifications handled by react-hot-toast globally */}
      </Box>

      {/* Global detail panel portal */}
      <InitiativeDetailPanel initiative={selectedInitiative} onClose={() => setSelectedInitiative(null)} />
    </DetailContext.Provider>
  );
}
