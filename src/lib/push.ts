export interface TimerPush {
  id: string;
  /** When it should ring, in ms since 1970. */
  endsAt: number;
  title: string;
  body: string;
}

export type PushStatus = 'on' | 'off' | 'unsupported';

/** Asks for notification permission (call from a tap) and registers this phone for timer notifications. */
export async function enablePush(): Promise<PushStatus> {
  return 'unsupported';
}

/** Saves (or moves) a timer so the server can ring it when the app is in the background. */
export async function scheduleTimer(_t: TimerPush): Promise<void> {}

/** Cancels a timer on the server and clears its notification if it is showing. */
export async function cancelTimer(_id: string): Promise<void> {}
