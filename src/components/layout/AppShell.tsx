import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Header } from '../common/Header';
import { Sidebar } from '../common/Sidebar';
import { BottomNav } from '../common/BottomNav';
import { Toast } from '../common/Toast';
import { OnboardingModal } from '../onboarding/OnboardingModal';
import { HomeView } from '../home/HomeView';
import { ExploreView } from '../explore/ExploreView';
import { LearningSessionView } from '../learn/LearningSessionView';
import { LessonResultView } from '../learn/LessonResultView';
import { ReviewCenterView } from '../review/ReviewCenterView';
import { HistoryView } from '../history/HistoryView';
import { ProfileView } from '../profile/ProfileView';
import { useAuth } from '../../context/AuthContext';
import { isOAuthCallback } from '../../lib/authClient';
import { LoginPrompt } from '../common/LoginPrompt';

export const AppShell: React.FC = () => {
  const { session, ready } = useAuth();
  const { activeSession, lastResult, activeTab, showOnboarding, setShowOnboarding } = useApp();
  const [returningFromLogin, setReturningFromLogin] = useState(isOAuthCallback);

  useEffect(() => {
    if (!returningFromLogin || !ready) return;
    if (session) setShowOnboarding(false);
    setReturningFromLogin(false);
  }, [ready, returningFromLogin, session, setShowOnboarding]);

  if (returningFromLogin && !ready) {
    return <p className="p-6 text-center" role="status">로그인을 확인하고 있어요.</p>;
  }

  if (showOnboarding && !(returningFromLogin && session)) {
    return <OnboardingModal />;
  }

  // If in an active learning session, hide global navigation and display session
  if (activeSession) {
    return (
      <div className="min-h-screen bg-surface font-sans text-on-surface">
        <LearningSessionView />
        <Toast />
      </div>
    );
  }

  const page = () => {
    if (lastResult) return <LessonResultView />;
    switch (activeTab) {
      case 'home':
      case 'learn': return <HomeView />;
      case 'explore': return <ExploreView />;
      case 'profile': return <ProfileView />;
      case 'review':
      case 'history': {
        const review = activeTab === 'review';
        if (session) return review ? <ReviewCenterView /> : <HistoryView />;
        return (
          <div className="max-w-xl mx-auto px-4 py-6">
            <LoginPrompt title={review ? '오답 복습은 로그인 후 이용해요' : '나의 학습 기록은 로그인 후 확인해요'} />
          </div>
        );
      }
      default: return null;
    }
  };

  return (
    <div className={lastResult
      ? "min-h-screen bg-surface font-sans text-on-surface"
      : "min-h-screen bg-surface font-sans text-on-surface flex flex-col relative antialiased selection:bg-primary-container selection:text-on-primary-container"}>
      <Header />
      <Sidebar />
      <main className={lastResult ? "pt-20 pb-28 lg:pl-60 min-h-screen" : "flex-1 pt-18 pb-28 lg:pb-12 lg:pl-60 min-h-screen"}>
        {page()}
      </main>
      <BottomNav />
      <Toast />
    </div>
  );
};
