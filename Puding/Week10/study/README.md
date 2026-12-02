# 10주차 — 배포하고 결과물 완성하기

9주차 Spring Boot 앱을 기반으로 운영 프로필을 분리하고 AWS EC2와 기존 RDS에 배포했다.

- API: http://13.55.140.196:8080
- Swagger: http://13.55.140.196:8080/swagger-ui/index.html
- EC2: 시드니, `i-0a25ec8fd357f6403` (t3.micro)
- RDS: `umc-mysql` (기존 `umc_movie_week08` DB 재사용)
- 프로세스: systemd `movie.service`, Java 21, prod 프로필, `ddl-auto=validate`

2026-12-02 캡처와 검증을 마친 뒤 EC2·RDS 모두 `stopped` 상태로 중지했다. 위 주소는 배포 당시 주소이며 현재 접속할 수 없다. 로컬 캡처 서버도 종료했다.

## 로컬 검증

```sh
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./gradlew build
API_BASE_URL=http://13.55.140.196:8080 python3 verify-deployment.py
```

테스트 45개(실패 0, H2 통합 테스트 포함), 외부 API 요청 17개가 통과했다. 배포 환경의 MySQL에서 가입·로그인·인증·평점·즐겨찾기·중복 및 영화 기록 후속 조회를 확인했다. 실패 영화 기록은 저장 전 중복 검사에서 거절되므로 이 결과만으로 두 번째 SQL 실패 후 rollback을 입증하지 않는다. H2 통합 테스트에서는 실제 두 번째 INSERT 실패와 첫 INSERT rollback을 검증했다.

`http://localhost:5173`의 검증 페이지에서 API의 401 JSON을 읽어 CORS 성공을 브라우저에서도 확인했다. 배포된 HTTPS 프론트 연동은 별도이며 현재 허용 Origin은 로컬 5173이다.

## 비용과 정리

조회한 AWS Pricing API 기준 시드니 Linux t3.micro는 $0.0132/시간, MySQL db.t4g.micro Single-AZ는 $0.025/시간이다. 합계 $0.0382/시간(24시간 약 $0.9168)이며 EC2 퍼블릭 IPv4·8GiB gp3 EBS·20GiB RDS 저장 공간·전송·세금·크레딧은 별도다. 실제 청구액은 이 숫자와 다르다.

실습 후 아래 명령으로 컴퓨팅을 중지한다. 중지 후 저장 비용은 남으며 RDS는 최대 7일 뒤 자동 재시작될 수 있다. EC2 재시작 시 IP가 바뀔 수 있다.

```sh
aws ec2 stop-instances --profile mdp --region ap-southeast-2 --instance-ids i-0a25ec8fd357f6403
aws rds stop-db-instance --profile mdp --region ap-southeast-2 --db-instance-identifier umc-mysql
```

JAR 전송용 임시 S3 객체·버킷은 배포 확인 후 삭제했다. ASG·ALB·NAT Gateway는 이번 배포에 사용하지 않았다. 비밀 값은 SSM에서 서버 환경 파일(권한 600)로 읽으며 Git에 포함하지 않는다. 키 파일 대신 SSM으로 관리한다.

기록: https://app.notion.com/p/fde5056fdfa9827091c8814cbc44e90b
