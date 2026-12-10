# Event Management & Registration Platform

## Run the API
    cd server
    npm install
    cp .env.example .env   # then edit it
    npm run dev

## Assumptions
- One registration per email per event.
- Name and email are always collected; other form fields are configurable.
- Form, sections and ticket categories live inside the Event document, since they are always read together.
- Registrations are a separate collection, since they grow and need search and filters.

## Status
Done (untested): auth, event CRUD with ownership checks, public event API, registration with seat limits.
To do: uploads, participant list/search/CSV, dashboard stats, React client, deployment.
