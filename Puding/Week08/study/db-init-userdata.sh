#!/bin/bash
set -euo pipefail
exec > >(tee /var/log/umc-db-init.log) 2>&1

REGION=ap-southeast-2

dnf install -y mariadb105 || dnf install -y mariadb

p() {
  aws ssm get-parameter \
    --region "$REGION" \
    --name "/umc/app/$1" \
    --with-decryption \
    --query 'Parameter.Value' \
    --output text
}

DB_HOST=$(p db-host)
DB_USER=$(p db-user)
DB_PASSWORD=$(p db-password)
DB_NAME=$(p db-name)

cat > /tmp/umc-schema.sql <<'SQL'
CREATE TABLE IF NOT EXISTS member (
    member_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) NOT NULL,
    password VARCHAR(60) NOT NULL,
    nickname VARCHAR(50) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_member_email UNIQUE (email),
    CONSTRAINT uk_member_nickname UNIQUE (nickname)
);

CREATE TABLE IF NOT EXISTS rating (
    rating_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id BIGINT NOT NULL,
    movie_id BIGINT NOT NULL,
    score TINYINT NOT NULL,
    comment TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_rating_member FOREIGN KEY (member_id) REFERENCES member(member_id),
    CONSTRAINT uk_rating_member_movie UNIQUE (member_id, movie_id),
    CONSTRAINT ck_rating_score CHECK (score BETWEEN 1 AND 5)
);

CREATE TABLE IF NOT EXISTS favorite (
    favorite_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id BIGINT NOT NULL,
    movie_id BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_favorite_member FOREIGN KEY (member_id) REFERENCES member(member_id),
    CONSTRAINT uk_favorite_member_movie UNIQUE (member_id, movie_id)
);
SQL

MYSQL_PWD="$DB_PASSWORD" mysql \
  --host="$DB_HOST" \
  --user="$DB_USER" \
  "$DB_NAME" \
  < /tmp/umc-schema.sql

MYSQL_PWD="$DB_PASSWORD" mysql \
  --host="$DB_HOST" \
  --user="$DB_USER" \
  "$DB_NAME" \
  --batch --skip-column-names \
  --execute='SHOW TABLES;' \
  | sort > /var/tmp/umc-db-tables.txt

unset DB_PASSWORD
touch /var/tmp/umc-db-init.done
