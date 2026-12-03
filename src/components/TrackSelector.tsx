import { useState } from 'react';
import {
  Box,
  Card,
  Typography,
  Collapse,
} from '@mui/material';
import { ExpandMore, ExpandLess } from '@mui/icons-material';
import { TRACKS } from '@/config/env';

interface TrackSelectorProps {
  value?: string;
  onChange: (trackId: string) => void;
  error?: boolean;
  helperText?: string;
}

export default function TrackSelector({ value, onChange, error, helperText }: TrackSelectorProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5, color: '#333' }}>
        Выберите направление *
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {TRACKS.map((track) => {
          const selected = value === track.id;
          const expanded = expandedId === track.id;
          return (
            <Card
              key={track.id}
              onClick={() => {
                onChange(track.id);
                toggleExpand(track.id);
              }}
              sx={{
                cursor: 'pointer',
                transition: 'all 0.2s',
                border: '2px solid',
                borderColor: selected ? 'primary.main' : expanded ? '#bdbdbd' : '#e0e0e0',
                bgcolor: selected ? '#e8f5e9' : '#fafafa',
                '&:hover': {
                  borderColor: 'primary.main',
                  boxShadow: 2,
                },
              }}
            >
              <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Typography variant="h3" sx={{ fontSize: '2rem' }}>
                  {track.icon}
                </Typography>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1" sx={{ fontWeight: 600, color: '#333' }}>
                    {track.label}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#666' }}>
                    {track.description}
                  </Typography>
                </Box>
                {expanded ? (
                  <ExpandLess sx={{ color: '#666' }} />
                ) : (
                  <ExpandMore sx={{ color: '#666' }} />
                )}
              </Box>
              <Collapse in={expanded}>
                <Box
                  sx={{
                    px: 3,
                    pb: 2,
                    bgcolor: 'white',
                    borderTop: '1px solid #e0e0e0',
                  }}
                >
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 1, color: '#555' }}>
                    Вопросы для обсуждения:
                  </Typography>
                  <Box sx={{ pl: 1.5, mb: 2 }}>
                    {track.questions.map((q, i) => (
                      <Typography
                        key={i}
                        variant="body2"
                        sx={{ color: '#444', mb: 0.5, lineHeight: 1.5 }}
                      >
                        {'•'} {q}
                      </Typography>
                    ))}
                  </Box>
                  <Box
                    sx={{
                      bgcolor: '#e8f5e9',
                      border: '1px solid #a5d6a7',
                      borderRadius: 2,
                      p: 1.5,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <Typography variant="body2" sx={{ fontSize: '1rem' }}>🎯</Typography>
                      <Typography variant="caption" sx={{ fontWeight: 600, color: '#2e7d32' }}>
                        Ожидаемый результат:
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ color: '#1b5e20', fontSize: '0.85rem', lineHeight: 1.5 }}>
                      {track.expectedResult}
                    </Typography>
                  </Box>
                </Box>
              </Collapse>
            </Card>
          );
        })}
      </Box>
      {helperText && (
        <Typography variant="caption" sx={{ color: error ? '#c62828' : '#666', mt: 0.5, display: 'block' }}>
          {helperText}
        </Typography>
      )}
    </Box>
  );
}
