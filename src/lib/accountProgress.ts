import type { DailyLearning } from '../utils/dailyLearning';
import type { LearningCompletion } from '../utils/nextLearning';
import type { ReviewItem, SavedSentence, UserProfile } from '../types';
import { authClient } from './authClient';

export type AccountProgress = {
  user: UserProfile; workProgress: Record<string, number>; reviews: ReviewItem[];
  saved: SavedSentence[]; daily: DailyLearning; completion: LearningCompletion | null;
};

export class ProgressConflict extends Error {}
export type ProgressVersion = { current: string | null };

export const loadAccountProgress = async (userId: string): Promise<{ snapshot: AccountProgress; updated_at: string } | null> => {
  if (!authClient) throw new Error('Auth unavailable');
  const { data, error } = await authClient.from('user_progress').select('snapshot,updated_at').eq('user_id', userId).maybeSingle();
  if (error) throw error; // Failed reads must never become an empty snapshot that overwrites the account.
  if (data && !data.updated_at) throw new Error('Missing progress version');
  return data;
};
const writes = new Map<string, Promise<void>>();
const serializeWrite = (userId: string, action: () => Promise<void>) => {
  const next = (writes.get(userId) ?? Promise.resolve()).catch(() => {}).then(action);
  writes.set(userId, next);
  return next;
};

// The ref belongs to one mounted account. Read it inside the queue so a
// second local write uses the version returned by its predecessor.
export const saveAccountProgress = (userId: string, snapshot: AccountProgress, version: ProgressVersion) =>
  serializeWrite(userId, async () => {
    if (!authClient) throw new Error('Auth unavailable');
    const table = authClient.from('user_progress');
    const query = version.current === null
      ? table.insert({ user_id: userId, snapshot })
      : table.update({ snapshot }).eq('user_id', userId).eq('updated_at', version.current);
    const { data, error } = await query.select('updated_at').maybeSingle();
    if (error?.code === '23505' || (!error && !data)) throw new ProgressConflict();
    if (error) throw error;
    if (!data?.updated_at) throw new Error('Missing progress version');
    version.current = data.updated_at;
  });

export const deleteAccountProgress = (userId: string, version: ProgressVersion) =>
  serializeWrite(userId, async () => {
    if (!authClient) throw new Error('Auth unavailable');
    if (!version.current) return;
    const { data, error } = await authClient.from('user_progress').delete()
      .eq('user_id', userId).eq('updated_at', version.current).select('user_id').maybeSingle();
    if (error) throw error;
    if (!data) throw new ProgressConflict();
    version.current = null;
  });
