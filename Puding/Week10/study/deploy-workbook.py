"""Deploy the workbook JAR; AWS CLI profile mdp must already be logged in."""
import json, pathlib, subprocess, time

root = pathlib.Path(__file__).resolve().parent
if (root/'.deploy-state.json').exists():
    raise SystemExit('Deployment state already exists. Inspect the existing instance before creating another one.')
def aws(*args):
    p = subprocess.run(['aws', '--profile', 'mdp', '--region', 'ap-southeast-2', *args], capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(p.stderr)
    return p.stdout.strip()

bucket = 'umc-week10-685459860278-ap-southeast-2'
try:
    aws('s3api','head-bucket','--bucket',bucket)
except RuntimeError:
    aws('s3api','create-bucket','--bucket',bucket,'--create-bucket-configuration','LocationConstraint=ap-southeast-2')
aws('s3api','put-public-access-block','--bucket',bucket,'--public-access-block-configuration','BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true')
jar = next(p for p in (root/'build/libs').glob('*.jar') if not p.name.endswith('-plain.jar'))
aws('s3','cp',str(jar),f's3://{bucket}/movie-app.jar','--only-show-errors')
url = aws('s3','presign',f's3://{bucket}/movie-app.jar','--expires-in','3600')
userdata = '''#!/bin/bash
set -euo pipefail
dnf install -y java-21-amazon-corretto-headless
mkdir -p /opt/movie
curl --fail --silent --show-error 'DOWNLOAD_URL' -o /opt/movie/movie-app.jar
useradd --system --home /opt/movie --shell /sbin/nologin movie || true
p() { aws ssm get-parameter --region ap-southeast-2 --name "/umc/app/$1" --with-decryption --query Parameter.Value --output text; }
umask 077
{
 echo 'SPRING_PROFILES_ACTIVE=prod'
 echo 'SERVER_PORT=8080'
 echo 'DB_PORT=3306'
 printf 'DB_HOST=%s\n' "$(p db-host)"
 printf 'DB_USER=%s\n' "$(p db-user)"
 printf 'DB_NAME=%s\n' "$(p db-name)"
 printf 'DB_PASSWORD=%s\n' "$(p db-password)"
 printf 'JWT_SECRET=%s\n' "$(p jwt-secret)"
 echo 'APP_CORS_ALLOWED_ORIGINS=http://localhost:5173'
} > /opt/movie/movie.env
chown movie:movie /opt/movie/movie-app.jar
cat > /etc/systemd/system/movie.service <<'UNIT'
[Unit]
Description=Week10 Spring Boot movie API
After=network-online.target
Wants=network-online.target
[Service]
User=movie
WorkingDirectory=/opt/movie
EnvironmentFile=/opt/movie/movie.env
ExecStart=/usr/bin/java -Xmx384m -jar /opt/movie/movie-app.jar
Restart=on-failure
RestartSec=15
NoNewPrivileges=true
PrivateTmp=true
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now movie
'''.replace('DOWNLOAD_URL', url)
path = root/'userdata.generated.sh'
path.write_text(userdata)
path.chmod(0o600)
try:
    aws('ec2','authorize-security-group-ingress','--group-id','sg-0649def1be84302cd','--protocol','tcp','--port','8080','--cidr','0.0.0.0/0')
except RuntimeError as e:
    if 'InvalidPermission.Duplicate' not in str(e): raise
data = json.loads(aws('ec2','run-instances','--image-id','ami-013f66a12d3857f32','--instance-type','t3.micro','--iam-instance-profile','Name=umc-app-instance','--subnet-id','subnet-00160e371b1a1e19c','--security-group-ids','sg-0649def1be84302cd','--associate-public-ip-address','--metadata-options','HttpTokens=required','--user-data',f'file://{path}','--tag-specifications','ResourceType=instance,Tags=[{Key=Name,Value=umc-week10-movie}]','--output','json'))
instance = data['Instances'][0]['InstanceId']
state = {'instanceId':instance,'bucket':bucket,'jar':jar.name}
(root/'.deploy-state.json').write_text(json.dumps(state))
path.unlink()
print(json.dumps(state))
