# Jenkins Demo Employee API

A single-module Spring Boot 3 REST API for learning GitHub → Jenkins → Maven → Docker Desktop CI/CD. It uses Java 17, an in-memory store, Jakarta validation, JUnit 5, Mockito, and JaCoCo.

## Architecture and structure

The controller handles HTTP and maps DTOs; the service contains employee operations; the repository stores immutable employee records in a concurrent map. A global `@RestControllerAdvice` handles validation and missing employees. Two sample employees are loaded at startup. Changes are lost when the process restarts.

```text
src/main/java/com/example/jenkinsdemo/
├── controller/       # Employee REST and health endpoints
├── dto/              # Validated request and response types
├── entity/           # Employee record
├── exception/        # Not-found and global error handling
├── repository/       # In-memory store and sample data
├── service/          # Business operations
└── JenkinsDemoApplication.java
src/main/resources/application.yml
src/test/java/com/example/jenkinsdemo/{controller,service}/
Dockerfile  Jenkinsfile  pom.xml  README.md
```

## Run locally on macOS

Install JDK 17, Maven 3.8+, Git, and Docker Desktop. Start Docker Desktop before using its CLI. Check tools:

```bash
java -version
mvn -version
git --version
docker --version
docker info
```

```bash
mvn clean
mvn compile
mvn test
mvn package
java -jar target/jenkins-demo-api.jar
```

Alternatively:

```bash
mvn clean package
docker build -t jenkins-demo-api:local .
docker run --rm --name jenkins-demo-api -p 8081:8081 jenkins-demo-api:local
```

The API listens on 8081 (`SERVER_PORT` can override it). The Dockerfile uses a Java 17 Temurin Alpine runtime and runs as an unprivileged user.

## API examples

```bash
curl -i http://localhost:8081/api/health
curl -i http://localhost:8081/api/employees
curl -i http://localhost:8081/api/employees/1
curl -i -X POST http://localhost:8081/api/employees \
  -H 'Content-Type: application/json' \
  -d '{"name":"Taylor Kim","email":"taylor@example.com","department":"Platform","salary":88000.00}'
curl -i -X PUT http://localhost:8081/api/employees/1 \
  -H 'Content-Type: application/json' \
  -d '{"name":"Alex Morgan","email":"alex@example.com","department":"Platform","salary":99000.00}'
curl -i -X DELETE http://localhost:8081/api/employees/2
```

List/get/update return 200, create returns 201 with `Location`, delete returns 204, missing IDs return 404, and invalid bodies return 400. Actuator health is at `/actuator/health`.

Inspect containers and images:

```bash
docker image ls jenkins-demo-api
docker ps --filter name=jenkins-demo-api
docker logs jenkins-demo-api
docker stop jenkins-demo-api
docker rm jenkins-demo-api
```

## Push to GitHub

Create an empty repository on GitHub. Then from this directory:

```bash
git init
git add .
git commit -m "Create Jenkins demo employee API"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/jenkins-demo-api.git
git push -u origin main
```

Replace `YOUR_ACCOUNT`. For HTTPS, use a GitHub Personal Access Token through Git's credential prompt/helper, never in the remote URL or source. Or configure an SSH key and use `git@github.com:YOUR_ACCOUNT/jenkins-demo-api.git`. For a private repo, save a token or SSH key as a Jenkins credential and refer to its ID. Public repos need no credentials.

## Configure Jenkins on macOS

### Tools and Docker Desktop access

In **Manage Jenkins → Tools** (older Jenkins: **Global Tool Configuration**), configure JDK 17 and Maven, or install them on the build agent. Ensure Git is available. Jenkins does not necessarily inherit the interactive Terminal PATH: set `JAVA_HOME` and `PATH` in the agent/service launch environment or node properties. Verify the environment in the pipeline log.

Docker commands must run on an agent with Docker Desktop access. Docker Desktop exposes its daemon to the logged-in macOS user through the active Docker context/socket. Run the agent as that user where practical, start Docker Desktop at login, and check `docker context show` and `docker info` as the Jenkins process user. A service running in another account or outside the desktop session may not see the socket. If `docker info` fails, check Docker Desktop is running, `DOCKER_HOST`, `DOCKER_CONTEXT`, active context, and the agent launch environment; restart the agent after environment changes. Avoid broad socket permissions.

The pipeline deploys on the agent's Docker daemon, binds host port 8081, and replaces the container named `jenkins-demo-api`. Ensure the port is available and disable concurrent builds for this job.

### Create a Pipeline job

