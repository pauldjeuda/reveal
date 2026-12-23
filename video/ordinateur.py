"""Ce qui se passe sur l'ordinateur : le serveur, le terminal et DB Browser for SQLite, filmés sur un écran virtuel."""
import json, os, re, subprocess, time
from pathlib import Path

ECRAN = ":98"
L, H = 1600, 900
ENV = {**os.environ, "DISPLAY": ECRAN, "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8"}
JOURNAL = []


def x(*a, **k):
    return subprocess.run(a, capture_output=True, text=True, env=ENV, **k).stdout.strip()


def preparer_serveur(essai):
    """Le vrai serveur de Reveal, lancé comme en service : npm run serveur."""
    Path("serveur/donnees").mkdir(parents=True, exist_ok=True)
    js = ("import{clePublique}from'./serveur/cles.ts';import{randomBytes}from'node:crypto';import{writeFileSync}from'node:fs';const s=process.argv[1];"
          "writeFileSync('serveur/donnees/secrets.json',JSON.stringify({poivre:randomBytes(32).toString('base64url'),cleCasier:randomBytes(32).toString('base64url'),adminConnexion:clePublique(s,'connexion'),cleAnnuaire:clePublique(s,'annuaire')}))")
    subprocess.run(["node", "--input-type=module", "-e", js, essai["secours"]], check=True)
    subprocess.Popen(["npm", "run", "-s", "serveur"], stdout=open("serveur.log", "w"), stderr=subprocess.STDOUT)
    for _ in range(30):
        if subprocess.run(["curl", "-sf", "localhost:3000/sante"], capture_output=True).returncode == 0:
            return print("Serveur Reveal prêt")
        time.sleep(.5)
    raise RuntimeError(Path("serveur.log").read_text())


def ecran():
    if subprocess.run(["xdpyinfo"], env=ENV, capture_output=True).returncode:
        subprocess.Popen(["Xvfb", ECRAN, "-screen", "0", f"{L}x{H}x24"], stderr=subprocess.DEVNULL)
        time.sleep(1.5)
        x("xsetroot", "-solid", "#0E1B1E", "-cursor_name", "left_ptr")


def filmer(fichier, souris):
    return subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "x11grab", "-framerate", "30", "-draw_mouse", str(int(souris)), "-video_size", f"{L}x{H}", "-i", ECRAN,
                             "-c:v", "libx264", "-preset", "ultrafast", "-crf", "12", "-pix_fmt", "yuv444p", str(fichier)], stdin=subprocess.PIPE)


def terminal(R, scene, commandes):
    """Tape de vraies commandes dans un vrai terminal. `commandes` : (texte, attente après Entrée)."""
    ecran()
    Path("/tmp/rc").write_text("PS1='\\[\\e[1;36m\\]reveal\\[\\e[0m\\] $ '\nclear\n")
    p = subprocess.Popen(["xterm", "-b", "26", "-bw", "0", "-fa", "DejaVu Sans Mono", "-fs", "23", "-bg", "#0E1B1E", "-fg", "#E8F0EF", "-cr", "#F5A56B", "-geometry", "80x20+0+0",
                          "-xrm", "XTerm*color6: #7FD0C8", "-xrm", "XTerm*color1: #F5A56B", "-xrm", "XTerm*color14: #7FD0C8", "-xrm", "XTerm*boldMode: false", "-e", "bash", "--rcfile", "/tmp/rc", "-i"], env=ENV)
    time.sleep(1.5)
    w = x("xdotool", "search", "--class", "xterm").split()[-1]
    x("xdotool", "windowsize", w, str(L), str(H)); x("xdotool", "windowfocus", w); time.sleep(.5)
    f = filmer(R / f"{scene}.mp4", False); t0 = time.time(); time.sleep(1)
    for texte, attente in commandes:
        JOURNAL.append({"scene": scene, "t": round(time.time() - t0, 2), "type": "commande", "quoi": texte})
        x("xdotool", "type", "--delay", "32", texte); time.sleep(.5)
        x("xdotool", "key", "Return")
        JOURNAL.append({"scene": scene, "t": round(time.time() - t0, 2), "type": "entree"})
        time.sleep(attente)
    f.communicate(b"q"); p.terminate()
    (R / f"{scene}.json").write_text(json.dumps([j for j in JOURNAL if j["scene"] == scene], ensure_ascii=False))
    print("■", scene)


