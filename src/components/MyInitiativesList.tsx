import { useState, useEffect } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { Initiative, fetchUserInitiatives } from '@/services/dataAdapter';
import InitiativeCard from '@/components/InitiativeCard';

interface MyInitiativesListProps {
  onOpenDetail?: (init: Initiative) => void;
}

export default function MyInitiativesList({ onOpenDetail }: MyInitiativesListProps) {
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

  const handleOpenDetail = (init: Initiative) => {
    if (onOpenDetail) {
      onOpenDetail(init);
    }
  };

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
        <InitiativeCard key={init.id} initiative={init} onOpenDetail={handleOpenDetail} />
      ))}
    </Box>
  );
}
