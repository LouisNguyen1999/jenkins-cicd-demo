FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --chown=10001:10001 target/jenkins-demo-api.jar app.jar
USER 10001:10001
EXPOSE 8081
ENV SERVER_PORT=8081
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
