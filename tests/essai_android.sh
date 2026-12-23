#!/bin/bash
# Lance le serveur du banc d'essai, relie le téléphone virtuel à ce serveur, puis joue les trois rôles.
set -e
secours=$(node -p "JSON.parse(require('fs').readFileSync('essai.json')).secours")
node --disable-warning=ExperimentalWarning tests/serveur_essai.ts servir "$secours" > serveur.log 2>&1 &
for _ in $(seq 20); do curl -sf http://localhost:3000/sante && break; sleep 1; done
adb reverse tcp:3000 tcp:3000
adb shell settings put secure show_ime_with_hard_keyboard 1
python3 tests/essai_android.py essai.apk "$secours" || {
  cat serveur.log
  echo "--- journal du téléphone"
  adb logcat -d -b crash -v brief | tail -40
  adb logcat -d -b events -v time | grep -E "am_kill|am_proc_died|am_crash|wm_finish|wm_destroy|wm_pause|wm_stop|wm_task_moved|wm_task_to_front|input_focus" | grep -E "reveal|webview" | tail -25
  adb logcat -d -v time | grep -E "reveal|ActivityTaskManager|WebView" | grep -iE "died|kill|finish|START u0|remov|back|autofill" | tail -25
  exit 1
}
