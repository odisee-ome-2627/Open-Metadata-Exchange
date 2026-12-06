import { createOmeTheme, pxToRem } from './theme';
import { color, space, type } from './tokens';

describe('createOmeTheme', () => {
  const theme = createOmeTheme();

  test('takes its colours from the tokens', () => {
    expect(theme.palette.primary.main).toBe(color.brand);
    expect(theme.palette.text.primary).toBe(color.text);
    expect(theme.palette.error.main).toBe(color.danger);
    expect(theme.palette.ome.link).toBe(color.link);
  });

  test('takes its type sizes from the tokens, in rem', () => {
    expect(theme.typography.h1.fontSize).toBe(pxToRem(type.pageTitle.size));
    expect(theme.typography.body1.fontSize).toBe(pxToRem(type.body.size));
    expect(theme.typography.overline.textTransform).toBe('uppercase');
  });

  test('spacing(n) is space/n of the tokens', () => {
    expect(theme.spacing(4)).toBe(`${space[4]}px`);
    expect(theme.spacing(7)).toBe(`${space[7]}px`);
  });
});

describe('pxToRem', () => {
  test('divides by the root font size', () => {
    expect(pxToRem(16)).toBe('1rem');
    expect(pxToRem(28)).toBe('1.75rem');
  });
});
