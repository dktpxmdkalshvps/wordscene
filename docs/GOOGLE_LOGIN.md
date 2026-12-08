# Google 로그인 설정

프로필 → **Google로 계속하기**에서 로그인합니다. 비로그인 체험도 유지됩니다.
이 변경은 로그인 코드와 DB 마이그레이션을 제공하며, 콘솔 설정 자체를 대신 적용하지는 않습니다.

## 배포 전 설정

1. Supabase SQL Editor 또는 마이그레이션 도구로 `supabase/migrations/20261208000000_user_progress.sql`을 적용합니다. 기존 마이그레이션이 먼저 적용되어 있어야 합니다.
2. Google Auth Platform에서 OAuth 동의 화면과 **웹 애플리케이션** 클라이언트를 만듭니다. 앱 이름, 지원 이메일, 개인정보처리방침과 서비스 약관 URL을 등록합니다. 테스트 상태라면 테스트 사용자도 등록합니다.
3. Google 클라이언트의 승인된 JavaScript 원본에 실제 WordScene 도메인을 등록합니다.
4. 승인된 리디렉션 URI에는 Supabase Google Provider 화면의 콜백 URL을 그대로 등록합니다: `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Supabase → Authentication → Providers → Google에서 Client ID와 Client Secret을 입력하고 활성화합니다. **Client Secret을 채팅, Git, `VITE_` 환경변수에 넣지 않습니다.**
6. Supabase → Authentication → URL Configuration에서 Site URL을 실제 사이트 주소로, Redirect URLs를 앱 진입 URL(예: `https://<your-domain>/`)로 등록합니다. 개발 중에는 `http://localhost:3000/`도 추가합니다. 프리뷰 URL을 쓴다면 필요한 URL만 추가합니다.
7. Vercel에는 기존 공개 설정 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`가 필요합니다. 변경 시 다시 빌드·배포합니다. Service role key는 프론트엔드에 사용하지 않습니다.

## 기록 처리

- Supabase Auth SDK의 PKCE 흐름으로 로그인·세션 복원·토큰 갱신·로그아웃을 처리합니다.
- 계정 기록은 `user_progress`에 저장하고, RLS의 `auth.uid() = user_id`로 접근을 제한합니다. 비로그인 기기의 기존 `device_progress`에는 계정 기록을 쓰지 않습니다.
- 브라우저 캐시는 계정 ID별로 분리합니다. 로그아웃하면 체험 화면으로 돌아가며 계정의 오답이나 저장 문장을 표시하지 않습니다.
- 사용자가 로그인 버튼을 눌렀을 때만 해당 탭의 체험 기록을 가져옵니다. XP·스트릭·작품 진도는 최대값, 문장 목록은 문장 ID로 중복 제거합니다. 두 기록의 XP를 더하지 않습니다.
- 계정 저장에 성공한 뒤 체험 기록과 기기 식별자를 초기화합니다. 가져오기가 실패하면 체험 기록을 삭제하지 않아 재시도할 수 있습니다.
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
```

자동 UI 테스트는 인증/DB 응답을 모의합니다. 실제 Google 계정 왕복과 운영 DB 권한 검증을 대신하지 않습니다.
RLS SQL 자체는 PGlite의 임시 PostgreSQL 인스턴스에서도 검증할 수 있습니다. 별도 임시 디렉터리에 `@electric-sql/pglite@0.6.2`를 설치한 뒤 `node tests/db/user-progress-rls.mjs /절대경로/node_modules/@electric-sql/pglite/dist/index.js`를 실행합니다. 이 도구는 운영 DB에 연결하지 않습니다.
설정 후 실제 계정으로 로그인 → 기존 기록 확인 → 로그아웃 → 다른 기기 재로그인을 확인하세요.
계정 A와 B에서 각각 자신의 기록만 읽고 쓰는지, 비로그인 요청과 A의 B 기록 수정이 차단되는지도 확인해야 합니다.

공식 문서: https://supabase.com/docs/guides/auth/social-sign-in/auth-google
