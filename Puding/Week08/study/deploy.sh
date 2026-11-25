#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE="${AWS_PROFILE:-mdp}"
export AWS_REGION=ap-southeast-2
export AWS_DEFAULT_REGION=ap-southeast-2

BASE_SHA=$(git rev-parse --short HEAD)
TAG="${BASE_SHA}-$(date -u +%Y%m%d%H%M%S)"

ECR=$(aws ecr describe-repositories \
  --repository-names umc-app \
  --query 'repositories[0].repositoryUri' \
  --output text)

REGISTRY="${ECR%%/*}"
IMAGE="${ECR}:${TAG}"

echo "배포 이미지: $IMAGE"

# 1. x86_64 이미지 빌드 및 ECR 푸시
aws ecr get-login-password \
  | docker login \
      --username AWS \
      --password-stdin \
      "$REGISTRY"

docker buildx build \
  --platform linux/amd64 \
  --tag "$IMAGE" \
  --push \
  .

# 2. 새로 생성되는 인스턴스가 읽을 이미지 주소 변경
aws ssm put-parameter \
  --name /umc/app/image \
  --type String \
  --value "$IMAGE" \
  --overwrite

# 3. 새 인스턴스를 먼저 띄우는 방식으로 전체 인스턴스 교체
REFRESH_ID=$(aws autoscaling start-instance-refresh \
  --auto-scaling-group-name umc-asg \
  --strategy Rolling \
  --preferences '{
    "MinHealthyPercentage": 100,
    "MaxHealthyPercentage": 150,
    "InstanceWarmup": 180,
    "SkipMatching": false
  }' \
  --query 'InstanceRefreshId' \
  --output text)

echo "Instance Refresh 시작: $REFRESH_ID"

# 4. 완료 상태 확인
while true; do
  STATUS=$(aws autoscaling describe-instance-refreshes \
    --auto-scaling-group-name umc-asg \
    --instance-refresh-ids "$REFRESH_ID" \
    --query 'InstanceRefreshes[0].Status' \
    --output text)

  PERCENT=$(aws autoscaling describe-instance-refreshes \
    --auto-scaling-group-name umc-asg \
    --instance-refresh-ids "$REFRESH_ID" \
    --query 'InstanceRefreshes[0].PercentageComplete' \
    --output text)

  echo "상태=$STATUS 진행률=${PERCENT}%"

  case "$STATUS" in
    Successful)
      break
      ;;
    Pending|InProgress|Baking)
      sleep 15
      ;;
    *)
      REASON=$(aws autoscaling describe-instance-refreshes \
        --auto-scaling-group-name umc-asg \
        --instance-refresh-ids "$REFRESH_ID" \
        --query 'InstanceRefreshes[0].StatusReason' \
        --output text)

      echo "배포 실패: $STATUS"
      echo "$REASON"
      exit 1
      ;;
  esac
done

# 5. ALB 최종 확인
TG=$(aws elbv2 describe-target-groups \
  --names umc-app-tg \
  --query 'TargetGroups[0].TargetGroupArn' \
  --output text)

aws elbv2 describe-target-health \
  --target-group-arn "$TG" \
  --query 'TargetHealthDescriptions[].{Instance:Target.Id,State:TargetHealth.State}' \
  --output table

ALB=$(aws elbv2 describe-load-balancers \
  --names umc-alb \
  --query 'LoadBalancers[0].DNSName' \
  --output text)

curl --fail --show-error \
  "http://$ALB/docs/openapi.json" \
  >/dev/null

echo "배포 성공: http://$ALB"
