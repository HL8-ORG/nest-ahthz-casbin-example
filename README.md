# nest-authz-example

[![Commitizen friendly](https://img.shields.io/badge/commitizen-friendly-brightgreen.svg)](http://commitizen.github.io/cz-cli/)

## Description

A demo shows how to use nest-authz to implement role-based access control. This project has been optimized for production use with security enhancements, database persistence, and comprehensive error handling.

## Features

- ✅ JWT-based authentication with secure key management
- ✅ Password encryption using bcrypt
- ✅ Role-based access control (RBAC) with Casbin
- ✅ Database persistence with MikroORM (PostgreSQL)
- ✅ Environment-based configuration
- ✅ Unified error handling
- ✅ Input validation
- ✅ Security headers (Helmet)
- ✅ API documentation (Swagger)

## Prerequisites

- Node.js 18+
- PostgreSQL 12+ (or use Docker Compose)
- npm or pnpm

## Installation

```bash
# Install dependencies
$ npm install

# Copy environment file
$ cp .env.example .env

# Edit .env file with your configuration
# Make sure to set strong JWT secrets and database credentials
```

## Configuration

The application uses environment variables for configuration. See `.env.example` for all available options.

**Important**: 
- Change `JWT_SECRET` and `JWT_REFRESH_SECRET` in production
- Configure database connection in `.env`
- Use strong passwords (min 8 chars, uppercase, lowercase, number, special char)

## Database Setup

```bash
# Create database
$ createdb nest_authz

# Run migrations (after configuring database in .env)
$ npm run migration:up

# Seed initial data
$ npm run seed:run
```

## Running the app

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

Open [http://localhost:3000/api](http://localhost:3000/api) to see API documentation.
The API uses Bearer auth schema, so if you want to access protected API, you should click the `Authorize` button and set `Bearer yourjwttoken` after login.

## API Usage Examples

### 1. Login to get JWT token

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "root", "password": "password"}'
```

Response:
```json
{
  "userId": "c96da562-96f1-4250-aecb-bc552485733f",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### 2. Use token to access protected endpoints

```bash
# Get all users (requires authentication and permission)
curl -X GET http://localhost:3000/users \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE"
```

### 3. Get current user info

```bash
curl -X GET http://localhost:3000/users/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN_HERE"
```

**Note**: Replace `YOUR_ACCESS_TOKEN_HERE` with the actual token from the login response.

## Default Users

After seeding, you can login with:
- `alice` / `password` (superuser)
- `bob` / `password` (guest)
- `tom` / `password` (manager)
- `root` / `password` (superuser)

## Test

```bash
# unit tests
$ npm run test

# test coverage
$ npm run test:cov

# e2e tests
$ npm run test:e2e
```

## Database Migrations

```bash
# Create a new migration
$ npm run migration:create

# Run pending migrations
$ npm run migration:up

# Rollback last migration
$ npm run migration:down

# List all migrations
$ npm run migration:list
```

## Project Structure

```
src/
├── common/          # Common utilities (filters, interceptors, exceptions)
├── config/          # Configuration schemas and interfaces
├── controllers/    # API controllers
├── dto/            # Data transfer objects
├── entities/       # MikroORM entities
├── interfaces/     # TypeScript interfaces
├── migrations/     # Database migrations
├── seeders/        # Database seeders
└── services/       # Business logic services
```

## Security Notes

- All passwords are hashed using bcrypt
- JWT secrets are loaded from environment variables
- Security headers are enabled via Helmet
- Input validation is enforced on all DTOs
- CORS is configured based on environment

## License

[MIT licensed](LICENSE).
