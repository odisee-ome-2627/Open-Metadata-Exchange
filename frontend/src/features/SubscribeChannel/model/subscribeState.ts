import { isHttpError } from '@/api';

export type SubscribeState =
  | { kind: 'idle' }
  | { kind: 'pending'; subscribing: boolean }
  | { kind: 'done'; subscribed: boolean }
  | { kind: 'failed'; message: string };

const FAILURES: Record<number, string> = {
  404: 'This channel is no longer on this node.',
  503: 'This node cannot keep subscriptions. Ask the administrator of the node to add its database.',
};

export function failureMessage(error: unknown, subscribing: boolean): string {
  const known = isHttpError(error) ? FAILURES[error.status] : undefined;
  if (known) return known;
  return subscribing ? 'Subscribing failed. Try again.' : 'Unsubscribing failed. Try again.';
}

export function buttonText(subscribed: boolean, state: SubscribeState): string {
  if (state.kind === 'pending') return state.subscribing ? 'Subscribing…' : 'Unsubscribing…';
  return subscribed ? 'Subscribed' : 'Subscribe';
}

export function buttonName(subscribed: boolean, state: SubscribeState, channelName: string): string {
  if (state.kind === 'pending') return `${buttonText(subscribed, state)} ${channelName}`;
  return subscribed ? `Subscribed to ${channelName}, press to unsubscribe` : `Subscribe to ${channelName}`;
}

export function doneMessage(subscribed: boolean): string {
  return subscribed ? 'Subscribed. Its new resources show on your home page.' : 'Unsubscribed.';
}
