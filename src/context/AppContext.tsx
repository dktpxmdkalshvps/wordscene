import { DailyLearning, DailyStep, loadDaily, emptyDaily, localDay } from '../utils/dailyLearning';
import { LearningCompletion, loadLearningCompletion } from '../utils/nextLearning';
import React, { createContext, useContext, useState, useEffect, useRef, useMemo } from 'react';
import {
  UserProfile,
  UserTodayStatus,
  Work,
  ReviewItem,
  SavedSentence,
  WeeklyStat,
  LearningSession,
  SessionResult,
  SentenceItem,
  Question
} from '../types';
import {
  INITIAL_WORKS,
  HAPPY_PRINCE_QUESTIONS,
  RANDOM_SPEED_QUESTIONS,
  INITIAL_REVIEWS,
  INITIAL_SAVED,
  INITIAL_WEEKLY_STATS,
  HERO_SENTENCE
} from '../data/mockData';
import { loadContentCatalog, localCatalog } from '../lib/contentService';
import type { RemoteProgress } from '../lib/progressService';
import { calculateSM2, isItemDueForReview } from '../utils/srs';
import { useAuth, GUEST_IMPORT_KEY, GUEST_SNAPSHOT_KEY } from './AuthContext';
import { createMemoryStorage, learningStorage } from '../lib/learningStorage';
import { ProgressConflict, AccountProgress, loadAccountProgress, saveAccountProgress, deleteAccountProgress } from '../lib/accountProgress';
import { mergeGuestProgress } from '../utils/mergeLearning';

