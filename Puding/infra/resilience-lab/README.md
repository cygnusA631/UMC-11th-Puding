# 3주차 — 장애를 견디는 Spring Boot 실습

워크북: https://app.notion.com/p/42a5056fdfa980c993f4cb49fea2bfb9

## 재현 구성

9주차 이후 Spring Boot 코드를 별도 실습 프로젝트로 복사했다. 기본 쓰기 경로와 개선 쓰기 경로를 같은 JAR에서 환경변수로 선택한다. 기존 주차 소스는 수정하지 않는다.

- `LAB_OPTIMIZED_WRITE=false`: 회원 조회·중복 조회 후 평점/즐겨찾기 저장
- `LAB_OPTIMIZED_WRITE=true`: 회원 프록시를 FK로 전달하고 두 INSERT만 수행
- `DB_POOL_SIZE`: Hikari 최대 커넥션 10 또는 20
- DB UNIQUE/FK 위반은 기존 409/회원 없음 404 형식으로 변환
- 실제 트랜잭션 내 두 번째 INSERT 실패 시 첫 번째 INSERT도 rollback
- 생존 확인: `/actuator/health/liveness`, DB 준비 확인: `/actuator/health/readiness`

로컬 H2 통합 테스트를 포함해 48개 테스트가 통과했다. 개선 경로 SQL 2문장, 두 번째 INSERT 실패 후 평점 없음, 없는 회원의 FK 거부를 추가 검증했다. 이 테스트 결과는 RDS 실측 결과와 구분한다.

## 측정 원칙

지난 2주차 측정은 800 목표 RPS에서도 서버의 최대 처리 한계를 찾지 못했다. 워크북의 Node.js 예제 수치를 이 Spring Boot 앱의 결과로 사용하지 않는다. 동일한 EC2·RDS 구성과 요청 형태로 개선 전후를 재측정한다.

첫 연속 발생기 실행에서 첫 단계 이후 대부분 타임아웃이 발생했으나 종료 후 DB 풀은 유휴 상태였다. 새 발생기 프로세스의 400 RPS 실행에서는 5,983건 모두 성공했다. 이 차이를 서버 병목이라고 단정하지 않으며 비교 측정은 단계마다 새 프로세스를 사용한다. 모든 성공률은 실제 전송 요청 기준이며 발사 누락도 함께 기록한다.

## 실행 도구

- `ops/provision.py`: 비공개 JAR 전송, 새 시작 템플릿 버전·ALB·ASG 구성
- `ops/compare.py`: 기본 풀 10 / 풀 20 / 최적화 경로 비교
- `ops/snapshot.py`: 앱 풀·CPU·메모리 상태 저장
- `ops/policies.py`: CPU/메모리 Target Tracking 구성
- `ops/stress.py`: 시간 제한과 메모리 여유 제한이 있는 실습 부하
- `ops/autoscale_experiment.py`: 5 RPS 요청을 유지하며 확장 타임라인 수집

처음 부팅 시 Java·Docker·CloudWatch Agent 설치가 필요해 health-check grace period를 600초로 확보했다. `default-instance-warmup`은 120초다. 앱 서버가 생성되는 동안 과금되며 최대 인스턴스 수는 3대로 제한한다.

## 주의와 한계

메모리 기준선이 이미 70%를 넘어 워크북의 70%를 그대로 적용하면 부하를 주지 않아도 확장될 수 있다. 실험 전 실제 메모리 기준선과 여유를 확인한다. 여유가 부족하면 메모리 고갈을 강제로 만들지 않고 실험 구성을 조정한다.

최종 측정 결과와 종료 상태는 실습 완료 후 결과 보고서에 기록한다. 아직 수행하지 않은 확장·복구는 완료로 표시하지 않는다.

## 최종 결과

[RESULTS.md](RESULTS.md)에 실측 표와 한계를 정리했다. 최적화 경로의 목표800RPS에서 전송15,835건 모두 성공했지만 발사 누락165건이 있었고, 조건별 측정 시간대가 달라 개선 배수는 확정하지 않는다.

자동 확장 정책 생성과 메모리 지표 수집까지 수행했다. 이후 새 EC2 생성이 조직 SCP explicit deny로 막혀 확장 검증은 중단했다. CPU 부하와 확장 정책을 제거하고 ASG0대, ALB 삭제, RDS 중지를 요청했다. 보존된 DB/EBS 등 저장 비용은 남으며 RDS는 중지7일 후 자동 재시작된다.

재개 전에는 조직 정책 허용, S3 JAR 재업로드, 유효한 부팅 URL 및 시작 템플릿 적용 여부를 먼저 확인해야 한다. 과거 결과 파일 중 발생기 문제가 섞인 실행은 개선 효과 비교에 사용하지 않는다.
