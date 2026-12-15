# syntax=docker/dockerfile:1
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -q -DskipTests dependency:go-offline
COPY src/ src/
RUN ./mvnw -q -DskipTests clean package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -r -u 1001 tupa \
    && mkdir -p /app/.local/adjuntos \
    && chown -R tupa:tupa /app
COPY --from=build /app/target/*.jar app.jar
USER tupa
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
