import { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Typography,
  Collapse,
  Chip,
  Button,
} from '@mui/material';
import { TonConnectUI, useTonWallet } from '@tonconnect/ui-react';
import { validateTonAddress, maskTonAddress } from '@/services/dataAdapter';

// --- Types ---

interface TonConnectBlockProps {
  onWalletChange: (address: string) => void;
}

// --- Custom wallets config ---

async function loadWalletsConfig(): Promise<any[]> {
  try {
    const res = await fetch('/wallets-v2.json');
    if (!res.ok) throw new Error('Failed to load wallets');
    const wallets: any[] = await res.json();
    return wallets.map((w) => ({
      ...w,
      image: w.image.startsWith('http')
        ? w.image
        : window.location.origin + w.image,
    }));
  } catch {
    return [
      {
        name: 'Кошелёк',
        image: window.location.origin + '/wallet-icons/gradospherawallet.svg',
        href: 'gradospherawallet',
        platform: ['ios', 'android', 'chrome', 'safari'],
        universalUrl: '',
        bridgeUrl: 'https://bridge.tonapi.io/bridge',
      },
    ];
  }
}

// --- Safe wallet hook ---

function useSafeTonWallet(): ReturnType<typeof useTonWallet> | undefined {
  try {
    return useTonWallet();
  } catch {
    return undefined;
  }
}

// --- Component ---

export default function TonConnectBlock({ onWalletChange }: TonConnectBlockProps) {
  const wallet = useSafeTonWallet();
  const [manualAddress, setManualAddress] = useState<string>('');
  const [manualError, setManualError] = useState<string>('');

  const [showManual, setShowManual] = useState(false);
  const [walletsConfigured, setWalletsConfigured] = useState(false);

  // Initialize TonConnect with custom wallets config
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const wallets = await loadWalletsConfig();
        if (!mounted) return;

        (TonConnectUI as any).setWalletsConfig({ wallets });
        setWalletsConfigured(true);
      } catch {
        // Config load failed, continue without custom wallets
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Handle TON Connect wallet connection
  useEffect(() => {
    if (wallet) {
      const address = wallet.account.address;
      setManualAddress(address);
      setManualError('');
      localStorage.setItem('kms100_ton_wallet', address);
      onWalletChange(address);
    }
  }, [wallet, onWalletChange]);

  // Restore saved wallet from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('kms100_ton_wallet');
    if (saved) {
      setManualAddress(saved);
      onWalletChange(saved);
    }
  }, [onWalletChange]);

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

        {/* TonConnect button */}
        {walletsConfigured && !wallet && (
          <Box
            sx={{
              mb: 2,
              '& > div': {
                width: '100%',
                justifyContent: 'center',
              },
            }}
          >
            <div id="ton-connect-button" />
          </Box>
        )}

        {/* Connected status */}
        {wallet && (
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

        <Collapse in={showManual}>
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
        </Collapse>
      </CardContent>
    </Card>
  );
}
