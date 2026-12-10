import HomeOutlined from '@mui/icons-material/HomeOutlined';
import Box from '@mui/material/Box';
import { targetSize } from '@/shared/theme/tokens';

export function NodeLibraryLabel() {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        minBlockSize: targetSize,
        paddingInline: 4,
        borderRadius: 1,
        border: 1,
        borderColor: 'divider',
        color: 'text.secondary',
        typography: 'button',
        whiteSpace: 'nowrap',
      }}
    >
      <HomeOutlined aria-hidden fontSize="small" />
      Your library
    </Box>
  );
}
