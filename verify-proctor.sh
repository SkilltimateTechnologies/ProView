#!/bin/bash
set -e
BASE="http://localhost:4200"
echo "== 1. Admin login =="
LOGIN=$(curl -s -D /tmp/hdr.txt -X POST "$BASE/api/auth/sign-in/email" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@skilltimate.com","password":"Admin@123"}')
echo "$LOGIN" | head -c 400; echo
TOKEN=$(grep -i "^set-auth-token:" /tmp/hdr.txt | sed 's/^[^:]*: //' | tr -d '\r')
echo "TOKEN=${TOKEN:0:20}..."

echo "== 2. GET /api/settings =="
curl -s "$BASE/api/settings" -H "Authorization: Bearer $TOKEN" | head -c 800; echo

echo "== 3. PATCH /api/settings (set maxViolations=2, blockCopyPaste=true, flagTabSwitch=true) =="
curl -s -X PATCH "$BASE/api/settings" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"proctoring":{"requireWebcam":true,"blockOnCameraLoss":true,"cameraLossLockSeconds":10,"fullscreenRequired":true,"blockCopyPaste":true,"flagTabSwitch":true,"maxTabSwitches":3,"requireSingleScreen":true,"maxViolations":2,"blockScreenshots":true,"idleTimeoutSec":120,"requireInternet":true}}' | head -c 800; echo

echo "== 4. Verify persisted =="
curl -s "$BASE/api/settings" -H "Authorization: Bearer $TOKEN" | python3 -c "import sys,json;d=json.load(sys.stdin);print(json.dumps(d.get('proctoring',d),indent=2))" 2>/dev/null | head -30
