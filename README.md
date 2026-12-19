# TaskForge

### Distributed Job Scheduling and Fault-Tolerant Execution Platform

TaskForge is a full-stack platform for scheduling, executing,
and monitoring asynchronous background jobs in real time.

## Live Application

https://taskforge-gourav0801.indonesiacentral.cloudapp.azure.com

## Features

- Asynchronous background job processing
- Priority-based and delayed job scheduling
- Automatic and manual retries
- Stalled-job detection and recovery
- Idempotent result persistence
- Concurrent worker execution
- Real-time job progress monitoring
- Worker heartbeat monitoring
- JWT-based administrator authentication
- Persistent job history
- Docker containerization
- Automated CI/CD pipeline
- Cloud deployment with HTTPS

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express.js |
| Job Queue | BullMQ |
| Queue Storage | Redis |
| Database | MongoDB Atlas |
| Real-time Communication | Socket.IO |
| Authentication | JWT |
| Containerization | Docker, Docker Compose |
| Web Server | Nginx |
| Reverse Proxy | Caddy |
| CI/CD | GitHub Actions, GHCR, systemd |
| Cloud Infrastructure | Microsoft Azure |

## Architecture

```mermaid
flowchart TD
    A[User Browser] --> B[Caddy HTTPS]
    B --> C[Nginx and React]
    B --> D[Express Backend]
    D --> E[Redis and BullMQ]
    E --> F[Node.js Worker]
    D --> G[MongoDB Atlas]
    F --> G
    D -. Socket.IO .-> A
```

## Supported Jobs

- Simulation jobs
- Number report generation
- Text analysis

## Deployment

The production environment runs on an Azure Ubuntu VM.

GitHub Actions validates source code, executes automated tests,
and publishes commit-specific Docker images to GHCR.

A pull-based deployment service on Azure periodically checks
for successful GitHub workflows and deploys updated images,
with basic startup verification and rollback.

## Reliability and Scalability

TaskForge supports automatic job retries, worker failure
recovery, and horizontal worker scaling.

Idempotent result persistence prevents duplicate result
documents for the same retry identity.

The current cloud deployment is a single-host portfolio
environment, not a multi-region high-availability system.

## Author

Gourav Nayak