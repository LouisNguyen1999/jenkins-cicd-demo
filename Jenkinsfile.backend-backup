pipeline {
    agent any

    tools {
        jdk 'JDK17'
        maven 'Maven3'
    }

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
    }

    parameters {
        string(name: 'GITHUB_REPO_URL', defaultValue: '', description: 'Optional HTTPS/SSH repository URL; blank uses the Pipeline job SCM checkout')
        string(name: 'GIT_BRANCH', defaultValue: 'main', description: 'Branch to build when GITHUB_REPO_URL is set')
        string(name: 'GIT_CREDENTIALS_ID', defaultValue: '', description: 'Optional Jenkins credential ID for a private repository')
    }

    environment {
        IMAGE_NAME = 'jenkins-demo-api'
        CONTAINER_NAME = 'jenkins-demo-api'
        APP_PORT = '8081'
    }

    stages {
        stage('Checkout') {
            steps {
                script {
                    if (params.GITHUB_REPO_URL?.trim()) {
                        def checkoutConfig = [
                            $class: 'GitSCM',
                            branches: [[name: "*/${params.GIT_BRANCH}"]],
                            userRemoteConfigs: [[url: params.GITHUB_REPO_URL.trim()]]
                        ]
                        if (params.GIT_CREDENTIALS_ID?.trim()) {
                            checkoutConfig.userRemoteConfigs[0].credentialsId = params.GIT_CREDENTIALS_ID.trim()
                        }
                        checkout(checkoutConfig)
                    } else {
                        checkout scm
                    }
                    sh 'git branch --show-current || git rev-parse --abbrev-ref HEAD'
                    sh 'git rev-parse HEAD'
                }
            }
        }

        stage('Environment Verification') {
            steps {
                withEnv(["PATH+DOCKER=/Users/lennx/.docker/bin"]) {
                    sh '''
                        set -eu

                        echo "===== JAVA ====="
                        echo "JAVA_HOME=$JAVA_HOME"
                        java -version

                        echo "===== MAVEN ====="
                        mvn -version

                        echo "===== GIT ====="
                        git --version

                        echo "===== DOCKER ====="
                        echo "DOCKER PATH=$(command -v docker)"
                        docker --version

                        echo "===== DOCKER CONTEXT ====="
                        docker context show

                        echo "===== DOCKER DAEMON ====="
                        docker info
                    '''
                }
            }
        }

        stage('Maven Clean') { steps { sh 'mvn clean' } }
        stage('Maven Compile') { steps { sh 'mvn compile' } }
        stage('Unit Test') { steps { sh 'mvn test' } }

        stage('Maven Package') {
            steps {
                sh 'mvn package -DskipTests'
                archiveArtifacts artifacts: 'target/jenkins-demo-api.jar', fingerprint: true
            }
        }

        stage('Docker Build') {
            steps {
                withEnv(["PATH+DOCKER=/Users/lennx/.docker/bin"]) {
                    sh '''
                        set -eu
                        docker build -t "$IMAGE_NAME:$BUILD_NUMBER" -t "$IMAGE_NAME:latest" .
                        docker image ls "$IMAGE_NAME"
                    '''
                }
            }
        }

        stage('Docker Deploy') {
            steps {
                withEnv(["PATH+DOCKER=/Users/lennx/.docker/bin"]) {
                    sh '''
                        set -eu

                        echo "===== STOP OLD CONTAINER ====="

                        if docker container inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
                            docker rm -f "$CONTAINER_NAME"
                        fi

                        echo "===== DEPLOY NEW CONTAINER ====="

                        docker run -d \
                        --name "$CONTAINER_NAME" \
                        --restart unless-stopped \
                        -p "$APP_PORT:8081" \
                        "$IMAGE_NAME:$BUILD_NUMBER"

                        echo "===== CONTAINER STATUS ====="

                        docker ps --filter "name=^/${CONTAINER_NAME}$"
                    '''
                }
            }
        }

        stage('Verify Application') {
            steps {
                sh '''
                    set -eu
                    ready=0
                    for attempt in $(seq 1 30); do
                      if curl --fail --silent http://localhost:8081/api/health; then
                        ready=1
                        break
                      fi
                      sleep 2
                    done
                    test "$ready" -eq 1
                    echo
                    curl --fail --show-error http://localhost:8081/api/employees
                    echo
                '''
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'target/surefire-reports/*.xml'
            archiveArtifacts allowEmptyArchive: true, artifacts: 'target/site/jacoco/**'
        }
        success { echo 'Build, tests, Docker deployment, and API checks completed successfully.' }
        failure { echo 'Pipeline failed. Review the stage output and Jenkins agent environment.' }
        cleanup { deleteDir() }
    }
}
