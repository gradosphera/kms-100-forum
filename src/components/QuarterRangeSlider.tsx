import { useState, useCallback, useEffect } from 'react';
import {
  Box,
  Typography,
} from '@mui/material';
import { TOTAL_QUARTERS, QUARTER_START_YEAR, QUARTER_END_YEAR, quarterToLabel } from '@/config/env';

interface QuarterRangeSliderProps {
  value: { start: number; end: number };
  onChange: (value: { start: number; end: number }) => void;
  error?: boolean;
  helperText?: string;
}

const SLIDER_HEIGHT = 32;
const TICK_WIDTH = 28;
const HANDLE_SIZE = 20;

export default function QuarterRangeSlider({ value, onChange, error, helperText }: QuarterRangeSliderProps) {
  const [dragging, setDragging] = useState<'start' | 'end' | null>(null);

  const startPercent = ((value.start - 1) / (TOTAL_QUARTERS - 1)) * 100;
  const endPercent = ((value.end - 1) / (TOTAL_QUARTERS - 1)) * 100;

  const handlePointerDown = useCallback(
    (handle: 'start' | 'end') => (e: React.PointerEvent) => {
      e.preventDefault();
      setDragging(handle);
    },
    []
  );

  useEffect(() => {
    if (!dragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const slider = document.getElementById('quarter-slider-track');
      if (!slider) return;

      const rect = slider.getBoundingClientRect();
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
      const ratio = x / rect.width;
      const quarterNum = Math.round(ratio * (TOTAL_QUARTERS - 1)) + 1;
      const clamped = Math.max(1, Math.min(TOTAL_QUARTERS, quarterNum));

      if (dragging === 'start') {
        const newStart = Math.min(clamped, value.end);
        onChange({ start: newStart, end: Math.max(newStart, value.end) });
      } else {
        const newEnd = Math.max(clamped, value.start);
        onChange({ start: Math.min(value.start, newEnd), end: newEnd });
      }
    };

    const handlePointerUp = () => {
      setDragging(null);
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp);
    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragging, value.end, value.start, onChange]);

  const errorState = error || value.end < value.start || value.start < 1 || value.end > TOTAL_QUARTERS;

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5, color: '#333' }}>
        Срок реализации *
      </Typography>

      {/* Range display */}
      <Box
        sx={{
          bgcolor: errorState ? '#ffebee' : '#e8f5e9',
          border: `1px solid ${errorState ? '#ef9a9a' : '#a5d6a7'}`,
          borderRadius: 2,
          p: 1.5,
          mb: 2,
          textAlign: 'center',
        }}
      >
        <Typography variant="body1" sx={{ fontWeight: 600, color: errorState ? '#c62828' : '#2e7d32' }}>
          {quarterToLabel(value.start)} — {quarterToLabel(value.end)}
        </Typography>
        <Typography variant="caption" sx={{ color: '#666', display: 'block', mt: 0.3 }}>
          {value.end - value.start + 1} {value.end - value.start + 1 === 1 ? 'квартал' : value.end - value.start + 1 < 5 ? 'квартала' : 'кварталов'}
        </Typography>
      </Box>

      {/* Slider track */}
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          height: SLIDER_HEIGHT + HANDLE_SIZE,
          mb: 1,
        }}
      >
        {/* Background track */}
        <Box
          id="quarter-slider-track"
          sx={{
            position: 'absolute',
            top: HANDLE_SIZE / 2,
            left: 0,
            right: 0,
            height: SLIDER_HEIGHT,
            bgcolor: '#f5f5f5',
            borderRadius: 2,
            border: '1px solid #e0e0e0',
            cursor: 'pointer',
          }}
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
            const ratio = x / rect.width;
            const quarterNum = Math.round(ratio * (TOTAL_QUARTERS - 1)) + 1;
            const clamped = Math.max(1, Math.min(TOTAL_QUARTERS, quarterNum));

            // Determine which handle is closer
            const startDist = Math.abs(clamped - value.start);
            const endDist = Math.abs(clamped - value.end);
            if (startDist <= endDist) {
              onChange({ start: clamped, end: Math.max(clamped, value.end) });
            } else {
              onChange({ start: Math.min(clamped, value.end), end: clamped });
            }
          }}
        >
          {/* Selected range */}
          <Box
            sx={{
              position: 'absolute',
              top: 2,
              bottom: 2,
              left: `calc(${startPercent}% + ${HANDLE_SIZE / 2 - 4}px)`,
              width: `calc(${endPercent - startPercent}% - ${HANDLE_SIZE - 8}px)`,
              bgcolor: 'linear-gradient(90deg, #4caf50, #2196f3)',
              background: 'linear-gradient(90deg, #4caf50, #2196f3)',
              borderRadius: 1,
              opacity: 0.3,
            }}
          />

          {/* Quarter ticks */}
          {Array.from({ length: TOTAL_QUARTERS }, (_, i) => {
            const q = i + 1;
            const inRange = q >= value.start && q <= value.end;
            const yearChange = i > 0 && (i % 4 === 0);
            return (
              <Box
                key={q}
                sx={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${(i / (TOTAL_QUARTERS - 1)) * 100}%`,
                  width: TICK_WIDTH,
                  ml: `calc(${(i / (TOTAL_QUARTERS - 1)) * 100}% - ${TICK_WIDTH / 2}px)`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Box
                  sx={{
                    width: 4,
                    height: 8,
                    bgcolor: inRange ? '#4caf50' : '#bdbdbd',
                    borderRadius: 1,
                    mb: 0.3,
                  }}
                />
                <Typography
                  variant="caption"
                  sx={{
                    fontSize: '0.55rem',
                    color: inRange ? '#2e7d32' : '#999',
                    fontWeight: inRange ? 600 : 400,
                    display: { xs: 'none', sm: 'block' },
                  }}
                >
                  {yearChange ? QUARTER_START_YEAR + (i / 4) : ''}
                </Typography>
              </Box>
            );
          })}

          {/* Start handle */}
          <Box
            onPointerDown={handlePointerDown('start')}
            sx={{
              position: 'absolute',
              top: HANDLE_SIZE / 2 - 4,
              left: `calc(${startPercent}% - ${HANDLE_SIZE / 2 + 2}px)`,
              width: HANDLE_SIZE,
              height: SLIDER_HEIGHT + 8,
              bgcolor: '#4caf50',
              border: '2px solid white',
              borderRadius: '50%',
              boxShadow: 2,
              cursor: 'ew-resize',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2,
              transition: dragging === 'start' ? 'none' : 'left 0.1s',
              '&:hover': { bgcolor: '#388e3c' },
            }}
          >
            <Typography variant="caption" sx={{ color: 'white', fontWeight: 700, fontSize: '0.6rem' }}>
              {value.start}
            </Typography>
          </Box>

          {/* End handle */}
          <Box
            onPointerDown={handlePointerDown('end')}
            sx={{
              position: 'absolute',
              top: HANDLE_SIZE / 2 - 4,
              left: `calc(${endPercent}% - ${HANDLE_SIZE / 2 + 2}px)`,
              width: HANDLE_SIZE,
              height: SLIDER_HEIGHT + 8,
              bgcolor: '#2196f3',
              border: '2px solid white',
              borderRadius: '50%',
              boxShadow: 2,
              cursor: 'ew-resize',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2,
              transition: dragging === 'end' ? 'none' : 'left 0.1s',
              '&:hover': { bgcolor: '#1976d2' },
            }}
          >
            <Typography variant="caption" sx={{ color: 'white', fontWeight: 700, fontSize: '0.6rem' }}>
              {value.end}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Year labels */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 0.5 }}>
        <Typography variant="caption" sx={{ color: '#999' }}>
          Q1 {QUARTER_START_YEAR}
        </Typography>
        <Typography variant="caption" sx={{ color: '#999' }}>
          Q4 {QUARTER_END_YEAR}
        </Typography>
      </Box>

      {helperText && (
        <Typography variant="caption" sx={{ color: errorState ? '#c62828' : '#666', mt: 0.5, display: 'block' }}>
          {helperText}
        </Typography>
      )}
    </Box>
  );
}
