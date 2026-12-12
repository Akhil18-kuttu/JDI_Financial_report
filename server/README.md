# JDI Financial Manager - Server API

Backend service built with **NestJS**, **TypeScript**, **Mongoose**, and **MongoDB Atlas**.

## Tech Stack
- **Runtime:** Node.js (v18+)
- **Language:** TypeScript
- **Framework:** NestJS (v10)
- **Database ODM:** Mongoose
- **Database:** MongoDB Atlas (or local MongoDB)

---

## Getting Started

### 1. Install Dependencies
```bash
cd server
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (already created) and configure your MongoDB Atlas connection string:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/jdi_finance?retryWrites=true&w=majority
CORS_ORIGIN=http://localhost:3000
```

> **Note on MongoDB Atlas:**
> 1. In your MongoDB Atlas Dashboard, create a cluster or use an existing one.
> 2. Under **Network Access**, ensure your IP address (or `0.0.0.0/0` for development) is whitelisted.
> 3. Under **Database Access**, create a database user with Read and Write permissions.
> 4. Copy the connection string under **Connect -> Drivers -> Node.js** and paste into `MONGODB_URI`.

---

## Running the Application

```bash
# Development mode with hot-reload
npm run start:dev

# Production build
npm run build

# Run production build
npm run start:prod
```

The API will be available at: `http://localhost:5000/api`

---

## API Endpoints

### Health Check
- `GET /api` - Returns service status and uptime

### Submissions API
- `POST /api/submissions` - Create a new financial submission
- `GET /api/submissions` - List all submissions (`?includeArchived=true` to include archived)
- `GET /api/submissions/:id` - Retrieve a specific submission
- `PATCH /api/submissions/:id` - Update status or data of a submission
- `DELETE /api/submissions/:id` - Remove a submission
