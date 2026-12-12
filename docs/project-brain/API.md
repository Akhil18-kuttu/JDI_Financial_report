# API Specification: NestJS REST Endpoints

## Base URL
`http://localhost:5000/api`

---

## Authentication Endpoints (`/api/auth`)

### 1. `POST /api/auth/login`
Authenticates a user and issues a JWT token.
- **Access**: Public
- **Request Body**:
  ```json
  {
    "usernameOrEmail": "admin@123",
    "password": "your-password"
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "message": "Login successful",
    "accessToken": "eyJhbGciOi...",
    "user": {
      "id": "6735c0...",
      "username": "admin@123",
      "email": "admin@123@gmail.com",
      "role": "ADMIN",
      "lastLoginAt": "2026-11-14T10:00:00.000Z"
    }
  }
  ```
- **Error Responses**: 400 Bad Request, 401 Unauthorized (Invalid credentials / Disabled account).

### 2. `GET /api/auth/me`
Retrieves currently authenticated user details.
- **Access**: Bearer Token
- **Response 200 OK**:
  ```json
  {
    "authenticated": true,
    "user": {
      "id": "6735c0...",
      "username": "admin@123",
      "email": "admin@123@gmail.com",
      "role": "ADMIN"
    }
  }
  ```

### 3. `POST /api/auth/logout`
Records logout event in audit logs.
- **Access**: Bearer Token
- **Response 200 OK**: `{ "message": "Logged out successfully" }`

### 4. `POST /api/auth/create-user`
Creates a new administrative or staff user.
- **Access**: `SUPER_ADMIN`, `ADMIN` (Admins cannot create Super Admins)
- **Request Body**:
  ```json
  {
    "username": "planner1",
    "email": "planner1@jdiwealth.com",
    "password": "SecurePassword123!",
    "role": "PLANNER"
  }
  ```
- **Response 201 Created**:
  ```json
  {
    "message": "User planner1 created successfully",
    "user": {
      "id": "6735...",
      "username": "planner1",
      "email": "planner1@jdiwealth.com",
      "role": "PLANNER",
      "isActive": true,
      "createdBy": "admin@123"
    }
  }
  ```

### 5. `GET /api/auth/users`
Lists all registered users.
- **Access**: `SUPER_ADMIN`, `ADMIN`
- **Response 200 OK**: Array of user summary objects.

### 6. `DELETE /api/auth/users/:id`
Deletes a user account.
- **Access**: `SUPER_ADMIN` only.
- **Response 200 OK**: `{ "message": "User deleted successfully" }`

### 7. `GET /api/auth/logs`
Fetches security audit logs.
- **Access**: `SUPER_ADMIN` only.
- **Query Params**: `limit` (optional, default 50).
- **Response 200 OK**: Array of `UserLog` documents.

---

## Submissions Endpoints (`/api/submissions`)

### 1. `POST /api/submissions`
Creates a new client submission from intake wizard.
- **Access**: Public / Client Intake
- **Request Body**: `CreateSubmissionDto` containing `fullName`, `email`, `mobile`, `formData`, etc.
- **Response 201 Created**: Newly created `Submission` document.

### 2. `GET /api/submissions`
Lists all client submissions.
- **Access**: Authenticated Staff / Planner / Admin *(Security Gap: Needs Guards!)*
- **Query Params**: `includeArchived` (boolean)
- **Response 200 OK**: Array of submissions sorted chronologically descending.

### 3. `GET /api/submissions/:id`
Retrieves a specific submission by MongoDB ID.
- **Access**: Authenticated Staff / Planner / Admin *(Security Gap: Needs Guards!)*
- **Response 200 OK**: Single `Submission` document.
- **Error Responses**: 404 Not Found, 400 Bad Request (Invalid ObjectId).

### 4. `PATCH /api/submissions/:id`
Updates client submission data, status, or report payload.
- **Access**: Authenticated Planner / Admin *(Security Gap: Needs Guards!)*
- **Request Body**: `UpdateSubmissionDto`

### 5. `DELETE /api/submissions/:id`
Deletes a submission record.
- **Access**: `SUPER_ADMIN`, `ADMIN` *(Security Gap: Needs Guards!)*
- **Response 200 OK**: `{ "message": "Submission with ID ... successfully deleted" }`
