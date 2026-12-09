import Check from '@mui/icons-material/Check';
import MuiButton, { type ButtonProps as MuiButtonProps } from '@mui/material/Button';
import type { AnchorHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps
  extends Omit<MuiButtonProps, 'variant' | 'color'>, Pick<AnchorHTMLAttributes<HTMLAnchorElement>, 'target' | 'rel'> {
  variant?: ButtonVariant;
  done?: boolean;
}

const muiVariant: Record<ButtonVariant, MuiButtonProps['variant']> = {
  primary: 'contained',
  secondary: 'outlined',
  ghost: 'text',
};

export function Button({ variant = 'primary', done = false, startIcon, ...props }: ButtonProps) {
  return (
    <MuiButton
      variant={muiVariant[done ? 'primary' : variant]}
      color="primary"
      startIcon={done ? <Check aria-hidden /> : startIcon}
      {...props}
    />
  );
}
