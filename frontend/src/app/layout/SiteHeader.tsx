import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { routes } from '@/shared/config/routes';
import { AppLink } from '@/shared/ui';

// Only when the app runs on its own: inside a CMS page the CMS has its own header.
export function SiteHeader({ nodeHost }: { nodeHost: string }) {
  return (
    <Stack component="header" direction="row" spacing={3} sx={{ alignItems: 'baseline', paddingBlock: 3 }}>
      <AppLink to={routes.home} variant="h2" underline="none" sx={{ color: 'ome.textBrand' }}>
        OME
      </AppLink>
      <Typography variant="body2" color="text.secondary">
        Node {nodeHost}
      </Typography>
    </Stack>
  );
}