1. Install/enable Jenkins Pipeline and Git plugins.
2. Choose **New Item → Pipeline**.
3. Under **Pipeline script from SCM**, choose Git, enter the HTTPS/SSH repository URL, set branch `main`, configure credentials only for a private repository, and use `Jenkinsfile` as Script Path.
4. Save and choose **Build Now**. With SCM configuration, `checkout scm` uses the configured repository and branch.
5. Alternatively use an inline Pipeline script: the parameters `GITHUB_REPO_URL` and `GIT_BRANCH` select a repository and branch; `GIT_CREDENTIALS_ID` optionally names a Jenkins credential for a private repo.

Install Java, Maven, Git, Docker CLI, and curl on the executing agent, not only on the Jenkins controller. Configure named tools in Jenkins or its PATH. Do not place secrets in Jenkinsfile or repository URLs.

## Jenkins pipeline stages

| Stage | What it runs and why | Expected result | Failure action |
| --- | --- | --- | --- |
| Checkout | Jenkins SCM checkout or configured Git URL/branch; prints branch and commit | Source revision is identified | Check URL, branch, network, Git plugin, credentials |
| Environment Verification | `java -version`, `mvn -version`, `docker --version`, `docker info` | Java 17, Maven and working Docker daemon shown | Fix agent PATH/JAVA_HOME, tool setup or Docker Desktop access |
| Maven Clean | `mvn clean` removes stale output | `target` cleared | Check Maven and workspace permissions |
| Maven Compile | `mvn compile` | Java sources compile | Fix compiler errors or JDK selection |
| Unit Test | `mvn test`; produces Surefire XML and JaCoCo report | Tests pass | Pipeline stops on failed tests; inspect test output |
| Maven Package | `mvn package -DskipTests` after tests; archives executable JAR | `target/jenkins-demo-api.jar` fingerprinted | Inspect Maven/Spring Boot packaging errors |
| Docker Build | Builds `jenkins-demo-api:<BUILD_NUMBER>` and `jenkins-demo-api:latest` | Both tags shown by Docker | Check daemon, Dockerfile, disk space |
| Docker Deploy | Removes old named container, runs new one with restart policy and port mapping | One app container on host port 8081 | Check port, daemon, container logs, build concurrency |
| Verify Application | Retries health URL up to 60s, then fetches employees | Both endpoints return successful responses | Inspect `docker logs`, startup, port mapping |
| Post actions | Always publishes JUnit XML, archives JaCoCo, removes workspace, prints outcome | Reports in Jenkins; container remains running | Inspect report/artifact permissions and console log |

JUnit results are published even if a later stage fails. `/api/health` is this app's route; Actuator separately supplies `/actuator/health`. JaCoCo HTML is under `target/site/jacoco/` and Surefire XML under `target/surefire-reports/`.

## Trigger from GitHub pushes

For **Pipeline script from SCM**, enable **GitHub hook trigger for GITScm polling**. In GitHub repository settings add a webhook at `https://YOUR_JENKINS_HOST/github-webhook/`, content type `application/json`, push events. Jenkins must be reachable from GitHub through a secured endpoint or approved webhook relay. If Jenkins is local and cannot receive inbound requests, configure **Poll SCM**, for example `H/5 * * * *`. Pushes then build, test, package, and deploy.

## Troubleshooting

- `mvn: command not found` or incorrect Java: configure JDK/Maven or the agent PATH; inspect Environment Verification and restart the agent after changing its launch environment.
- Java release/class version errors: select JDK 17 for Jenkins.
- Maven cannot download dependencies: check network/proxy and Maven Central or mirror access.
- `docker: command not found`: install Docker Desktop CLI and add it to the agent PATH; Terminal's PATH may differ.
- Docker daemon connection failure: start Docker Desktop and verify context/socket as the Jenkins user with `docker info`.
- Port 8081 is busy: stop the other listener or update the port consistently in application settings, pipeline and health check.
- Container exits or times out: inspect `docker ps -a`, `docker logs jenkins-demo-api`, and `docker inspect jenkins-demo-api`.
- GitHub authentication failure: use Jenkins credentials for private repos and verify credential ID, URL, and branch. Never embed a token.
- Webhook does not run: inspect GitHub delivery and Jenkins reachability/plugin setup; use Poll SCM when inbound access is unavailable.
- Conflicting deploys: disable concurrent Jenkins builds because they replace the same named container.

JaCoCo reports can also be generated locally with `mvn test` or `mvn verify`; open `target/site/jacoco/index.html`.
