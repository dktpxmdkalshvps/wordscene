import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

export const AccountPanel = () => {
  const { getGuestProgress } = useApp();
  const { session, configured, busy, error, signIn, signOut } = useAuth();
  return <section aria-label="로그인 계정" className="p-6 rounded-3xl bg-surface-container-lowest border border-white/80 shadow-xs space-y-3">
    <h2 className="text-base font-bold text-on-surface">학습 계정</h2>
    <p className="text-sm text-on-surface-variant">{session
      ? `${session.user.email ?? '구글 계정'}으로 로그인했어요.`
      : '학습은 로그인 없이 이용할 수 있어요. 로그인하면 이번 방문의 학습 결과를 저장하고 다른 기기에서도 기록을 이어갈 수 있어요.'}</p>
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    {!configured && <p className="text-sm text-on-surface-variant">현재 로그인을 준비 중이에요. 체험 학습은 계속 이용할 수 있어요.</p>}
    <button disabled={!configured || busy} onClick={() => void (session ? signOut() : signIn(getGuestProgress()))}
      className="w-full min-h-12 px-4 py-3 rounded-full bg-primary-container text-on-primary-container border border-primary-fixed-dim font-bold text-sm disabled:opacity-50 cursor-pointer">
      {busy ? '처리 중…' : session ? '로그아웃' : 'Google로 계속하기'}
    </button>
  </section>;
};