def recherche(R):
    terminal(R, "d1", [
        ("grep -r -a -l \"parking\" serveur/donnees/ || echo \"Introuvable\"", 3),
        ("grep -r -a -l \"Edwige\" serveur/donnees/ || echo \"Introuvable\"", 3)])


def ouvrir_table():
    env = {**ENV, "QT_SCALE_FACTOR": "1.5", "HOME": "/tmp/dbs_maison"}
    p = subprocess.Popen(["squashfs-root/AppRun", "-R", "-t", "messages", "serveur/donnees/reveal.db"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(7)
    for w in x("xdotool", "search", "--onlyvisible", "--name", "DB Browser").split():
        x("xdotool", "windowmove", w, "0", "0"); x("xdotool", "windowsize", w, str(L), str(H)); x("xdotool", "windowfocus", w)
    time.sleep(1.5)
    return p


def glisser(x1, y1, x2, y2):
    for i in range(1, 26):
        k = i / 25; k = k * k * (3 - 2 * k)
        x("xdotool", "mousemove", str(int(x1 + (x2 - x1) * k)), str(int(y1 + (y2 - y1) * k))); time.sleep(.012)


def table(R):
    """La table des messages dans DB Browser for SQLite, en lecture seule."""
    ecran()
    d = Path("/tmp/dbs_maison/.config/sqlitebrowser"); d.mkdir(parents=True, exist_ok=True)
    (d / "sqlitebrowser.conf").write_text("[General]\nlanguage=fr_FR\n\n[checkversion]\nenabled=false\n")
    # Première ouverture, hors caméra : on ferme le panneau « distant », inutile ici.
    p = ouvrir_table()
    for _ in range(4):
        x("xdotool", "mousemove", *map(str, FERMER)); x("xdotool", "click", "1"); time.sleep(.8)
    x("xdotool", "key", "ctrl+q"); time.sleep(2); p.terminate(); time.sleep(1)
    p = ouvrir_table()
    x("xdotool", "mousemove", "760", "640")
    f = filmer(R / "d2.mp4", True); t0 = time.time(); time.sleep(2.5)
    glisser(760, 640, *LIGNE); x("xdotool", "click", "1"); time.sleep(1.2)
    for _ in range(3):
        x("xdotool", "key", "Right"); time.sleep(.45)
    (R / "d2.json").write_text(json.dumps([{"scene": "d2", "t": round(time.time() - t0, 2), "type": "corps"}]))
    time.sleep(6)
    f.communicate(b"q"); p.terminate()
    print("■ d2")


FERMER, LIGNE = (1595, 437), (460, 350)


def modifier(R):
    """Un intrus change un seul octet du signalement dans la base."""
    terminal(R, "d3", [
        ("sqlite3 serveur/donnees/reveal.db", 1.2),
        ("SELECT hex(substr(corps, 501, 1)) AS octet_501 FROM messages WHERE sens = 'E';", 1.5),
        ("UPDATE messages SET corps = CAST(substr(corps, 1, 500) || x'00' || substr(corps, 502) AS BLOB) WHERE sens = 'E';", 1.5),
        ("SELECT hex(substr(corps, 501, 1)) AS octet_501 FROM messages WHERE sens = 'E';", 2.5)])


def photo_emulateurs(R, gestes):
    """Les trois fenêtres d'Android Emulator, côte à côte, telles qu'on les voit sur l'ordinateur."""
    e = {**os.environ, "DISPLAY": ":99"}
    q = lambda *a: subprocess.run(a, env=e, capture_output=True, text=True).stdout
    for w in q("xdotool", "search", "--name", "Nested Virtualization").split():
        q("xdotool", "windowactivate", "--sync", w); q("xdotool", "key", "Return")
    q("xsetroot", "-solid", "#DCE9E8")
    ids = q("xdotool", "search", "--onlyvisible", "--name", "Android Emulator").split()
    for n, i in enumerate(sorted(ids, key=lambda i: q("xdotool", "getwindowname", i).split(":")[-1])[:3]):
        q("xdotool", "windowmove", i, str(20 + n * 560), "20")
    for _ in range(3):
        for g in gestes: g()
        time.sleep(1)
    time.sleep(3)
    q("import", "-window", "root", str(R / "emulateurs.png"))
