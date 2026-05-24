# MployChek

MployChek is a small role-aware web app built with Angular and Node.js. It gives you a login flow, a dashboard, and an admin console, all backed by MongoDB.

## What you can do

- Sign in with a user ID, password, role, and configurable API delay.
- Open a dashboard that loads the user profile and records with a visible delay.
- See record access change based on the selected role.
- Use the Admin console to create, edit, and delete users.

## Project layout

- `client/` Angular 17 SPA using NgModules, Angular Material, and lazy-loaded feature areas.
- `server/` Express API that stores data in MongoDB and seeds a small demo dataset on first run.

## Run it locally

1. Install dependencies in the workspace root, then in `client/` and `server/`.
2. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and `MONGODB_DB`.
3. Start the API with `npm run start:server`.
4. Start the SPA with `npm run start:client`.

If you want to verify the database connection directly, run `npm run test:mongo --prefix server`.

The Angular dev server proxies `/api` calls to `http://localhost:3000`, so the client can talk to the API without extra setup.

## Default demo data

- Admin login: `admin01` / `admin123`
- User login: `user01` / `user123`

## Helpful scripts

- `npm run start` from the workspace root starts both apps together.
- `npm run start:server` starts only the API.
- `npm run start:client` starts only the Angular app.
- `npm run build:client` builds the SPA for production.