FROM eclipse-temurin:21-jdk AS development
WORKDIR /app
COPY --chmod=755 gradlew ./
COPY gradle/wrapper/ gradle/wrapper/
COPY build.gradle.kts settings.gradle.kts gradle.properties ./
RUN ./gradlew --no-daemon --no-configuration-cache dependencies --configuration runtimeClasspath
COPY src/main/ src/main/
CMD ["./gradlew", "--no-daemon", "--no-configuration-cache", "bootRun"]

FROM development AS build
RUN ./gradlew --no-daemon --no-configuration-cache bootJar

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/build/libs/*.jar app.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
