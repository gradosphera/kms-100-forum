import { Box, Skeleton } from '@mui/material';

export default function LoadingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Box>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton
          key={i}
          variant="rounded"
          height={160}
          sx={{ mb: 1, bgcolor: '#f5f5f5' }}
        />
      ))}
    </Box>
  );
}
