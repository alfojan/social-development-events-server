# Social Development Events Platform — Backend

The backend API for the Social Development Events Platform. It provides event management, MongoDB database operations, and user authentication using Better Auth.

## Live Demo

- **Frontend:** https://social-development-events-client-orpin.vercel.app
- **Backend:** https://social-development-events-server.onrender.com

## Features

- REST API using Express.js
- MongoDB database integration
- Better Auth authentication
- User session verification
- Protected API routes
- Create, read, update, and delete events
- Join events
- Retrieve upcoming events
- Retrieve joined events
- Event ownership verification
- Duplicate event-join prevention
- Input validation and error handling
- CORS configuration

## Technologies Used

- Node.js
- Express.js 5
- MongoDB
- Better Auth
- dotenv
- CORS

## Getting Started

### 1. Navigate to the Server Directory

```bash
cd Server
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Variables

Create a `.env` file in the Server root directory:

```env
PORT=8000

MONGODB_URI=your_mongodb_connection_string

BETTER_AUTH_SECRET=your_secure_secret

BETTER_AUTH_URL=http://localhost:8000

CLIENT_URL=http://localhost:3000
```

For production deployment, configure:

- `BETTER_AUTH_URL` with the deployed backend URL.
- `CLIENT_URL` with the deployed frontend URL.
- `MONGODB_URI` with your MongoDB connection string.
- `BETTER_AUTH_SECRET` with a secure secret.

**Important:** Never expose or commit your actual environment variables or secrets.

The application uses the MongoDB database named `assignment8`.

### 4. Run the Development Server

```bash
npm run dev
```

The backend runs at:

http://localhost:8000

### 5. Run in Production Mode

```bash
npm start
```

## Available Scripts

| Command       | Description               |
| ------------- | ------------------------- |
| `npm run dev` | Start server with Nodemon |
| `npm start`   | Start server with Node.js |

## API Endpoints

| Method | Endpoint                | Description                      |
| ------ | ----------------------- | -------------------------------- |
| GET    | `/`                     | Check server availability        |
| GET    | `/api/me`               | Get authenticated user           |
| GET    | `/events`               | Retrieve all events              |
| GET    | `/events/:id`           | Retrieve event details           |
| POST   | `/events`               | Create an event                  |
| PATCH  | `/events/:id`           | Update an event                  |
| DELETE | `/events/:id`           | Delete an event                  |
| GET    | `/home-upcoming-events` | Retrieve up to 6 upcoming events |
| GET    | `/upcoming-events`      | Retrieve all upcoming events     |
| GET    | `/my-events/:email`     | Retrieve user's events           |
| POST   | `/join-event/:id`       | Join an event                    |
| GET    | `/joined-events/:email` | Retrieve joined events           |

Authentication endpoints are handled by Better Auth under `/api/auth/*`.

Protected endpoints require a valid authenticated session.

## Project Structure

```text
Server/
├── auth.js
├── index.js
├── package.json
├── package-lock.json
└── .env
```

## Author

Social Development Events Platform — Assignment 8
