// The new code sees the old pages only through this declaration, so the strict settings do not
// apply to them (tsconfig.legacy.json checks them).
declare module '@legacy' {
  import type { ComponentType } from 'react';

  const LegacyApp: ComponentType;
  export default LegacyApp;
}
