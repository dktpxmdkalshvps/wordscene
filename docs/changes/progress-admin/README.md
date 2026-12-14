## 요구사항
개인 기록 유지보수 권한을 앱 접근 권한과 분리한다.
## 계획 및 확인
- [x] API 역할과 PUBLIC의 TRUNCATE, REFERENCES, TRIGGER 회수
- [x] 별도 NOLOGIN 역할 wordscene_progress_admin 생성. postgres만 관리하며 검수 암호로 승격하지 않는다.
- [x] 운영 DB에서 역할별 유효 권한 조회. authenticated와 service_role CRUD 유지, anon 없음.
RLS와 데이터는 변경하지 않는다. 이 마이그레이션은 운영에 이미 적용했으므로 다시 실행하지 않는다.