# API do Ramo. Os testes rodam no CI; aqui só empacotamos.
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q package -DskipTests

FROM eclipse-temurin:21-jre
# fontconfig: a imagem de compartilhamento é desenhada com Java2D, que falha sem ele.
RUN apt-get update && apt-get install -y --no-install-recommends fontconfig curl && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 10001 ramo && mkdir -p /dados/arquivos && chown -R ramo /dados
WORKDIR /app
COPY --from=build /app/target/ramo-api-*.jar app.jar
USER ramo
ENV SPRING_PROFILES_ACTIVE=prod JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -Djava.awt.headless=true"
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=90s --retries=5 CMD curl -fsS http://localhost:8080/actuator/health/readiness || exit 1
ENTRYPOINT ["java", "-jar", "app.jar"]
