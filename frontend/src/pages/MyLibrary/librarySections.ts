import { LIBRARY_SECTIONS, type LibrarySection } from '@/shared/config/routes';

// The sub-pages of the OERX My Library, kept so its links and bookmarks still land somewhere
const OLD_SECTIONS = new Map<string, LibrarySection>(
  Object.entries({
    main: 'saved',
    'subscribed-collections': 'subscribed',
    'subscribed-preferences': 'subscribed',
    'subscribed-updates': 'subscribed',
    'shared-collections': 'shared',
    'shared-preferences': 'shared',
    'shared-updates': 'shared',
  }),
);

function isSection(segment: string): segment is LibrarySection {
  return (LIBRARY_SECTIONS as readonly string[]).includes(segment);
}

// The section the segment of the URL names, also by its old name, or null when it names none
export function librarySectionOf(segment: string): LibrarySection | null {
  if (isSection(segment)) return segment;
  return OLD_SECTIONS.get(segment) ?? null;
}

export function sectionLabel(section: LibrarySection, libraryName: string | undefined): string {
  switch (section) {
    case 'saved':
      return 'Saved';
    case 'subscribed':
      return 'Subscribed';
    case 'shared':
      return libraryName ? `Shared by ${libraryName}` : 'Shared';
    default: {
      const unhandled: never = section;
      return unhandled;
    }
  }
}
