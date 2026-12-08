import Close from '@mui/icons-material/Close';
import Chip from '@mui/material/Chip';
import { alpha } from '@mui/material/styles';
import { transition } from '@/shared/theme';
import { radius } from '@/shared/theme/tokens';

export interface ActiveFilterProps {
  label: string;
  onRemove: () => void;
}

export function ActiveFilter({ label, onRemove }: ActiveFilterProps) {
  return (
    <Chip
      label={label}
      onClick={onRemove}
      onDelete={onRemove}
      deleteIcon={<Close aria-hidden />}
      aria-label={`Remove filter ${label}`}
      sx={(theme) => ({
        blockSize: 32,
        borderRadius: `${radius.full}px`,
        border: `1px solid ${alpha(theme.palette.ome.brand, 0.3)}`,
        backgroundColor: theme.palette.ome.brandTint,
        color: theme.palette.ome.textBrand,
        ...theme.typography.body2,
        fontWeight: 600,
        transition: transition(['background-color', 'border-color']),
        '& .MuiChip-label': { paddingInlineStart: 3, paddingInlineEnd: 2 },
        '&:hover': { backgroundColor: theme.palette.ome.brandTint, borderColor: theme.palette.ome.brand },
        '& .MuiChip-deleteIcon': {
          color: theme.palette.ome.textBrand,
          fontSize: theme.typography.body1.fontSize,
          marginInlineEnd: 2,
        },
      })}
    />
  );
}
