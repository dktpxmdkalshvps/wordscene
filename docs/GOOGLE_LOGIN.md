# Google 로그인 설정

프로필 → **Google로 계속하기**, 또는 완주 화면 → **Google로 학습 기록 이어가기**에서 로그인합니다. 탐색·문장 읽기·퀴즈·현재 세션 결과는 누구나 이용하고, 개인 진도·XP·스트릭·오답 복습·저장 문장·최근 완주·다음 학습 안내는 로그인 후 제공합니다.
이 변경은 로그인 코드와 DB 마이그레이션을 제공하며, 콘솔 설정 자체를 대신 적용하지는 않습니다.

## 배포 전 설정

1. Supabase SQL Editor 또는 마이그레이션 도구로 `supabase/migrations/20261208000000_user_progress.sql`을 적용합니다. 기존 마이그레이션이 먼저 적용되어 있어야 합니다.
2. Google Auth Platform에서 OAuth 동의 화면과 **웹 애플리케이션** 클라이언트를 만듭니다. 앱 이름, 지원 이메일, 개인정보처리방침과 서비스 약관 URL을 등록합니다. 테스트 상태라면 테스트 사용자도 등록합니다.
3. Google 클라이언트의 승인된 JavaScript 원본에 실제 WordScene 도메인을 등록합니다.
4. 승인된 리디렉션 URI에는 Supabase Google Provider 화면의 콜백 URL을 그대로 등록합니다: `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Supabase → Authentication → Providers → Google에서 Client ID와 Client Secret을 입력하고 활성화합니다. **Client Secret을 채팅, Git, `VITE_` 환경변수에 넣지 않습니다.**
6. Supabase → Authentication → URL Configuration에서 Site URL을 실제 사이트 주소로, Redirect URLs를 앱 진입 URL(예: `https://<your-domain>/`)로 등록합니다. 개발 중에는 `http://localhost:3000/`도 추가합니다. 프리뷰 URL을 쓴다면 필요한 URL만 추가합니다.
7. Vercel에는 기존 공개 설정 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`가 필요합니다. 변경 시 다시 빌드·배포합니다. Service role key는 프론트엔드에 사용하지 않습니다.

## 원격 적용 범위

코드 수정과 PR 작성은 원격으로 진행할 수 있습니다. DB 마이그레이션·테이블·RLS 검증도 올바른 Supabase 프로젝트에 대한 접근 권한이 있으면 원격으로 가능합니다.
Google OAuth 클라이언트 발급·동의 화면과 Google Provider·Redirect URL 설정은 해당 관리 화면 또는 이를 지원하는 관리 API 권한이 필요합니다. SQL로 Google 공급자의 비밀키를 설정하지 않습니다. 연결 수단의 프로젝트 목록이 배포에 사용한 프로젝트와 일치하는지 먼저 확인하고, 다른 프로젝트를 복원하거나 수정하여 대신 사용하지 않습니다.

## 기록 처리

- Supabase Auth SDK의 PKCE 흐름으로 로그인·세션 복원·토큰 갱신·로그아웃을 처리합니다.
- 계정 기록은 `user_progress`에 저장하고, RLS의 `auth.uid() = user_id`로 접근을 제한합니다. 새 클라이언트는 기존 `device_progress`를 조회·수정하지 않고 익명 기기 ID도 만들지 않습니다. 콘텐츠 조회 권한과 공개 학습은 유지합니다.
- 브라우저 캐시는 계정 ID별로 분리합니다. 로그아웃하면 체험 화면으로 돌아가며 계정의 오답이나 저장 문장을 표시하지 않습니다.
- 비로그인 방문 중 학습 상태는 메모리에만 두며 새로고침 후 복원하지 않습니다. 기존 `ws_` 기록과 다른 계정 캐시도 비로그인 화면에 표시하지 않습니다.
- 사용자가 로그인 버튼을 눌렀을 때만 이번 방문의 결과를 해당 탭의 sessionStorage에 임시 저장하여 OAuth 왕복을 넘깁니다. 첫 로그인에서는 기존 버전의 `ws_` 기록도 함께 가져옵니다. XP·스트릭·작품 진도는 최대값, 문장 목록은 문장 ID로 중복 제거하며 두 기록의 XP를 더하지 않습니다.
- 계정 저장에 성공한 뒤 이전 버전의 체험 기록·기기 식별자와 임시 OAuth 전달 데이터를 초기화합니다. 가져오기가 실패하면 전달 데이터를 남겨 재시도할 수 있습니다. 로그인 취소나 로그아웃 때에는 임시 전달 데이터를 지웁니다.
- 일반 재로그인에서는 계정 기록을 복원합니다. 미전송된 로컬 변경은 같은 계정에서 재전송하며 삭제한 항목을 오래된 원격 목록으로 되살리지 않습니다.
- 기록을 처음 불러오는 데 실패하면 빈 기록으로 덮어쓰지 않고 재연결·로그아웃을 안내합니다. 저장 실패는 브라우저 캐시에 보관하고 재시도할 수 있습니다.
- 계정 데이터 초기화는 서버 삭제 성공 후 현재 계정 캐시만 지웁니다. Google 연결과 계정 자체를 삭제하는 기능은 아닙니다.
- 동기화는 전체 스냅샷을 저장하는 초기 구현입니다. 여러 기기에서 동시에 수정하면 마지막으로 저장한 기록이 기준이 됩니다. 항목별 충돌 해결과 오프라인 공동 편집은 범위에 포함하지 않습니다.

## 검증

```bash
npm run test:account-learning
npm run test:next-learning
npm run typecheck
npm run build
npx playwright test tests/google-login.spec.ts
npx playwright test tests/public-learning.spec.ts
```

자동 UI 테스트는 인증/DB 응답을 모의합니다. 실제 Google 계정 왕복과 운영 DB 권한 검증을 대신하지 않습니다.
RLS SQL 자체는 PGlite의 임시 PostgreSQL 인스턴스에서도 검증할 수 있습니다. 별도 임시 디렉터리에 `@electric-sql/pglite@0.6.2`를 설치한 뒤 `node tests/db/user-progress-rls.mjs /절대경로/node_modules/@electric-sql/pglite/dist/index.js`를 실행합니다. 이 도구는 운영 DB에 연결하지 않습니다.
설정 후 실제 계정으로 로그인 → 기존 기록 확인 → 로그아웃 → 다른 기기 재로그인을 확인하세요.
계정 A와 B에서 각각 자신의 기록만 읽고 쓰는지, 비로그인 요청과 A의 B 기록 수정이 차단되는지도 확인해야 합니다.

공식 문서: https://supabase.com/docs/guides/auth/social-sign-in/auth-google
