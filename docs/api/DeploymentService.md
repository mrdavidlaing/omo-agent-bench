# DeploymentService API Documentation

## Overview

The `DeploymentService` is a gRPC service for managing application deployments across various environments. It provides methods to initiate deployments, monitor deployment progress in real-time, and roll back to previous stable versions.

**Package:** `deployment.v1`<br/>
**Protocol:** gRPC (Protocol Buffers v3)

---

## Service Methods

### Deploy

Initiates a new deployment for an application and returns immediately after the deployment is successfully queued.

**RPC Type:** Unary

**Request:** `DeployRequest`<br/>
**Response:** `DeployResponse`

**Method Signature:**
```protobuf
rpc Deploy(DeployRequest) returns (DeployResponse);
```

**Behavior:**
- Accepts deployment parameters including application name, version, environment, and configuration overrides
- Queues the deployment for processing
- Returns a response immediately after successful queueing
- Does not wait for deployment completion

---

### GetStatus

Retrieves real-time status updates for a deployment. This is a server-streaming RPC that remains open until the deployment reaches a terminal state or the client disconnects.

**RPC Type:** Server Streaming

**Request:** `StatusRequest`<br/>
**Response:** `stream StatusUpdate`

**Method Signature:**
```protobuf
rpc GetStatus(StatusRequest) returns (stream StatusUpdate);
```

**Behavior:**
- Opens a persistent connection to receive status updates
- Streams status messages as deployment progresses
- Continues until deployment reaches terminal state (SUCCESS/FAILED)
- Stream can be closed by the client disconnecting

**Terminal States:**
- `SUCCESS` - Deployment completed successfully
- `FAILED` - Deployment encountered an error and could not complete

---

### Rollback

Rolls back an application to a previously stable version. Reverts both the code version and its associated configuration.

**RPC Type:** Unary

**Request:** `RollbackRequest`<br/>
**Response:** `RollbackResponse`

**Method Signature:**
```protobuf
rpc Rollback(RollbackRequest) returns (RollbackResponse);
```

**Behavior:**
- Identifies a previously deployed stable version of the application
- Reverts both application code and configuration to that version
- Returns confirmation upon successful rollback

---

## Message Types

### DeployRequest

Request parameters for initiating a deployment.

**Fields:**

| Field | Type | Description |
|-------|------|-------------|
| `app_name` | `string` | The unique name of the application to be deployed |
| `version` | `string` | The specific version tag, commit hash, or build ID to deploy |
| `environment` | `string` | The target environment for the deployment (e.g., "production", "staging") |
| `config_overrides` | `map<string, string>` | Configuration key-value pairs that override the default settings for this deployment |

**Example:**
```json
{
  "app_name": "my-app",
  "version": "v1.2.3",
  "environment": "production",
  "config_overrides": {
    "MAX_CONNECTIONS": "100",
    "LOG_LEVEL": "info"
  }
}
```

---

### DeployResponse

Response message returned after successfully queuing a deployment.

**Note:** This message is currently defined as a placeholder with no fields.

---

### StatusRequest

Request parameters for retrieving deployment status updates.

**Note:** This message is currently defined as a placeholder with no fields.

---

### StatusUpdate

Streaming message containing real-time deployment status information.

**Note:** This message is currently defined as a placeholder with no fields.

---

### RollbackRequest

Request parameters for initiating a rollback operation.

**Note:** This message is currently defined as a placeholder with no fields.

---

### RollbackResponse

Response message returned after successfully completing a rollback operation.

**Note:** This message is currently defined as a placeholder with no fields.

---

## Implementation Notes

### Placeholder Messages

The following messages are currently defined as empty placeholders and require implementation:

- `DeployResponse` - Should contain deployment confirmation details (e.g., deployment ID, queue timestamp)
- `StatusRequest` - Should identify the deployment to query (e.g., deployment ID)
- `StatusUpdate` - Should contain status information (e.g., progress percentage, current stage, error messages)
- `RollbackRequest` - Should identify the deployment to roll back (e.g., app name, current version, target version)
- `RollbackResponse` - Should contain rollback confirmation details

### Streaming Behavior

The `GetStatus` method uses server streaming:
- Client sends a single `StatusRequest`
- Server responds with a stream of `StatusUpdate` messages
- Connection remains open until deployment completes or client disconnects
- Each message represents an incremental update on deployment progress

---

## Version Information

- **Protocol Buffers:** v3
- **Package:** `deployment.v1`
- **Proto File:** `deployment_service.proto`
