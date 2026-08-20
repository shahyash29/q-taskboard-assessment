#!/usr/bin/env bash

set -u

BASE_URL="${BASE_URL:-http://localhost:3000}"
EMAIL="dev@example.com"
PASSWORD="password123"
INJECTION_Q="')' OR 1=1"

login_response=$(mktemp)
projects_response=$(mktemp)
tasks_response=$(mktemp)
trap 'rm -f "$login_response" "$projects_response" "$tasks_response"' EXIT

printf '%s\n' '=== Login request ==='
printf 'POST %s/api/auth/login\n' "$BASE_URL"
printf 'email=%s\n' "$EMAIL"
printf 'password=%s\n\n' "$PASSWORD"

login_status=$(curl -sS -o "$login_response" -w '%{http_code}' \
  -X POST "$BASE_URL/api/auth/login" \
  -H 'Content-Type: application/json' \
  --data "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}") || {
  printf 'Login request failed before receiving a response.\n' >&2
  exit 1
}

printf 'HTTP %s\n' "$login_status"
cat "$login_response"
printf '\n\n'

token=$(node -e '
  const fs = require("fs");
  const response = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  if (!response.token) process.exit(1);
  process.stdout.write(response.token);
' "$login_response") || {
  printf 'Could not extract JWT from the login response.\n' >&2
  exit 1
}

printf '%s\n' '=== Projects request ==='
printf 'GET %s/api/projects\n' "$BASE_URL"
printf 'Authorization: Bearer <extracted JWT>\n\n'

projects_status=$(curl -sS -o "$projects_response" -w '%{http_code}' \
  "$BASE_URL/api/projects" \
  -H "Authorization: Bearer $token") || {
  printf 'Projects request failed before receiving a response.\n' >&2
  exit 1
}

printf 'HTTP %s\n' "$projects_status"
cat "$projects_response"
printf '\n\n'

project_id=$(node -e '
  const fs = require("fs");
  const response = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const projectId = response.projects?.[0]?.id;
  if (!projectId) process.exit(1);
  process.stdout.write(projectId);
' "$projects_response") || {
  printf 'Could not extract the first project ID from the projects response.\n' >&2
  exit 1
}

printf '%s\n' '=== SQL injection proof request ==='
printf 'GET %s/api/projects/%s/tasks\n' "$BASE_URL" "$project_id"
printf 'q=%s\n' "$INJECTION_Q"
printf 'Authorization: Bearer <extracted JWT>\n\n'

tasks_status=$(curl -sS -o "$tasks_response" -w '%{http_code}' \
  --get "$BASE_URL/api/projects/$project_id/tasks" \
  -H "Authorization: Bearer $token" \
  --data-urlencode "q=$INJECTION_Q") || {
  printf 'SQL injection proof request failed before receiving a response.\n' >&2
  exit 1
}

printf 'HTTP %s\n' "$tasks_status"
cat "$tasks_response"
printf '\n'