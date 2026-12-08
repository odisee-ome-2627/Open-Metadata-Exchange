import { Link } from 'react-router';
import { resourcePathFromDetailUrl } from '@/shared/config/routes';

// The props that make an element open the page of a resource, or none when the API sent no
// usable detailURL: then the title is shown without a link instead of a link that does nothing.
export function resourceLinkProps(resource: { id?: unknown; detailURL?: string | null }) {
  const to = resourcePathFromDetailUrl(resource.detailURL);
  if (!to) {
    console.error('Resource without a usable detailURL', resource.id, resource.detailURL);
    return {};
  }
  return { component: Link, to };
}