interface AppContextType {
  learningCompletion: LearningCompletion | null;
  getGuestProgress: () => AccountProgress | undefined;
  dailyLearning: DailyLearning;
  completeDailyStep: (step: DailyStep) => void;
  user: UserProfile;
  todayStatus: UserTodayStatus;
  setTodayStatus: (status: UserTodayStatus) => void;
  works: Work[];
  questionsByWork: Record<string, Question[]>;
  activeSession: LearningSession | null;
  lastResult: SessionResult | null;
  reviewItems: ReviewItem[];
  savedSentences: SavedSentence[];
  weeklyStats: WeeklyStat[];
  movieStatus: 'loading' | 'available' | 'empty' | 'error';
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedWorkDetail: Work | null;
  setSelectedWorkDetail: (work: Work | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  showOnboarding: boolean;
  setShowOnboarding: (show: boolean) => void;

  // Actions
  startDailyLesson: () => void;
  startWorkLesson: (work: Work) => void;
  startRandomSpeedLesson: () => void;
  startReviewSession: () => void;
  submitSessionAnswer: (questionId: string, answer: string | string[], isCorrect: boolean) => void;
  finishCurrentSession: () => void;
  exitSession: () => void;
  dismissResult: () => void;
  toggleSaveSentence: (sentence: { id: string; english: string; korean: string; workTitle: string; author?: string; highlightWord?: string }) => void;
  isSentenceSaved: (sentenceId: string) => boolean;
  markReviewMastered: (reviewId: string) => void;
  deleteSavedSentence: (saveId: string) => void;
  resetDemoData: () => Promise<void>;
  updateUserProfile: (partial: Partial<UserProfile>) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const FRESH_PROFILE: UserProfile = {
  name: '학습자',
  level: 1,
  levelTitle: 'Lv.1 첫 문장',
  totalXp: 0,
  streakDays: 0,
  targetDailyMinutes: 10,
  selectedLanguage: '영어 🇺🇸',
  soundEnabled: true,
  speechRate: 0.9,
};

const freshWeeklyStats = (): WeeklyStat[] => INITIAL_WEEKLY_STATS.map(day => ({
  ...day,
  isCompleted: false,
  count: 0,
}));

const freshWorks = (items: Work[]): Work[] => items.map(work => ({
  ...work,
  completedSentences: 0,
}));

const readStored = <T,>(storage: Pick<Storage, 'getItem'>, key: string, fallback: T): T => {
  try { return JSON.parse(storage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session, signOut } = useAuth();
  const accountId = session?.user.id;
  const storage = useMemo(() => accountId ? learningStorage(accountId) : learningStorage(undefined, createMemoryStorage()), [accountId]);
  const initialProgress = useMemo(() => readStored<Record<string, number>>(storage, 'ws_work_progress', {}), [storage]);
  const [storedWorkProgress, setStoredWorkProgress] = useState(initialProgress);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [retrySync, setRetrySync] = useState(0);
  const [retrySave, setRetrySave] = useState(0);
  const [accountLoading, setAccountLoading] = useState(Boolean(accountId));
  const reconcile = useRef<'merge' | 'server' | null>(null);
  const version = useRef<string | null>(null);
  const conflictMessage = '다른 기기에서 기록이 변경됐어요. 자동 저장을 멈췄습니다.';
  const resetting = useRef(false);

  const [learningCompletion, setLearningCompletion] = useState<LearningCompletion | null>(() => loadLearningCompletion(storage));
  useEffect(() => {
    if (learningCompletion) storage.setItem('ws_learning_completion', JSON.stringify(learningCompletion));
    else storage.removeItem('ws_learning_completion');
  }, [learningCompletion]);
  const [dailyLearning, setDailyLearning] = useState<DailyLearning>(() => loadDaily(storage));
  const completeDailyStep = (step: DailyStep) => setDailyLearning(prev => ({ ...(prev.date === localDay() ? prev : emptyDaily()), [step]: true }));
  useEffect(() => { storage.setItem('ws_daily_learning', JSON.stringify(dailyLearning)); }, [dailyLearning]);
  useEffect(() => {
    const refresh = () => setDailyLearning(prev => prev.date === localDay() ? prev : emptyDaily());
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);

  const [user, setUser] = useState<UserProfile>(() => {
    const saved = storage.getItem('ws_user');
    if (saved) {
      try { return { ...FRESH_PROFILE, ...JSON.parse(saved) }; } catch {}
    }
    return { ...FRESH_PROFILE, name: session?.user.user_metadata?.full_name || FRESH_PROFILE.name };
  });

  const [todayStatus, setTodayStatus] = useState<UserTodayStatus>('not_started');
  const [works, setWorks] = useState<Work[]>(() => freshWorks(INITIAL_WORKS).map(w => ({ ...w, completedSentences: initialProgress[w.id] ?? 0 })));
  const [questionsByWork, setQuestionsByWork] = useState<Record<string, Question[]>>(() => localCatalog().questionsByWork);
  const [activeSession, setActiveSession] = useState<LearningSession | null>(null);
  const [lastResult, setLastResult] = useState<SessionResult | null>(null);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>(() => {
    const saved = storage.getItem('ws_reviews');
    if (saved) {
      try { return JSON.parse(saved); } catch {}
    }
    return [];
  });
  const [savedSentences, setSavedSentences] = useState<SavedSentence[]>(() => {
    const saved = storage.getItem('ws_saved');
    if (saved) {
      try { return JSON.parse(saved); } catch {}
    }
    return [];
  });
  const [weeklyStats, setWeeklyStats] = useState<WeeklyStat[]>(freshWeeklyStats);
  const [movieStatus, setMovieStatus] = useState<'loading' | 'available' | 'empty' | 'error'>('loading');
  const [activeTab, setActiveTabState] = useState<string>('home');
  // Explicit navigation must leave the result overlay even when the tab is unchanged.
  const setActiveTab = (tab: string) => {
    setLastResult(null);
    setSelectedWorkDetail(null);
    setActiveTabState(tab);
  };
  const [selectedWorkDetail, setSelectedWorkDetail] = useState<Work | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // Every visit starts at the landing page, including returning learners.
  const [showOnboarding, setShowOnboarding] = useState<boolean>(true);

  const [hasHydratedRemote, setHasHydratedRemote] = useState(false);
  const remoteProgressRef = useRef<RemoteProgress | null>({ totalXp: user.totalXp, streakDays: user.streakDays, workProgress: initialProgress });

  // Sync to local storage
  useEffect(() => {
    storage.setItem('ws_user', JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    storage.setItem('ws_reviews', JSON.stringify(reviewItems));
  }, [reviewItems]);

  useEffect(() => {
    storage.setItem('ws_saved', JSON.stringify(savedSentences));
  }, [savedSentences]);

  useEffect(() => {
    let active = true;
    loadContentCatalog().then(catalog => {
      if (!active) return;
      const remote = remoteProgressRef.current;
      const merged = catalog.works.map(w => ({
        ...w,
        completedSentences: remote?.workProgress[w.id] ?? 0,
      }));
      setWorks(merged);
      setQuestionsByWork(catalog.questionsByWork);
      setMovieStatus(catalog.movieStatus ?? 'error');
    });
    return () => { active = false; };
  }, []);

  // Keep progress for temporarily unavailable catalog entries when saving a fallback catalog.
  const workProgress = useMemo(() => ({ ...storedWorkProgress, ...Object.fromEntries(works.map(w => [w.id, w.completedSentences])) }), [storedWorkProgress, works]);
  const snapshot: AccountProgress = useMemo(() => ({ user, workProgress, reviews: reviewItems, saved: savedSentences, daily: dailyLearning, completion: learningCompletion }), [user, workProgress, reviewItems, savedSentences, dailyLearning, learningCompletion]);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  useEffect(() => {
    storage.setItem('ws_work_progress', JSON.stringify(workProgress));
    remoteProgressRef.current = { totalXp: user.totalXp, streakDays: user.streakDays, workProgress };
  }, [workProgress, user.totalXp, user.streakDays, storage]);

  // Remounting AppProvider on identity changes isolates all local state and cancels stale reads.
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      if (accountId) {
        try {
          const row = await loadAccountProgress(accountId);
          if (!active) return;
          const remote = row?.snapshot;
          version.current = row?.updated_at ?? null;
          const dirty = storage.getItem('ws_account_dirty') === 'yes';
          const base = storage.getItem('ws_progress_base');
          const choice = reconcile.current;
          reconcile.current = null;
          if (dirty && !choice && base !== (version.current ?? 'new')) throw new ProgressConflict();
          if (choice === 'server' && !remote) {
            storage.clear();
            storage.removeItem('ws_account_dirty');
            window.location.reload();
            return;
          }
          let merged = choice === 'merge' && remote ? mergeGuestProgress(remote, snapshotRef.current)
            : dirty && choice !== 'server' ? snapshotRef.current : remote ?? snapshotRef.current;
          if (!merged.user || !Array.isArray(merged.reviews) || !Array.isArray(merged.saved) || !merged.daily || !merged.workProgress) throw new Error('Invalid snapshot');
          const importTarget = sessionStorage.getItem(GUEST_IMPORT_KEY);
          if (importTarget === 'yes') sessionStorage.setItem(GUEST_IMPORT_KEY, accountId);
          if (importTarget === 'yes' || importTarget === accountId) {
            const guestStorage = learningStorage();
            const guest: AccountProgress = {
              user: readStored(guestStorage, 'ws_user', FRESH_PROFILE),
              workProgress: readStored(guestStorage, 'ws_work_progress', {}),
              reviews: readStored(guestStorage, 'ws_reviews', []), saved: readStored(guestStorage, 'ws_saved', []),
              daily: loadDaily(guestStorage), completion: loadLearningCompletion(guestStorage),
            };
            const pending = readStored<AccountProgress | null>(sessionStorage, GUEST_SNAPSHOT_KEY, null);
            const incoming = pending?.user && Array.isArray(pending.reviews) && Array.isArray(pending.saved) && pending.daily && pending.workProgress
              ? mergeGuestProgress(guest, pending) : guest;
            merged = mergeGuestProgress(merged, incoming);
            // Only consume the import after a successful account write. Retrying uses maxima/unions.
            await saveAccountProgress(accountId, merged, version);
            if (!active) return;
            sessionStorage.removeItem(GUEST_IMPORT_KEY);
            sessionStorage.removeItem(GUEST_SNAPSHOT_KEY);
            guestStorage.clear();
            localStorage.removeItem('ws_device_id');
          }
          if (!active) return;
          remoteProgressRef.current = { totalXp: merged.user.totalXp, streakDays: merged.user.streakDays, workProgress: merged.workProgress };
          setUser(merged.user); setReviewItems(merged.reviews); setSavedSentences(merged.saved);
          setDailyLearning(merged.daily.date === localDay() ? merged.daily : emptyDaily());
          setLearningCompletion(merged.completion);
          setStoredWorkProgress(merged.workProgress);
          setWorks(prev => prev.map(w => ({ ...w, completedSentences: Math.min(w.totalSentences, merged.workProgress[w.id] ?? 0) })));
          setHasHydratedRemote(true); setSyncError(null);
        } catch (error) {
          if (active) setSyncError(error instanceof ProgressConflict ? conflictMessage : '계정 기록을 불러오지 못했어요. 이 기기의 기록은 유지됩니다.');
        } finally { if (active) setAccountLoading(false); }
      } else {
        setHasHydratedRemote(true);
      }
    };
    void hydrate();
    return () => { active = false; };
  }, [accountId, retrySync]);

  useEffect(() => {
    if (!hasHydratedRemote || !accountId) return;
    storage.setItem('ws_progress_base', version.current ?? 'new');
    storage.setItem('ws_account_dirty', 'yes');
    let active = true;
    const timer = setTimeout(() => {
      if (resetting.current) return;
      const pending = snapshotRef.current;
      saveAccountProgress(accountId, pending, version).then(() => {
        if (active) {
          if (snapshotRef.current === pending) storage.removeItem('ws_account_dirty');
          setSyncError(null);
        }
      }).catch(error => { if (active) setSyncError(error instanceof ProgressConflict ? conflictMessage : '계정에 저장하지 못했어요. 이 기기에 기록을 보관하고 있어요.'); });
    }, 800);
    return () => { active = false; clearTimeout(timer); };
  }, [snapshot, hasHydratedRemote, accountId, retrySave]);

  const resolveConflict = (choice: 'merge' | 'server') => {
    const message = choice === 'merge'
      ? 'XP와 진도는 큰 값을 사용하고 저장 문장과 오답을 합칠까요? 삭제한 항목이 돌아올 수 있고 설정은 서버 값을 사용합니다.'
      : '이 기기의 미저장 변경을 버리고 최신 서버 기록을 불러올까요?';
    if (!window.confirm(message)) return;
    reconcile.current = choice;
    setHasHydratedRemote(false);
    setAccountLoading(true);
    setRetrySync(n => n + 1);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 2800);
  };

  const startDailyLesson = () => {
    const firstWork = works.find(work => !work.isLocked) ?? works[0];
    const sessionQuestions = questionsByWork[firstWork?.id] ?? HAPPY_PRINCE_QUESTIONS;
    setActiveSession({
      sessionId: `session-${Date.now()}`,
      workId: firstWork?.id ?? 'happy-prince',
      workTitle: firstWork?.title ?? 'The Happy Prince',
      questions: sessionQuestions,
      currentIndex: 0,
      answers: [],
      startedAt: new Date().toISOString(),
      total: sessionQuestions.length,
    });
    setLastResult(null);
  };

  const startWorkLesson = (work: Work) => {
    if (work.isLocked) {
      showToast(`${work.lockRequirement || '아직 잠겨있는 스테이지입니다.'}`);
      return;
    }
    setSelectedWorkDetail(null);
    const sessionQuestions = questionsByWork[work.id] ?? HAPPY_PRINCE_QUESTIONS;
    setActiveSession({
      sessionId: `session-${Date.now()}`,
      workId: work.id,
      workTitle: work.title,
      questions: sessionQuestions,
      currentIndex: 0,
      answers: [],
      startedAt: new Date().toISOString(),
      total: sessionQuestions.length,
    });
    setLastResult(null);
  };

  const startRandomSpeedLesson = () => {
    setActiveSession({
      sessionId: `speed-${Date.now()}`,
      workId: 'random-mix',
      workTitle: '랜덤 문장 퀵 세션',
      questions: RANDOM_SPEED_QUESTIONS,
      currentIndex: 0,
      answers: [],
      startedAt: new Date().toISOString(),
      total: RANDOM_SPEED_QUESTIONS.length,
    });
    setLastResult(null);
  };

  const startReviewSession = () => {
    if (!accountId) { setActiveTab('review'); return; }
    const unmastered = reviewItems.filter(r => !r.mastered);
    if (unmastered.length === 0) {
      showToast('복습할 오답 항목이 없습니다! 랜덤 문장을 추천해요.');
      startRandomSpeedLesson();
      setActiveSession(prev => prev ? { ...prev, workId: 'review-practice', workTitle: '표현 복습 연습' } : prev);
      return;
    }

    const dueItems = unmastered.filter(isItemDueForReview);
    const targetItems = dueItems.length > 0 ? dueItems : unmastered;

    const reviewQuestions: Question[] = targetItems.map(item => {
      const distractors = unmastered
        .filter(other => other.id !== item.id && other.korean !== item.korean)
        .map(other => other.korean)
        .slice(0, 3);
      
      const defaultDistractors = [
        '문맥과 전혀 일치하지 않는 번역입니다.',
        '다른 상황에서 쓰이는 관용적 표현입니다.',
        '의미가 잘못 정반대로 해석된 번역입니다.'
      ];
      
      const options = [item.korean];
      for (const d of [...distractors, ...defaultDistractors]) {
        if (options.length >= 4) break;
        if (!options.includes(d)) options.push(d);
      }

      const shuffledOptions = [...options].sort((a, b) => (a.charCodeAt(0) % 3) - (b.charCodeAt(0) % 3));

      return {
        id: item.questionId || `rev-q-${item.id}`,
        sentenceId: item.sentenceId || item.id,
        type: 'translation_match',
        prompt: '원문과 가장 잘 맞는 한국어 번역을 고르세요 (SM-2 에빙하우스 복습).',
        promptKorean: item.english,
        sentence: item.english,
        options: shuffledOptions,
        correctAnswer: item.korean,
        explanation: `에빙하우스 망각곡선 주기 복습입니다. (원문: "${item.english}")`,
        workTitle: item.workTitle,
        author: '에빙하우스 복습 센터',
        vocabularies: [],
      };
    });

    setActiveSession({
      sessionId: `review-${Date.now()}`,
      workId: 'review-queue',
      workTitle: dueItems.length > 0 ? '에빙하우스 주기 복습' : '오답 반복 훈련',
      questions: reviewQuestions,
      currentIndex: 0,
      answers: [],
      startedAt: new Date().toISOString(),
      total: reviewQuestions.length,
    });
    setLastResult(null);
  };

  const submitSessionAnswer = (questionId: string, answer: string | string[], isCorrect: boolean) => {
    if (!activeSession) return;

    const currentQuestion = activeSession.questions[activeSession.currentIndex];

    if (currentQuestion) {
      setReviewItems(prev => {
        const existingIndex = prev.findIndex(
          r => r.questionId === currentQuestion.id || r.sentenceId === currentQuestion.sentenceId
        );

        if (existingIndex >= 0) {
          const existing = prev[existingIndex];
          const quality = isCorrect ? 4 : 1;
          const srs = calculateSM2(existing, quality);
          const updated: ReviewItem = {
            ...existing,
            ...srs,
            wrongCount: isCorrect ? existing.wrongCount : existing.wrongCount + 1,
            lastMissedAt: isCorrect ? existing.lastMissedAt : '방금 전',
          };
          const next = [...prev];
          next[existingIndex] = updated;
          return next;
        } else if (!isCorrect) {
          const srs = calculateSM2({}, 1);
          const newRev: ReviewItem = {
            id: `rev-${Date.now()}`,
            questionId: currentQuestion.id,
            sentenceId: currentQuestion.sentenceId,
            workTitle: currentQuestion.workTitle,
            english: currentQuestion.sentence,
            korean: currentQuestion.promptKorean || '문장 번역',
            wrongCount: 1,
            lastMissedAt: '방금 전',
            highlightWord: currentQuestion.vocabularies?.[0]?.word || 'keyword',
            ...srs,
          };
          return [newRev, ...prev];
        }
        return prev;
      });
    }

    setActiveSession(prev => {
      if (!prev) return null;
      const updatedAnswers = [
        ...prev.answers,
        { questionId, userAnswer: answer, isCorrect }
      ];
      return {
        ...prev,
        answers: updatedAnswers,
        currentIndex: prev.currentIndex + 1
      };
    });
  };

  const finishCurrentSession = () => {
    if (!activeSession) return;

    const total = activeSession.questions.length;
    const correctCount = activeSession.answers.filter(a => a.isCorrect).length;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 100;
    const earnedXp = correctCount * 10;
    const bonusXp = 45; // Defined in Section 5.1 & 5.2
    const totalEarned = earnedXp + bonusXp;

    const result: SessionResult = {
      sessionId: activeSession.sessionId,
      workTitle: activeSession.workTitle,
      totalQuestions: total,
      correctCount,
      earnedXp: totalEarned,
      bonusXp,
      accuracy,
      completedAt: new Date().toISOString(),
      answers: activeSession.answers.map(ans => ({
        question: activeSession.questions.find(q => q.id === ans.questionId) || activeSession.questions[0],
        userAnswer: ans.userAnswer,
        isCorrect: ans.isCorrect
      }))
    };

    // Update user stats
    setUser(prev => ({
      ...prev,
      totalXp: prev.totalXp + totalEarned,
      streakDays: prev.streakDays + 1
    }));

    // Update works progress
    setWorks(prev => prev.map(w => {
      if (w.title === activeSession.workTitle || w.id === activeSession.workId) {
        const nextCompleted = Math.min(w.totalSentences, w.completedSentences + total);
        return {
          ...w,
          completedSentences: nextCompleted,
          badge: nextCompleted >= w.totalSentences ? '완료됨' : w.badge
        };
      }
      return w;
    }));

    completeDailyStep(activeSession.workId === 'review-queue' || activeSession.workId === 'review-practice' ? 'review' : 'quiz');
    setLearningCompletion({ workId: activeSession.workId, workTitle: activeSession.workTitle, completedAt: result.completedAt });
    // Update state to completed
    setTodayStatus('completed');
    setActiveSession(null);
    setLastResult(result);
  };

  const exitSession = () => {
    setActiveSession(null);
  };

  const dismissResult = () => {
    setLastResult(null);
  };

  const isSentenceSaved = (sentenceId: string) => {
    return savedSentences.some(s => s.sentenceId === sentenceId);
  };

  const toggleSaveSentence = (sentence: { id: string; english: string; korean: string; workTitle: string; author?: string; highlightWord?: string }) => {
    if (!accountId) { showToast('로그인하면 문장을 저장할 수 있어요.'); return; }
    if (isSentenceSaved(sentence.id)) {
      setSavedSentences(prev => prev.filter(s => s.sentenceId !== sentence.id));
      showToast('저장한 문장에서 보관을 해제했습니다.');
    } else {
      const newSaved: SavedSentence = {
        id: `save-${Date.now()}`,
        sentenceId: sentence.id,
        workTitle: sentence.workTitle,
        author: sentence.author || '명작 도서',
        english: sentence.english,
        korean: sentence.korean,
        savedAt: new Date().toISOString().split('T')[0],
        highlightWord: sentence.highlightWord || '단어',
        vocabularies: []
      };
      setSavedSentences(prev => [newSaved, ...prev]);
      showToast('내 단어장에 소중한 문장을 저장했습니다! ✨');
    }
  };

  const markReviewMastered = (reviewId: string) => {
    if (!accountId) return;
    setReviewItems(prev => prev.filter(r => r.id !== reviewId));
    showToast('오답 문장을 완벽히 마스터했습니다! +15 XP 획득 ✨');
    setUser(prev => ({ ...prev, totalXp: prev.totalXp + 15 }));
  };

  const deleteSavedSentence = (saveId: string) => {
    if (!accountId) return;
    setSavedSentences(prev => prev.filter(s => s.id !== saveId));
    showToast('문장 보관을 해제했습니다.');
  };

  const resetDemoData = async () => {
    if (!accountId) return;
    const approved = window.confirm(accountId
      ? '로그인한 계정의 학습 진도, XP, 스트릭, 오답·저장 문장과 완주 기록을 서버와 이 기기에서 삭제할까요? 다른 기기에도 초기화가 반영됩니다. 구글 로그인 계정은 유지됩니다.'
      : '학습 진도, XP, 스트릭, 오답·저장 문장과 온보딩 기록을 모두 삭제하고 처음부터 시작할까요?');
    if (!approved) return;

    resetting.current = true;
    try {
      await deleteAccountProgress(accountId, version);
    } catch {
      resetting.current = false;
      showToast('계정 기록을 삭제하지 못했어요. 다시 시도해 주세요.');
      return;
    }
    storage.clear();
    storage.removeItem('ws_account_dirty');
    sessionStorage.removeItem(GUEST_IMPORT_KEY);
    window.location.reload();
  };

  const updateUserProfile = (partial: Partial<UserProfile>) => {
    setUser(prev => ({ ...prev, ...partial }));
    showToast('프로필 및 설정이 저장되었습니다.');
  };

  return (
    <AppContext.Provider
      value={{
        learningCompletion,
        getGuestProgress: () => accountId ? undefined : snapshotRef.current,
        dailyLearning,
        completeDailyStep,
        user,
        todayStatus,
        setTodayStatus,
        works,
        questionsByWork,
        activeSession,
        lastResult,
        reviewItems,
        savedSentences,
        weeklyStats,
        movieStatus,
        activeTab,
        setActiveTab,
        selectedWorkDetail,
        setSelectedWorkDetail,
        toastMessage,
        showToast,
        showOnboarding,
        setShowOnboarding,
        startDailyLesson,
        startWorkLesson,
        startRandomSpeedLesson,
        startReviewSession,
        submitSessionAnswer,
        finishCurrentSession,
        exitSession,
        dismissResult,
        toggleSaveSentence,
        isSentenceSaved,
        markReviewMastered,
        deleteSavedSentence,
        resetDemoData,
        updateUserProfile,
      }}
    >
      {accountLoading ? <p role="status" className="p-8 text-center">계정 학습 기록을 불러오는 중…</p> : <>
        {syncError && <div role="alert" className="sticky top-16 z-50 p-4 bg-error-container text-on-error-container text-sm">{syncError} {syncError === conflictMessage ? <>
          <button className="underline font-bold" onClick={() => resolveConflict('merge')}>기록 합치기</button>
          <button className="ml-4 underline" onClick={() => resolveConflict('server')}>서버 기록 불러오기</button>
        </> : <button onClick={() => {
          if (hasHydratedRemote) setRetrySave(n => n + 1);
          else { setAccountLoading(true); setRetrySync(n => n + 1); }
        }} className="underline font-bold">다시 연결</button>}
          {!hasHydratedRemote && <button onClick={() => void signOut()} className="ml-4 underline">로그아웃</button>}
        </div>}
        {(!accountId || hasHydratedRemote) && children}
      </>}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
