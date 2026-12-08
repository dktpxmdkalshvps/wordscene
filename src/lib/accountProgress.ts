import type { DailyLearning } from '../utils/dailyLearning';
import type { LearningCompletion } from '../utils/nextLearning';
import type { ReviewItem, SavedSentence, UserProfile } from '../types';
import { authClient } from './authClient';

export type AccountProgress = {
  user: UserProfile; workProgress: Record<string, number>; reviews: ReviewItem[];
  saved: SavedSentence[]; daily: DailyLearning; completion: LearningCompletion | null;
};

export const loadAccountProgress = async (userId: string): Promise<AccountProgress | null> => {
  if (!authClient) throw new Error('Auth unavailable');
  const { data, error } = await authClient.from('user_progress').select('snapshot').eq('user_id', userId).maybeSingle();
  if (error) throw error; // Failed reads must never become an empty snapshot that overwrites the account.
  return data?.snapshot ?? null;
};
const writes = new Map<string, Promise<void>>();
const serializeWrite = (userId: string, action: () => Promise<void>) => {
  const next = (writes.get(userId) ?? Promise.resolve()).catch(() => {}).then(action);
  writes.set(userId, next);
  return next;
};

export const saveAccountProgress = (userId: string, snapshot: AccountProgress) => serializeWrite(userId, async () => {
  if (!authClient) throw new Error('Auth unavailable');
  const { error } = await authClient.from('user_progress').upsert({ user_id: userId, snapshot });
  if (error) throw error;
});
export const deleteAccountProgress = (userId: string) => serializeWrite(userId, async () => {
  if (!authClient) throw new Error('Auth unavailable');
  const { error } = await authClient.from('user_progress').delete().eq('user_id', userId);
  if (error) throw error;
});
