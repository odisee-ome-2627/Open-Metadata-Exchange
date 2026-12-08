import type { Schemas } from '@/api';

export interface Licence {
  name: string;
  url: string | null;
}

export interface ResourceDetail {
  id: number;
  channel: string;
  title: string;
  abstract: string;
  authors: string[];
  subjects: string[];
  levels: string[];
  languages: string[];
  materialTypes: string[];
  published: string | null;
  updated: string | null;
  licence: Licence | null;
  // The page of the resource at its source
  sourceUrl: string | null;
  history: string[];
  // The logo of its channel, for when the channel list is not there
  channelLogo: string | null;
}

const CC_LICENCE = /^CC-(BY(?:-NC)?(?:-ND|-SA)?)-(\d\.\d)$/i;
const CC_ZERO = /^CC0-(\d\.\d)$/i;

// A card names its licence with an SPDX id such as CC-BY-4.0. A reader knows it as CC BY 4.0.
// The node numbers the cards of a channel, and answers anything else with a 422, not a 404
export function isResourceId(id: string): boolean {
  return /^\d+$/.test(id);
}

export function licenceOf(spdx: string): Licence | null {
  const id = spdx.trim();
  if (!id) return null;
  const cc = CC_LICENCE.exec(id);
  if (cc?.[1] && cc[2]) {
    const terms = cc[1].toUpperCase();
    return {
      name: `CC ${terms} ${cc[2]}`,
      url: `https://creativecommons.org/licenses/${terms.toLowerCase()}/${cc[2]}/`,
    };
  }
  const zero = CC_ZERO.exec(id);
  if (zero?.[1]) {
    return { name: `CC0 ${zero[1]}`, url: `https://creativecommons.org/publicdomain/zero/${zero[1]}/` };
  }
  return { name: id, url: null };
}

const WEB_PROTOCOLS = new Set(['http:', 'https:']);

// A card comes from any node: an address without a scheme would open as a path of OME itself
export function webAddressOf(raw: string | null | undefined): string | null {
  if (!raw || !URL.canParse(raw)) return null;
  return WEB_PROTOCOLS.has(new URL(raw).protocol) ? raw : null;
}

export function resourceDetailOf({ resource }: Schemas['ResourcePageResponse']): ResourceDetail {
  return {
    id: resource.id,
    channel: resource.channel,
    title: resource.title,
    abstract: resource.abstract,
    authors: resource.authors,
    subjects: resource.generalSubjects,
    levels: resource.levels,
    languages: resource.languages,
    materialTypes: resource.materialTypes,
    published: resource.createDate ?? null,
    updated: resource.updateDate ?? null,
    licence: licenceOf(resource.license_title),
    sourceUrl: webAddressOf(resource.micrositeResourceURL),
    history: resource.history,
    channelLogo: resource.thumbnail || null,
  };
}
