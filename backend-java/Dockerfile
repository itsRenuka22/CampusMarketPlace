FROM maven:3.10.1-eclipse-temurin-21 AS build
WORKDIR /workspace

# Copy only what we need first to leverage Docker layer caching
COPY pom.xml ./
COPY src ./src

RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /workspace/target/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
