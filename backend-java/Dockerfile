# ---- Build the jar
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B -DskipTests dependency:go-offline
COPY src ./src
RUN mvn -q -B -DskipTests package

# ---- Run the jar
FROM eclipse-temurin:21-jre
WORKDIR /app

# Install curl for health checks
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

# Keep only app-local defaults here (no secrets)
ENV SERVER_PORT=8080 \
    FILE_UPLOAD_DIR=/data/uploads

# Copy the fat jar built above
COPY --from=build /app/target/*.jar /app/app.jar

# Persist uploads across restarts
VOLUME ["/data/uploads"]

# Document the container's internal port
EXPOSE 8080

# Start Spring Boot (listens on SERVER_PORT, default 8080)
ENTRYPOINT ["java","-jar","/app/app.jar"]
