# Spring Boot 한계 측정 리포트

- 측정일: 2026-11-29
- 구성: ALB + t3.micro 2대 + RDS db.t4g.micro
- 대상: `POST /movie-records`
- 단계별 실행 시간: 40초
- 각 단계마다 새 회원과 새 JWT 사용
- 성공 기준: HTTP 201

| 목표 RPS | 실제 성공 처리량 | 전송/성공 | 실패(유형) | 발사 누락 | 클라이언트 p95 | 판정 |
| ---: | ---: | ---: | --- | ---: | ---: | --- |
| 200 | 200.0/s | 8,000 / 8,000 | 0 | 0 (0%) | 998ms | 정상 |
| 400 | 397.9/s | 15,917 / 15,917 | 0 | 83 (0.5%) | 395ms | 정상 |
| 600 | 587.2/s | 23,489 / 23,489 | 0 | 511 (2.1%) | 597ms | 발생기 경고 |
| 800 | 764.4/s | 30,574 / 30,574 | 0 | 1,426 (4.5%) | 631ms | 발생기 포화 |

## 결론

워크북 범위인 200~800 목표 RPS에서는 애플리케이션 처리량이 꺾이지 않았고 실패도 없었다. 최고 단계에서 **40초 동안 평균 약 764 RPS의 성공 처리량**을 관찰했다. 서비스의 지속 가능한 처리 한계는 아직 확인하지 못했다. 600과 800 단계에서 맥의 Node 기반 부하 발생기가 목표 슬롯을 일부 놓쳤으므로, 이 두 단계의 목표 RPS와 실제 성공 처리량을 구분해야 한다.

클라이언트 p95에는 맥과 AWS 시드니 리전 사이의 네트워크 왕복 시간이 포함된다. 서버 자체 처리 지연은 Grafana의 `http_server_requests_seconds_bucket`으로 판단한다.

## Grafana에서 기록할 값

각 테스트 시간 구간을 선택한 뒤 다음 PromQL의 최댓값을 기록한다.

```promql
sum(rate(http_server_requests_seconds_count{job="app",application="umc-movie",uri!~"/actuator.*|/health"}[1m]))
```

```promql
histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{job="app",application="umc-movie",uri!~"/actuator.*|/health"}[1m]))) * 1000
```

```promql
1 - avg(rate(node_cpu_seconds_total{mode="idle"}[5m]))
```

```promql
max(mysql_global_status_threads_connected)
```

```promql
max(mysql_global_status_threads_running)
```

## 측정 시각 (한국 시간)

| 목표 RPS | 시작 | 종료 |
| ---: | --- | --- |
| 200 | 18:09:41 | 18:10:21 |
| 400 | 18:10:43 | 18:11:23 |
| 600 | 18:11:46 | 18:12:26 |
| 800 | 18:12:48 | 18:13:29 |
