import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

export const LoginPrompt = ({ title = '로그인하고 학습 기록 이어가기' }: { title?: string }) => {
  const { session, signIn, configured, busy, error } = useAuth();
  const { getGuestProgress, setActiveTab } = useApp();
  if (session) return null;
  return <section aria-label="학습 기록 로그인 안내" className="rounded-3xl border border-primary-fixed-dim bg-primary-container/20 p-5 space-y-3">
    <h2 className="text-lg font-extrabold text-on-surface">{title}</h2>
    <p className="text-sm text-on-surface-variant">작품 탐색과 학습은 로그인 없이 이용할 수 있어요. 로그인하면 이번 방문의 학습 결과와 개인 진도·오답·저장 문장을 계정에 보관해요.</p>
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    {configured ? <button disabled={busy} onClick={() => void signIn(getGuestProgress())} className="w-full min-h-12 px-4 py-3 rounded-full bg-primary-container text-on-primary-container border border-primary-fixed-dim font-bold text-sm disabled:opacity-50 cursor-pointer">{busy ? '연결 중…' : 'Google로 학습 기록 이어가기'}</button>
      : <p className="text-sm text-on-surface-variant">로그인 기능을 준비 중이에요. 학습은 계속 이용할 수 있어요.</p>}
    <button onClick={() => setActiveTab('explore')} className="w-full min-h-11 text-sm font-bold cursor-pointer">로그인 없이 작품 탐색하기</button>
  </section>;
};
