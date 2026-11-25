FROM eclipse-temurin:21-jdk-alpine AS build

WORKDIR /app

COPY gradlew .
COPY gradle ./gradle
COPY build.gradle settings.gradle ./
COPY src ./src

RUN chmod +x gradlew \
    && ./gradlew bootJar --no-daemon

FROM eclipse-temurin:21-jre-alpine

WORKDIR /app

COPY --from=build /app/build/libs/movie-week08-0.0.1-SNAPSHOT.jar app.jar

ENV SERVER_PORT=3000
EXPOSE 3000

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
