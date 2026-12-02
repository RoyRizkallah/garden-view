#!/bin/sh
# Applies any pending database migrations, creates residence logins that are not
# already there, then starts the server. Migrations are additive and recorded in
# the database, so running this on every start is safe. Existing logins keep
# their passwords.
set -e

if [ -z "$JWT_SECRET" ] || [ ${#JWT_SECRET} -lt 32 ]; then
  echo "JWT_SECRET must be set to a random value of at least 32 characters (see .env.example)." >&2
  exit 1
fi

echo "Applying database migrations..."
npx prisma migrate deploy

echo "Creating residence logins that are not already there..."
# A bad or missing seed must not stop the website from starting.
node dist/seed-residents.js || echo "Resident seed failed. The website will still start."

# first admin from ADMIN_EMAIL / ADMIN_PASSWORD, only if the database has none yet
node dist/bootstrap-admin.js

# building documents that ship with the code (the budget), each published once
node dist/seed-documents.js || echo "Document publishing failed. The website will still start."

# the due payments that ship sealed with the code, each list published once
node dist/seed-balances.js || echo "Due payments publishing failed. The website will still start."

exec "$@"
