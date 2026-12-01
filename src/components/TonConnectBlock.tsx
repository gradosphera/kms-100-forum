import { useState, useCallback, useEffect } from 'react';
import {
  Card,
  CardContent,
  TextField,
  Typography,
  Chip,
  Button,
} from '@mui/material';
import { validateTonAddress, maskTonAddress } from '@/services/dataAdapter';

interface TonConnectBlockProps {
  onWalletChange: (address: string) => void;
}

export default function TonConnectBlock({ onWalletChange }: TonConnectBlockProps) {
  const [manualAddress, setManualAddress] = useState<string>('');
  const [manualError, setManualError] = useState<string>('');
  const [showManual, setShowManual] = useState(false);

  // Restore saved wallet from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('kms100_ton_wallet');
    if (saved) {
      setManualAddress(saved);
    }
  }, []);

  // Handle manual address input
  const handleManualChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value.trim();
      setManualAddress(value);
      setManualError('');

      if (value) {
        const { valid, error } = validateTonAddress(value);
        if (!valid) {
          setManualError(error);
          onWalletChange('');
        } else {
          localStorage.setItem('kms100_ton_wallet', value);
          onWalletChange(value);
        }
      } else {
        localStorage.removeItem('kms100_ton_wallet');
        onWalletChange('');
      }
    },
    [onWalletChange]
  );

  const maskedAddress = maskTonAddress(manualAddress);

  return (
    <Card variant="outlined" sx={{ borderColor: '#4caf50', borderRadius: 2, mb: 2 }}>
      <CardContent sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ color: '#2e7d32', fontWeight: 600, mb: 1 }}>
          💎 Жетон «Благо» (BLG)
        </Typography>
        <Typography variant="body2" sx={{ color: '#388e3c', mb: 2, lineHeight: 1.5 }}>
          Необязательно. Укажите TON-кошелёк, если хотите получить вознаграждение
          в жетонах Благо (BLG) после рассмотрения инициативы и участвовать
          в голосовании ДАО «Градосфера».
        </Typography>

        {/* Connected status */}
        {manualAddress && !manualError && (
          <Chip
            label={`Подключён: ${maskedAddress}`}
            color="success"
            size="small"
            sx={{ mb: 2 }}
          />
        )}

        {/* Manual input toggle */}
        <Button
          size="small"
          onClick={() => setShowManual(!showManual)}
          sx={{ mb: 1, textTransform: 'none' }}
        >
          {showManual ? 'Скрыть ручной ввод' : 'Или введите адрес вручную'}
        </Button>

        {showManual && (
          <TextField
            fullWidth
            label="Адрес TON-кошелька (UQ... / EQ...)"
            value={manualAddress}
            onChange={handleManualChange}
            placeholder="UQ..."
            error={!!manualError}
            helperText={manualError || '48 символов, Base64URL'}
            inputProps={{ maxLength: 48, style: { fontSize: '0.9rem' } }}
            sx={{ mt: 1 }}
          />
        )}
      </CardContent>
    </Card>
  );
}
