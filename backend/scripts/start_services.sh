#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Starting fulfillment_service on http://127.0.0.1:8001 ..."
uvicorn main:app --app-dir "$ROOT_DIR/fulfillment_service" --host 0.0.0.0 --port 8001 --reload &
PID_FULFILLMENT=$!

echo "Starting support_service on http://127.0.0.1:8002 ..."
uvicorn main:app --app-dir "$ROOT_DIR/support_service" --host 0.0.0.0 --port 8002 --reload &
PID_SUPPORT=$!

cleanup() {
  echo ""
  echo "Stopping both services..."
  kill "$PID_FULFILLMENT" "$PID_SUPPORT" 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo "Both services running. Press Ctrl+C to stop."
wait
