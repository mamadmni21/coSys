#!/usr/bin/env bash
set -euo pipefail

echo "Resetting fulfillment_service (port 8001)..."
curl -sS -X POST "http://127.0.0.1:8001/reset" | python3 -m json.tool

echo "Resetting support_service (port 8002)..."
curl -sS -X POST "http://127.0.0.1:8002/reset" | python3 -m json.tool

echo "Both demo datasets reset cleanly."
