import { targetSize } from '@/shared/theme/tokens';

// A field of one line as high as a touch target, as in Figma, whatever MUI pads the input with
export const oneLineFieldSx = {
  minBlockSize: targetSize,
  '& .MuiOutlinedInput-input, & .MuiNativeSelect-select': { paddingBlock: 1 },
} as const;
