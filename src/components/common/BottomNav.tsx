import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

export const BottomNav: React.FC = () => {
  const { session } = useAuth();
  const { activeTab, setActiveTab, reviewItems, startDailyLesson } = useApp();

  const unmasteredCount = session ? reviewItems.filter(r => !r.mastered).length : 0;

  const tab = (id: string, label: string, icon: string) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`flex flex-col items-center justify-center gap-0.5 w-14 min-h-[48px] transition-all cursor-pointer ${id === 'review' ? 'relative' : ''} ${
        activeTab === id ? 'text-primary font-bold scale-105' : 'text-on-surface-variant hover:text-on-surface'
      }`}
    >
      <span aria-hidden="true" className="material-symbols-outlined pointer-events-none w-6 overflow-hidden text-[22px]">{icon}</span>
      <span className="text-[11px] font-semibold">{label}</span>
      {id === 'review' && unmasteredCount > 0 && (
        <span className="absolute top-1.5 right-2 px-1.5 py-0.2 rounded-full bg-secondary text-on-secondary text-[10px] font-bold shadow-none">
          {unmasteredCount}
        </span>
      )}
    </button>
  );

  return (
    <nav aria-label="주 메뉴" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-container-lowest/90 backdrop-blur-2xl border-t border-surface-container-high/60 shadow-none pb-safe">
      <div className="max-w-md mx-auto h-18 px-2 flex items-center justify-around">
        {tab('home', '홈', 'cottage')}
        {tab('explore', '탐색', 'explore')}
        <div className="flex items-center justify-center -mt-6">
          <button
            onClick={() => {
              setActiveTab('learn');
              startDailyLesson();
            }}
            className="w-14 h-14 rounded-full bg-primary-container flex flex-col items-center justify-center text-on-primary shadow-none ring-4 ring-surface active:scale-95 transition-all cursor-pointer"
            title="오늘의 학습 시작"
          >
            <span aria-hidden="true" className="material-symbols-outlined pointer-events-none w-6 overflow-hidden text-[24px]">school</span>
            <span className="text-[9px] font-extrabold tracking-tight">학습</span>
          </button>
        </div>

        {tab('review', '복습', 'sync_saved_locally')}
        {tab('profile', '프로필', 'face')}
      </div>
    </nav>
  );
};
