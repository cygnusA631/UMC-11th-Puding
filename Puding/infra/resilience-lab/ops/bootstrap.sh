#!/bin/bash
set -euo pipefail
dnf install -y java-21-amazon-corretto-headless amazon-cloudwatch-agent docker
systemctl enable --now docker
mkdir -p /opt/resilience
curl -fsS '__JAR_URL__' -o /opt/resilience/app.jar
useradd --system --home /opt/resilience --shell /sbin/nologin movie || true
p() { aws ssm get-parameter --region ap-southeast-2 --name "/umc/app/$1" --with-decryption --query Parameter.Value --output text; }
umask 077
pool_size="$(p resilience-pool-size)"
optimized_write="$(p resilience-optimized)"
[[ "$pool_size" =~ ^[0-9]+$ ]]
[[ "$optimized_write" == true || "$optimized_write" == false ]]
{
 echo 'SPRING_PROFILES_ACTIVE=prod'
 echo 'SERVER_PORT=3000'
 echo 'DB_PORT=3306'
 printf 'DB_POOL_SIZE=%s\n' "$pool_size"
 printf 'LAB_OPTIMIZED_WRITE=%s\n' "$optimized_write"
 printf 'DB_HOST=%s\n' "$(p db-host)"
 printf 'DB_USER=%s\n' "$(p db-user)"
 printf 'DB_NAME=%s\n' "$(p db-name)"
 printf 'DB_PASSWORD=%s\n' "$(p db-password)"
 printf 'JWT_SECRET=%s\n' "$(p jwt-secret)"
} > /opt/resilience/app.env
chown movie:movie /opt/resilience/app.jar
cat >/etc/systemd/system/resilience.service <<'UNIT'
[Unit]
After=network-online.target
Wants=network-online.target
[Service]
User=movie
WorkingDirectory=/opt/resilience
EnvironmentFile=/opt/resilience/app.env
ExecStart=/usr/bin/java -Xmx320m -jar /opt/resilience/app.jar
Restart=on-failure
RestartSec=10
NoNewPrivileges=true
PrivateTmp=true
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now resilience
cat >/opt/aws/amazon-cloudwatch-agent/etc/resilience.json <<'CW'
{"metrics":{"namespace":"CWAgent","append_dimensions":{"AutoScalingGroupName":"${aws:AutoScalingGroupName}"},"aggregation_dimensions":[["AutoScalingGroupName"]],"metrics_collected":{"mem":{"measurement":["mem_used_percent"],"metrics_collection_interval":60}}}}
CW
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s -c file:/opt/aws/amazon-cloudwatch-agent/etc/resilience.json
# Keep the existing Fleet Management pipelines; never print their credentials.
export GC_FLEET_URL="$(p gc-fleet-url)" GC_FLEET_USER="$(p gc-fleet-user)"
export GC_TOKEN="$(p gc-token)" GC_PROM_URL="$(p gc-prom-url)" GC_PROM_USER="$(p gc-prom-user)"
export MYSQL_DSN="$(p mysql-dsn)"
export GCLOUD_RW_API_KEY="$GC_TOKEN"
mkdir -p /opt/alloy /var/lib/alloy
cat >/opt/alloy/config.alloy <<'ALLOY'
logging { level = "info" }
remotecfg {
  url = sys.env("GC_FLEET_URL")
  basic_auth {
    username = sys.env("GC_FLEET_USER")
    password = sys.env("GC_TOKEN")
  }
  id = constants.hostname
  poll_frequency = "5m"
}
ALLOY
docker run -d --name alloy --restart unless-stopped --network host --pid host \
 -v /:/rootfs:ro -v /var/run/docker.sock:/var/run/docker.sock:ro \
 -v /opt/alloy/config.alloy:/etc/alloy/config.alloy:ro -v /var/lib/alloy:/var/lib/alloy \
 -e GC_FLEET_URL -e GC_FLEET_USER -e GC_TOKEN -e GC_PROM_URL -e GC_PROM_USER -e MYSQL_DSN -e GCLOUD_RW_API_KEY \
 -e APP_METRICS_ADDR=127.0.0.1:3000 -e APP_METRICS_PATH=/actuator/prometheus grafana/alloy:v1.20.1 run --storage.path=/var/lib/alloy /etc/alloy/config.alloy
