import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { routes } from '@/shared/config/routes';
import { AppLink } from '@/shared/ui';

export interface SiteFooterProps {
  nodeHost: string;
  // The site of the library that runs this node, if it has one
  cmsUrl?: string;
}

// Only when the app runs on its own: inside a CMS page the CMS has its own footer.
export function SiteFooter({ nodeHost, cmsUrl }: SiteFooterProps) {
  return (
    <Stack
      component="footer"
      direction={{ xs: 'column', sm: 'row' }}
      spacing={{ xs: 3, sm: 5 }}
      sx={{ paddingBlock: 5, flexWrap: 'wrap', typography: 'body2' }}
    >
      <Typography variant="body2" color="text.secondary">
        OME node at {nodeHost}
      </Typography>
      <AppLink to={routes.accessibility}>Accessibility statement</AppLink>
      {cmsUrl && <Link href={cmsUrl}>Back to the library website</Link>}
      <Typography variant="body2" color="text.secondary">
        OME {__OME_VERSION__}
      </Typography>
    </Stack>
  );
}
