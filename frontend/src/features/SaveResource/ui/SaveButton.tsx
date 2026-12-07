import BookmarkBorder from '@mui/icons-material/BookmarkBorder';
import Check from '@mui/icons-material/Check';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { visuallyHidden } from '@mui/utils';
import type { Resource } from '@/entities/resource';
import { targetSize } from '@/shared/theme/tokens';
import { Button } from '@/shared/ui';
import { useSaveResource } from '../api/useSaveResource';
import type { SaveState } from '../model/saveState';

const savedSx = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  minBlockSize: targetSize,
  paddingInline: 4,
  borderRadius: 1,
  typography: 'button',
  backgroundColor: 'primary.light',
  color: 'ome.textBrand',
} as const;

function buttonText(state: SaveState): string {
  if (state.kind === 'saving') return 'Saving…';
  if (state.kind === 'failed') return 'Try again';
  return 'Save';
}

function Saved({ cmsUrl }: { cmsUrl: string | null }) {
  if (!cmsUrl) {
    return (
      <Box role="status" sx={savedSx}>
        <Check aria-hidden fontSize="small" />
        Saved
      </Box>
    );
  }
  return (
    <Box component="a" href={cmsUrl} target="_blank" rel="noopener" sx={{ ...savedSx, textDecoration: 'none' }}>
      <Check aria-hidden fontSize="small" />
      Saved
      <Box component="span" sx={visuallyHidden}>
        , open it in your library (new tab)
      </Box>
    </Box>
  );
}

// Whether the library has the resource already comes with #355: until then every row starts at Save
export function SaveButton({ resource }: { resource: Pick<Resource, 'channel' | 'id' | 'title'> }) {
  const { state, save } = useSaveResource(resource);

  if (state.kind === 'saved') return <Saved cmsUrl={state.cmsUrl} />;

  const failure = state.kind === 'failed' ? state : null;
  return (
    <Stack spacing={1} sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}>
      {(!failure || failure.canRetry) && (
        <Button
          variant="secondary"
          startIcon={<BookmarkBorder aria-hidden />}
          onClick={save}
          disabled={state.kind === 'saving'}
          // The visible text first, then the title: the rows hold many buttons with the same text
          aria-label={`${buttonText(state)}: ${resource.title}`}
        >
          {buttonText(state)}
        </Button>
      )}
      {failure && (
        <Typography role="alert" variant="body2" color="error">
          {failure.message}
        </Typography>
      )}
    </Stack>
  );
}
