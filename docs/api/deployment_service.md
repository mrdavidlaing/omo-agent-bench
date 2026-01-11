# DeploymentService API Documentation

The `DeploymentService` provides a robust interface for managing application lifecycles within a distributed infrastructure. It handles the orchestration of deployments, real-time monitoring of deployment states, and automated rollback procedures.

## Table of Contents
- [Service Overview](#service-overview)
- [Methods](#methods)
  - [Deploy](#deploy)
  - [GetStatus](#getstatus)
  - [Rollback](#rollback)
- [Message Definitions](#message-definitions)
  - [DeployRequest](#deployrequest)
- [Usage Examples](#usage-examples)
- [Error Handling](#error-handling)

---

## Service Overview

The `DeploymentService` is designed to be the central point of control for application rollouts. It abstracts the underlying complexity of container orchestration or server provisioning, providing a consistent API for developers and automation tools.

### Key Features:
- **Environment Targeting**: Deploy to specific environments (e.g., Development, Staging, Production).
- **Configuration Management**: Override application configuration at deployment time.
- **Real-time Monitoring**: Stream deployment logs and status updates.
- **Reliable Rollbacks**: Quickly revert to stable states in case of failure.

---

## Methods

### `Deploy`
`rpc Deploy(DeployRequest) returns (DeployResponse);`

Initiates the deployment process for a specified application version.

- **Input**: `DeployRequest` containing application metadata and configuration.
- **Output**: `DeployResponse` indicating whether the deployment was successfully queued.
- **Operation Mode**: **Asynchronous**. This method returns as soon as the deployment is validated and scheduled. Clients should use `GetStatus` to track the actual progress.

### `GetStatus`
`rpc GetStatus(StatusRequest) returns (stream StatusUpdate);`

Subscribes to a stream of status updates for a given deployment or application.

- **Input**: `StatusRequest` identifying the deployment to monitor.
- **Output**: A **server-side stream** of `StatusUpdate` messages.
- **Operation Mode**: **Streaming**. The server will push updates as they occur (e.g., `PULLING_IMAGE`, `STARTING_CONTAINERS`, `HEALTH_CHECK_PASSED`). The stream closes once a terminal state (`SUCCESS` or `FAILED`) is reached or if the client disconnects.

### `Rollback`
`rpc Rollback(RollbackRequest) returns (RollbackResponse);`

Triggers an immediate rollback of an application to its last known stable version.

- **Input**: `RollbackRequest`.
- **Output**: `RollbackResponse` confirming the initiation of the rollback.
- **Operation Mode**: **Atomic**. Reverts the application state and configuration to the previous successful deployment.

---

## Message Definitions

### `DeployRequest`
Defines the parameters for a new deployment.

| Field | Type | Label | Description |
|:---|:---|:---|:---|
| `app_name` | `string` | | The unique identifier of the application. |
| `version` | `string` | | The version tag or commit hash to deploy (e.g., `v1.2.3`). |
| `environment` | `string` | | Target environment (e.g., `prod`, `staging`). |
| `config_overrides` | `map<string, string>` | | Key-value pairs of configuration settings that override defaults for this deployment. |

---

## Usage Examples

### Initiating a Deployment
```protobuf
// Example Request
{
  "app_name": "payment-gateway",
  "version": "v2.4.0-release",
  "environment": "production",
  "config_overrides": {
    "LOG_LEVEL": "INFO",
    "MAX_RETRIES": "5"
  }
}
```

### Monitoring Progress (Streaming)
The client receives a sequence of updates:
1. `{ "status": "QUEUED", "message": "Deployment scheduled" }`
2. `{ "status": "IN_PROGRESS", "message": "Downloading artifacts" }`
3. `{ "status": "IN_PROGRESS", "message": "Starting 3/3 pods" }`
4. `{ "status": "SUCCESS", "message": "All health checks passed" }`

---

## Error Handling

The service uses standard gRPC status codes to communicate errors:

| Code | Scenario | Recommended Action |
|:---|:---|:---|
| `INVALID_ARGUMENT` | Missing `app_name` or malformed `config_overrides`. | Validate request payload and retry. |
| `NOT_FOUND` | Specified `version` or `environment` does not exist. | Check registry for available versions. |
| `ALREADY_EXISTS` | A deployment is already in progress for this application. | Wait for the current deployment to finish or cancel it. |
| `PERMISSION_DENIED` | User lacks authority to deploy to the target environment. | Verify IAM roles and environment permissions. |
| `UNAVAILABLE` | Deployment orchestrator is temporarily unreachable. | Implement exponential backoff. |
