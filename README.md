# Jenkins Demo Fullstack Employee Directory

A learning monorepo that combines the existing Spring Boot employee API with a React/TypeScript dashboard, Nginx reverse proxy, Docker Compose, and a unified Jenkins pipeline. Backend API contracts and production Java classes are preserved. The previous backend pipeline is backed up as `Jenkinsfile.backend-backup`.

## Architecture

```text
Browser :8080 → React static app (Nginx) → /api/* reverse proxy → Spring Boot :8081
Jenkins → checkout → backend build/test → frontend lint/test/build → two Docker images
        → Compose deployment → backend + frontend/proxy smoke tests
```

The frontend uses relative `/api/...` URLs, so browser traffic stays same-origin. The app listens on `http://localhost:8080`; the backend remains directly available on `http://localhost:8081`. Compose binds both ports to `127.0.0.1`. The backend's in-memory employee data resets after a restart.

## Repository layout

```text
backend/    Existing Java API, tests, pom.xml, Dockerfile, .dockerignore
frontend/   React + TypeScript + Vite, Vitest tests, Nginx config and Dockerfile
deployment/ docker-compose.yml
Jenkinsfile Unified Declarative pipeline
Jenkinsfile.backend-backup  Previous backend-only pipeline
```

## Local development and validation

Requirements: Java 17, Maven, Node.js 22.12+, npm, Git, Docker Desktop, and Compose v2. Node 22.23 meets [Vite's current Node requirement](https://vite.dev/guide/).

Backend:

```bash
cd backend
mvn clean verify
java -jar target/jenkins-demo-api.jar
```

The API endpoints are `GET/POST /api/employees`, `GET/PUT/DELETE /api/employees/{id}`, and `GET /api/health`. Maven generates `target/jenkins-demo-api.jar`, JUnit XML under `target/surefire-reports/`, and JaCoCo HTML at `target/site/jacoco/index.html`.

Frontend checks:

```bash
cd frontend
npm ci
npm run lint
npm run test
npm run build
```

Vitest tests cover dashboard and list rendering, loading/error states, search, native form validation, and create API interaction. `npm ci` installs from the committed lockfile. [Vitest guide](https://vitest.dev/guide/)

For local React development, run the backend on 8081 and start Vite with `npm run dev`. `vite.config.ts` proxies `/api` to the backend for development; production API routing is provided by Nginx in Compose.

## Docker and safe first deployment

Build and validate both images **before** stopping any existing backend:

```bash
(cd backend && mvn -B clean verify)
(cd frontend && npm ci && npm run lint && npm run test && npm run build)
docker build -f backend/Dockerfile -t jenkins-demo-api-backend:local backend
docker build -f frontend/Dockerfile -t jenkins-demo-api-frontend:local frontend
```

The existing standalone container may be named `jenkins-demo-api` and hold port 8081. Inspect its image, running state, published ports, and startup settings first:

```bash
docker inspect --format 'image={{.Config.Image}} id={{.Image}} running={{.State.Running}} ports={{json .NetworkSettings.Ports}} entrypoint={{json .Config.Entrypoint}} cmd={{json .Config.Cmd}} restart={{json .HostConfig.RestartPolicy}}' jenkins-demo-api
```

The Jenkins deployment stage inspects the old container and image, logging startup/port/image details and environment variable names without printing values. It verifies the old image exists, then stops (never removes) the old container only after backend tests, frontend checks/build, and both image builds pass. Compose uses a separate backend container name and reclaims host port 8081, so expect a short backend interruption during cutover. The legacy container and image remain for rollback.

**Port allocation:** Jenkins 2.580.3 now listens on `127.0.0.1:8090`, and its saved Jenkins URL is `http://localhost:8090/`. This frees the requested frontend port 8080. The Jenkinsfile still checks for a non-Compose listener on 8080 and aborts before stopping the old backend if another process claims it.

Manual Compose launch, after checks and image builds:

```bash
docker stop jenkins-demo-api  # only when the legacy container is running
IMAGE_TAG=local docker compose -f deployment/docker-compose.yml up --no-build -d --remove-orphans
docker compose -f deployment/docker-compose.yml ps
```

Or let Compose build images with `IMAGE_TAG=local docker compose -f deployment/docker-compose.yml up --build -d --remove-orphans`, after resolving any existing listener on 8081.

Smoke checks:

```bash
curl --fail http://localhost:8081/api/health
curl --fail http://localhost:8081/api/employees
curl --fail http://localhost:8080/
curl --fail http://localhost:8080/api/employees
```

CRUD examples:

```bash
curl -i http://localhost:8081/api/employees/1
curl -i -X POST http://localhost:8080/api/employees \
  -H 'Content-Type: application/json' \
  -d '{"name":"Taylor Kim","email":"taylor@example.com","department":"Platform","salary":88000.00}'
curl -i -X PUT http://localhost:8080/api/employees/1 \
  -H 'Content-Type: application/json' \
  -d '{"name":"Alex Morgan","email":"alex@example.com","department":"Platform","salary":99000.00}'
curl -i -X DELETE http://localhost:8080/api/employees/2
```

Inspect image/container state with `docker image ls jenkins-demo-api-backend`, `docker image ls jenkins-demo-api-frontend`, `docker ps --filter name=jenkins-demo-api`, and `docker compose -f deployment/docker-compose.yml logs --tail=100`.

### Rollback to the original backend

The pipeline retains the original container and does not retag or prune its image. If deployment or smoke checks fail, Jenkins brings down the new Compose services and restarts the legacy container if it was running before cutover. Manual rollback:

```bash
docker compose -f deployment/docker-compose.yml down --remove-orphans
docker start jenkins-demo-api
docker inspect --format 'running={{.State.Running}} image={{.Config.Image}} image_id={{.Image}} ports={{json .NetworkSettings.Ports}}' jenkins-demo-api
curl --fail http://localhost:8081/api/health
```

The old image ID and launch configuration remain attached to the stopped container. Once the fullstack deployment is validated, the retained container can be removed manually if you choose.

## Jenkins on macOS Apple Silicon

The Jenkinsfile reuses existing tools `JDK17` and `Maven3`; it does not reinstall or reconfigure Jenkins. The Jenkins service port was moved from 8080 to 8090 to free the frontend port; open Jenkins at `http://localhost:8090/`. The executing agent also needs Node 22.12+, npm, Git, Docker CLI, Docker Compose v2, Python 3, and curl. It adds `/opt/homebrew/bin` for Homebrew and preserves `/Users/lennx/.docker/bin`, already used by the working backend pipeline. It checks tool versions and `docker info` before building. Confirm that the **Jenkins service** environment, not only Terminal, can access these paths and Docker Desktop. Do not loosen socket permissions to hide an account/context mismatch.

Keep the existing Pipeline job, GitHub repository URL, credentials, and `main` branch. Keep Script Path `Jenkinsfile`; leave tool names unchanged. The file polls SCM every five minutes (`H/5 * * * *`). Remove a duplicate job-level poll trigger if present. Optional URL/branch/credential parameters support manual runs; never put secrets in URLs or source.

## Jenkins stages

| Stage | Command/action | Expected outcome and failure behavior |
| --- | --- | --- |
| Checkout | SCM checkout or configured URL/branch; prints branch and commit | Correct revision is identified; SCM or credential errors stop the build |
| Environment Verification | Java, Maven, Node, npm, Git, Docker/Compose versions; `docker info` | All tools and daemon are reachable; failure stops before builds or deployment |
| Backend Clean | `cd backend && mvn -B clean` | Stale output removed; Maven failure stops pipeline |
| Backend Compile | `mvn -B compile` in backend | Java sources compile; compiler error stops pipeline |
| Backend Unit Test | `mvn -B test` in backend | JUnit passes; failures stop pipeline; JaCoCo records coverage |
| Backend Package | `mvn -B package -DskipTests` | Executable JAR archived at `backend/target/jenkins-demo-api.jar` |
| Frontend Install & Test | `npm ci`, `npm run lint`, `npm run test`, `npm run build` in frontend | Lockfile install, lint, Vitest, and production build pass; any failure prevents Docker work |
| Docker Build | Build backend and frontend images tagged with Jenkins build number; tag `latest` | Both ARM64-native Desktop images are listed; either build failure prevents deploy |
| Docker Deploy | Inspect and retain legacy container/image, stop it if running, Compose up with shared image tag | Services run on 8081/8080; failure invokes rollback |
| Smoke Test | Retry backend health, employee API, frontend, and Nginx-proxied API | All four URLs return success; a failure invokes rollback |
| Post actions | Publish backend Surefire XML, archive JaCoCo, report outcome, clean workspace | Jenkins holds reports/artifacts; successful containers stay running |

## GitHub automation and repository safety

Keep the existing repository and `main` branch. The moved files retain their Git history; once you are ready, stage and commit the monorepo normally, then push with the existing HTTPS credential helper or SSH key:

```bash
git status --short
git add -A
git commit -m "Extend demo with React employee dashboard"
git push origin main
```

No force push or history rewrite is needed. This work has not committed, pushed, or changed Jenkins job configuration.

The Jenkinsfile uses polling because GitHub cannot normally call a localhost Jenkins instance. A future webhook needs a secured, reachable endpoint and the GitHub plugin; configure `https://YOUR_JENKINS_HOST/github-webhook/` for push events. Do not expose the Jenkins dashboard publicly just to receive webhooks.

## Troubleshooting

- **Maven cache lock:** configure the Jenkins Maven user to write its local repository. This execution session could only verify the backend using a writable temporary copy of the existing cache.
- **Mockito cannot attach:** tests use Mockito's subclass mock maker because the existing tests need standard class mocks, not inline/final-class mocking.
- **Node/npm missing in Jenkins:** check service PATH and `/opt/homebrew/bin`, then restart the agent if its launch environment changes.
- **Docker daemon unavailable:** start Docker Desktop and check the active context/socket as the Jenkins user. Environment Verification fails before any container is stopped.
- **Port 8081 occupied:** inspect `docker ps` and `lsof -nP -iTCP:8081 -sTCP:LISTEN`. Only the legacy named backend is stopped, and only after all checks and both image builds pass.
- **Frontend works but API does not:** inspect Compose logs and ensure Nginx `proxy_pass` preserves `/api/...` on the shared network.
- **Smoke-test failure:** inspect Compose logs; use the rollback commands above to restore the legacy backend.
- **Wrong image architecture:** official Temurin, Node, and Nginx images support Apple Silicon; the pipeline uses Docker Desktop's native architecture unless a platform override is explicitly added.
