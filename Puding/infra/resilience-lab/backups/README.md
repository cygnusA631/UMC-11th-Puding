# AWS 실습 JSON 백업

- `2026-12-17/manifest.json`: 테이블 DDL, 행 수, 분할 JSON 파일 목록과 SHA-256
- `2026-12-17/member-*.json`: 회원 ID/시간 정보와 가명 이메일·닉네임. 비밀번호는 null
- `2026-12-17/rating-*.json`, `favorite-*.json`: 관계 ID·영화 ID·점수·시간 정보. 자유 입력 댓글은 null
- `2026-12-17/ec2-application.json`: 선택한 앱 파일 목록, 앱 실행 서비스 설정. 실행 비밀값과 JAR 내용은 제외
- `2026-12-17/infrastructure.json`: 재구성에 필요한 AWS 자원 설정과 SSM 파라미터 이름. 비밀값은 제외

## 로컬 원본

`private/database.json.gz`는 일관된 MySQL 트랜잭션에서 추출한 전체 테이블 DDL/행 데이터다. 비밀번호 해시와 개인 데이터가 포함될 수 있으므로 Git에서 제외한다. `private/host.json.gz`에는 선택한 앱 설정 파일의 원본이 들어 있다. 이 파일에는 서버 비밀값이 포함될 수 있어 로컬 권한을 제한한다. `private/manifest.json`의 SHA-256은 다운로드 검증에 사용한다.

**GitHub 백업은 민감정보를 제거한 논리 백업이며 원본 전체 백업과 다르다.** 이메일·닉네임·비밀번호 해시·댓글의 원래 값은 GitHub에서 복구할 수 없다. 로컬 private 폴더도 별도로 안전하게 보관해야 원본을 유지할 수 있다.

## 복원 시 주의

빈 MySQL 데이터베이스에 DDL을 적용한 뒤 member → rating/favorite 순서로 JSON 행을 읽어 INSERT한다. 공개 백업의 member.password는 null이므로 삽입 전에 새로운 비밀번호 해시를 지정해야 한다. 운영 계정 인증정보는 새로 발급하고 SSM에 등록한다. 실제 복원 리허설은 수행하지 않았으며 백업 파일 구조·행 수·참조 관계·체크섬을 검증한다.

EC2 관련 JSON은 `/opt/movie`와 `movie.service`의 선택 파일 백업이다. **EBS 전체 블록 이미지나 운영체제 전체 복제본은 아니다.** JAR는 Git 소스로 다시 빌드하고 운영체제·Java는 다시 설치해야 한다. 전체 디스크 복원이 필요하면 별도 EBS 스냅샷이 필요하며 저장 비용이 발생한다.

## 백업 검증 결과

2026-12-17 원본 JSON에는 회원1,535건, 평점326,641건, 즐겨찾기326,642건이 포함된다. 공개 JSON의 행 수·파일별 SHA-256·member_id 참조 관계·민감정보 제거를 검증했다. `python3 ops/validate_public_backup.py`로 재검증할 수 있다. 원본 압축 JSON은 약3.5MiB, GitHub용 분할 JSON은 약86MiB다.

백업 후 EC2와 RDS가 모두 stopped인 것을 확인했다. `2026-12-17/shutdown-status.json`에 최종 상태를 남겼다. RDS 자동 재시작 예정은2026-12-24 00:55경(KST)으로 갱신됐다. 중지 후에도 DB와 EBS 저장 비용은 남는다.
