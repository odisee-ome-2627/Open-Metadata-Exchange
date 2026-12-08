// An address that opens a page on the web: only webAddressOf makes one
export type WebAddress = string & { readonly __brand: 'WebAddress' };

const WEB_PROTOCOLS = new Set(['http:', 'https:']);

// A card comes from any node: an address without a scheme would open as a path of OME itself
export function webAddressOf(raw: string | null | undefined): WebAddress | null {
  if (!raw || !URL.canParse(raw)) return null;
  return WEB_PROTOCOLS.has(new URL(raw).protocol) ? (raw as WebAddress) : null;
}
