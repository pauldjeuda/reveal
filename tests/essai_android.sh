#!/bin/bash
# Lance le serveur du banc d'essai, relie le téléphone virtuel à ce serveur, puis joue les trois rôles.
set -e
secours=$(node -p "JSON.parse(require('fs').readFileSync('essai.json')).secours")
node --disable-warning=ExperimentalWarning tests/serveur_essai.ts servir "$secours" > serveur.log 2>&1 &
for _ in $(seq 20); do curl -sf http://localhost:3000/sante && break; sleep 1; done
adb reverse tcp:3000 tcp:3000
# Pas de clavier à l'écran : les touches sont envoyées directement.
adb shell settings put secure show_ime_with_hard_keyboard 0
python3 tests/essai_android.py essai.apk "$secours" || {
  cat serveur.log
  echo "--- journal du téléphone"
  adb logcat -d -b crash -v brief | tail -40
  adb logcat -d -v brief | grep -iE "reveal|FATAL|lowmemorykiller|WebView|RenderProcess|chromium" | tail -60
  exit 1
}
