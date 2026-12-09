pipeline {
    agent any

    tools {
        jdk 'JDK17'
        maven 'Maven3'
    }

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        timestamps()
        timeout(time: 30, unit: 'MINUTES')
    }

    triggers {
        pollSCM('H/5 * * * *')
    }

    parameters {
        string(name: 'GITHUB_REPO_URL', defaultValue: '', description: 'Optional HTTPS/SSH repository URL; blank uses Pipeline job SCM checkout')
        string(name: 'GIT_BRANCH', defaultValue: 'main', description: 'Branch to build when GITHUB_REPO_URL is set')
        string(name: 'GIT_CREDENTIALS_ID', defaultValue: '', description: 'Optional Jenkins credential ID for a private repository')
    }

    environment {
        BACKEND_IMAGE = 'jenkins-demo-api-backend'
        FRONTEND_IMAGE = 'jenkins-demo-api-frontend'
        DEPLOYMENT_STARTED = 'false'
        LEGACY_CONTAINER_PRESENT = 'false'
        LEGACY_CONTAINER_WAS_RUNNING = 'false'
    }

    stages {
        stage('Checkout') {
            steps {
                script {
                    if (params.GITHUB_REPO_URL?.trim()) {
                        def remote = [url: params.GITHUB_REPO_URL.trim()]
                        if (params.GIT_CREDENTIALS_ID?.trim()) {
                            remote.credentialsId = params.GIT_CREDENTIALS_ID.trim()
                        }
                        checkout([
                            $class: 'GitSCM',
                            branches: [[name: "*/${params.GIT_BRANCH}"]],
                            userRemoteConfigs: [remote]
                        ])
                    } else {
                        checkout scm
                    }
                    sh '''
                        current_branch=$(git branch --show-current)
                        if [ -z "$current_branch" ]; then
                          current_branch="${BRANCH_NAME:-${GIT_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}}"
                        fi
                        echo "Git branch: $current_branch"
                    '''
                    sh 'git rev-parse HEAD'
                }
            }
        }

        stage('Environment Verification') {
            steps {
                withEnv(["PATH+HOMEBREW=/opt/homebrew/bin", "PATH+DOCKER=/Users/lennx/.docker/bin"]) {
                    sh '''
                        set -eu
                        echo "JAVA_HOME=${JAVA_HOME:-not-set}"
                        java -version 2>&1 | tee .java-version
                        grep -Eq '"17([.]|"|$)' .java-version
                        mvn -version
                        node --version
                        node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major < 22 || (major === 22 && minor < 12)) process.exit(1)'
                        npm --version
                        git --version
                        python3 --version
                        curl --version | head -1
                        docker --version
                        docker compose version
                        docker context show
                        docker info
                    '''
                }
            }
        }

        stage('Backend Clean') {
            steps { dir('backend') { sh 'mvn -B clean' } }
        }

        stage('Backend Compile') {
            steps { dir('backend') { sh 'mvn -B compile' } }
        }

        stage('Backend Unit Test') {
            steps { dir('backend') { sh 'mvn -B test' } }
        }

        stage('Backend Package') {
            steps {
                dir('backend') { sh 'mvn -B package -DskipTests' }
                archiveArtifacts artifacts: 'backend/target/jenkins-demo-api.jar', fingerprint: true
            }
        }

        stage('Frontend Install & Test') {
            steps {
                withEnv(["PATH+HOMEBREW=/opt/homebrew/bin"]) {
                    dir('frontend') {
                        sh 'npm ci'
                        sh 'npm run lint'
                        sh 'npm run test'
                        sh 'npm run build'
                    }
                }
            }
        }

        stage('Docker Build') {
            steps {
                withEnv(["PATH+HOMEBREW=/opt/homebrew/bin", "PATH+DOCKER=/Users/lennx/.docker/bin"]) {
                    sh '''
                        set -eu
                        docker build -f backend/Dockerfile \\
                          -t "$BACKEND_IMAGE:$BUILD_NUMBER" backend
                        docker build -f frontend/Dockerfile \\
                          -t "$FRONTEND_IMAGE:$BUILD_NUMBER" frontend
                        docker tag "$BACKEND_IMAGE:$BUILD_NUMBER" "$BACKEND_IMAGE:latest"
                        docker tag "$FRONTEND_IMAGE:$BUILD_NUMBER" "$FRONTEND_IMAGE:latest"
                        docker image ls "$BACKEND_IMAGE"
                        docker image ls "$FRONTEND_IMAGE"
                    '''
                }
            }
        }

        stage('Docker Deploy') {
            steps {
                withEnv(["PATH+HOMEBREW=/opt/homebrew/bin", "PATH+DOCKER=/Users/lennx/.docker/bin"]) {
                    script {
                        sh '''
                            set -eu
                            mkdir -p .ci
                            if docker container inspect jenkins-demo-api >/dev/null 2>&1; then
                              docker inspect --format '{{.Image}}' jenkins-demo-api > .ci/legacy-image-id
                              docker inspect --format '{{.Config.Image}}' jenkins-demo-api > .ci/legacy-image-name
                              docker inspect --format '{{.State.Running}}' jenkins-demo-api > .ci/legacy-was-running
                              docker image inspect "$(cat .ci/legacy-image-id)" >/dev/null
                              docker inspect jenkins-demo-api | python3 -c 'import json,sys; c=json.load(sys.stdin)[0]; print("Existing standalone backend:"); print("  name:", c["Name"]); print("  state:", c["State"]["Status"]); print("  image reference:", c["Config"]["Image"]); print("  image ID:", c["Image"]); print("  ports:", c["NetworkSettings"]["Ports"]); print("  entrypoint:", c["Config"]["Entrypoint"]); print("  command:", c["Config"]["Cmd"]); print("  restart policy:", c["HostConfig"]["RestartPolicy"]); print("  environment variable names:", sorted({item.split("=", 1)[0] for item in c["Config"]["Env"]}))'
                              echo true > .ci/legacy-present
                            else
                              echo 'No standalone jenkins-demo-api container exists; this is a first deployment.'
                              echo false > .ci/legacy-present
                              echo false > .ci/legacy-was-running
                            fi
                        '''

                        env.LEGACY_CONTAINER_PRESENT = readFile('.ci/legacy-present').trim()
                        env.LEGACY_CONTAINER_WAS_RUNNING = readFile('.ci/legacy-was-running').trim()

                        def port8080Listener = sh(returnStdout: true, script: 'lsof -nP -iTCP:8080 -sTCP:LISTEN || true').trim()
                        def frontendContainerExists = sh(returnStatus: true, script: 'docker container inspect jenkins-demo-api-frontend >/dev/null 2>&1') == 0
                        if (port8080Listener && !frontendContainerExists) {
                            echo "Host port 8080 is already used outside this Compose frontend:\n${port8080Listener}"
                            error('Refusing deployment before stopping the legacy backend. Resolve the port 8080 conflict first.')
                        }

                        env.DEPLOYMENT_STARTED = 'true'

                        sh '''
                            set -eu
                            echo true > .ci/deployment-started
                            if [ "$LEGACY_CONTAINER_PRESENT" = true ] && [ "$LEGACY_CONTAINER_WAS_RUNNING" = true ]; then
                              echo 'Stopping the existing standalone backend; its container and image are retained for rollback.'
                              docker stop jenkins-demo-api
                            fi
                            export IMAGE_TAG="$BUILD_NUMBER"
                            export BACKEND_IMAGE
                            export FRONTEND_IMAGE
                            docker compose -f deployment/docker-compose.yml config --images
                            docker compose -f deployment/docker-compose.yml up --no-build -d --remove-orphans
                            docker compose -f deployment/docker-compose.yml ps
                        '''
                    }
                }
            }
        }

        stage('Smoke Test') {
            steps {
                sh '''
                    set -eu
                    check_url() {
                      url="$1"
                      label="$2"
                      ready=0
                      echo "Checking $label: $url"
                      for attempt in $(seq 1 40); do
                        if curl --fail --silent --show-error --max-time 8 "$url"; then
                          ready=1
                          break
                        fi
                        sleep 2
                      done
                      test "$ready" -eq 1
                      echo
                    }
                    check_url http://localhost:8081/api/health 'Backend health'
                    check_url http://localhost:8081/api/employees 'Employee API'
                    check_url http://localhost:8080/ 'Frontend'
                    check_url http://localhost:8080/api/employees 'Nginx API proxy'
                '''
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'backend/target/surefire-reports/*.xml'
            archiveArtifacts allowEmptyArchive: true, artifacts: 'backend/target/site/jacoco/**'
        }
        success {
            echo 'Backend and frontend checks passed; Docker Compose deployment and smoke tests succeeded.'
        }
        unsuccessful {
            script {
                if (env.DEPLOYMENT_STARTED == 'true') {
                    echo 'Deployment failed. Removing the new Compose containers and restoring the pre-deployment backend state.'
                    withEnv(["PATH+HOMEBREW=/opt/homebrew/bin", "PATH+DOCKER=/Users/lennx/.docker/bin"]) {
                        sh '''
                            set +e
                            docker compose -f deployment/docker-compose.yml down --remove-orphans
                            if [ "$LEGACY_CONTAINER_PRESENT" = true ] && [ "$LEGACY_CONTAINER_WAS_RUNNING" = true ]; then
                              docker start jenkins-demo-api
                            fi
                            if [ "$LEGACY_CONTAINER_PRESENT" = true ]; then
                              docker inspect --format 'Restored legacy container: {{.Name}} {{.State.Status}} image={{.Config.Image}}' jenkins-demo-api
                            fi
                            exit 0
                        '''
                    }
                }
            }
            echo 'Pipeline failed or was aborted. Check the failing stage and rollback log.'
        }
        cleanup { deleteDir() }
    }
}
