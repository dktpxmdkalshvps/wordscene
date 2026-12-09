export const LEARNING_KEYS = ['ws_user', 'ws_reviews', 'ws_saved', 'ws_daily_learning', 'ws_learning_completion', 'ws_work_progress'] as const;

export const createMemoryStorage = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> => {
  const values = new Map<string, string>();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } };
};

export const learningStorage = (userId?: string, source: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage) => {
  const key = (name: string) => userId ? `ws_account:${userId}:${name}` : name;
  return {
    getItem: (name: string) => source.getItem(key(name)),
    setItem: (name: string, value: string) => source.setItem(key(name), value),
    removeItem: (name: string) => source.removeItem(key(name)),
    clear: () => LEARNING_KEYS.forEach(name => source.removeItem(key(name))),
  };
};
