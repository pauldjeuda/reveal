"""
Tournage de la démonstration de Reveal.

Trois téléphones Android Emulator (administrateur, Edwige, déclarant) parlent au même serveur Reveal.
Les écrans sont filmés par l'enregistreur de l'émulateur, depuis l'ordinateur : l'application, elle,
interdit toujours les captures faites depuis le téléphone.
"""
import json, os, re, subprocess, sys, time, traceback
import xml.etree.ElementTree as ET
from pathlib import Path
import ordinateur

R = Path("rushes").resolve(); R.mkdir(exist_ok=True)
SDK = os.environ["ANDROID_HOME"]
JOURNAL = []
PHRASE = "le fleuve coule vers la mer"
RECIT = "Trois personnes attendent mon camarade sur le parking chaque soir."
os.environ["DISPLAY"] = ":99"
AVD = Path.home() / "avd"; AVD.mkdir(exist_ok=True); os.environ["ANDROID_AVD_HOME"] = str(AVD)


def sh(*a, t=60, **k):
    return subprocess.run(a, capture_output=True, text=True, timeout=t, **k)


class Tel:
    def __init__(self, nom, port):
        self.nom, self.port, self.serie, self.scene, self.t0 = nom, port, f"emulator-{port}", None, 0

    # ---------- Mise en route ----------
    def creer(self):
        r = sh(f"{SDK}/cmdline-tools/latest/bin/avdmanager", "create", "avd", "-n", self.nom, "-k", "system-images;android-36;google_apis;x86_64", "-d", "medium_phone", "--force", t=120, input="no\n")
        f = AVD / f"{self.nom}.avd/config.ini"
        if not f.exists(): raise RuntimeError(r.stdout[-800:] + r.stderr[-1500:])
        c = dict(l.split("=", 1) for l in f.read_text().splitlines() if "=" in l)
        c = {k.strip(): v.strip() for k, v in c.items()}
        c |= {"hw.lcd.width": "720", "hw.lcd.height": "1600", "hw.lcd.density": "320", "hw.ramSize": "2560", "disk.dataPartition.size": "3G", "skin.name": "720x1600", "skin.path": "_no_skin", "showDeviceFrame": "no", "hw.keyboard": "yes", "fastboot.forceColdBoot": "yes", "hw.cpu.ncore": "3"}
        c.pop("hw.device.hash2", None)
        f.write_text("".join(f"{k}={v}\n" for k, v in c.items()))
        self.proc = subprocess.Popen([f"{SDK}/emulator/emulator", "-avd", self.nom, "-port", str(self.port), "-no-snapshot", "-no-boot-anim", "-noaudio", "-gpu", "swiftshader_indirect", "-camera-back", "virtualscene", "-change-locale", "fr-FR", "-timezone", "Africa/Douala", "-no-metrics"], stdout=open(R / f"{self.nom}.log", "w"), stderr=subprocess.STDOUT)

    def pret(self):
        fin = time.time() + 420
        while time.time() < fin and self.shell("getprop sys.boot_completed").strip() != "1":
            time.sleep(3)
        # Le passage en français redémarre l'interface d'Android : on attend l'écran d'accueil.
        while time.time() < fin and "Restarting framework" not in (R / f"{self.nom}.log").read_text():
            time.sleep(2)
        time.sleep(15); vu = 0
        while time.time() < fin and vu < 3:
            vu = vu + 1 if re.search(r"ResumedActivity.*[Ll]auncher", self.shell("dumpsys activity activities")) else 0
            time.sleep(2)
        print(self.nom, "accueil affiché", vu, flush=True)
        for c in ["settings put secure show_ime_with_hard_keyboard 1", "settings put secure autofill_service null", "settings put secure stylus_handwriting_enabled 0", "settings put secure spell_checker_enabled 0",
                  "settings put global hide_error_dialogs 1", "settings put global heads_up_notifications_enabled 0", "settings put global sysui_demo_allowed 1", "settings put system screen_off_timeout 1800000", "cmd uimode night no", "pm disable-user --user 0 com.google.android.googlequicksearchbox", "pm disable-user --user 0 com.google.android.youtube", "pm disable-user --user 0 com.google.android.apps.messaging", "svc wifi enable"]:
            self.shell(c)
        self.adb("reverse", "tcp:3000", "tcp:3000")
        for _ in range(6):
            r = sh("adb", "-s", self.serie, "install", "-r", "-g", "essai.apk", t=240)
            if "Success" in r.stdout: break
            print(self.nom, "installation :", (r.stdout + r.stderr)[-500:], flush=True); time.sleep(10)
        print(self.nom, "| locale", self.shell("getprop persist.sys.locale").strip(), "| Android", self.shell("getprop ro.build.version.release").strip(), flush=True)
        self.barre()
        self.lancer()

    def barre(self):
        """Barre d'état du mode démonstration d'Android : heure fixe, aucune notification."""
        for c in ["exit", "enter", "clock -e hhmm 0900", "battery -e level 100 -e plugged false", "network -e wifi show -e level 4 -e fully true", "network -e mobile hide", "notifications -e visible false"]:
            self.shell(f"am broadcast -a com.android.systemui.demo -e command {c}")

    def lancer(self):
        self.shell("am start -W -n cm.reveal.app/.MainActivity")

    # ---------- Outils ----------
    def pause(self, oui):
        """Un téléphone hors champ est mis en pause : l'ordinateur garde toute sa puissance pour celui qui est filmé."""
        r = self.adb("emu", "avd", "pause" if oui else "resume").strip()
        if "KO" in r: print(self.nom, "pause" if oui else "reprise", r)
        time.sleep(.5 if oui else 2)

    def adb(self, *a, t=60):
        try:
            return sh("adb", "-s", self.serie, *a, t=t).stdout
        except subprocess.TimeoutExpired:
            return ""

    def shell(self, c, t=60):
        return self.adb("shell", c, t=t)

    def note(self, type_, **k):
        if self.scene:
            JOURNAL.append({"scene": self.scene, "t": round(time.time() - self.t0, 3), "type": type_, **k})

    def filmer(self, scene):
        self.scene = scene
        f = R / f"{scene}.webm"
        s = self.adb("emu", "screenrecord", "start", "--fps", "30", "--bit-rate", "12000000", "--size", "720x1600", "--time-limit", "178", str(f))
        self.t0 = time.time()
        print(f"● {scene} [{self.nom}] {s.strip()}", flush=True)
        time.sleep(1.2)

    def couper(self):
        time.sleep(1)
        self.note("fin")
        self.adb("emu", "screenrecord", "stop")
        print(f"■ {self.scene} {time.time() - self.t0:.0f} s", flush=True)
        self.scene = None

    def photo(self, nom):
        d = R / "photos" / nom; d.mkdir(parents=True, exist_ok=True)
        self.adb("emu", "screenrecord", "screenshot", str(d))
        time.sleep(1.5)
        return next(iter(sorted(d.glob("*.png"))), None)

    def noeuds(self):
        self.shell("rm -f /sdcard/e.xml; uiautomator dump /sdcard/e.xml >/dev/null 2>&1")
        xml = self.shell("cat /sdcard/e.xml")
        try:
            racine = ET.fromstring(xml[xml.index("<?xml"):].split("?>", 1)[1])
        except (ValueError, ET.ParseError):
            return []
        liste = []

        def aller(n, z):
            if n.tag == "node":
                x1, y1, x2, y2 = map(int, re.findall(r"-?\d+", n.get("bounds")))
                if x2 > x1 and y2 > y1:
                    z = (max(z[0], x1), max(z[1], y1), min(z[2], x2), min(z[3], y2))
                n.set("vu", " ".join(map(str, z)))
                liste.append(n)
            for e in n:
                aller(e, z)
        aller(racine, (0, 0, 99999, 99999))
        return liste

    @staticmethod
    def texte(n):
        return n.get("text") or n.get("content-desc") or n.get("hint") or ""

    def trouver(self, motif, champ=False, rang=0, delai=60):
        fin = time.time() + delai
        while time.time() < fin:
            vus = self.noeuds()
            l = [n for n in vus if (not champ or n.get("class") == "android.widget.EditText") and re.search(motif, self.texte(n))]
            if len(l) > rang:
                return l[rang]
            time.sleep(.6)
        self.photo("echec_" + self.nom)
        raise RuntimeError(f"[{self.nom}] « {motif} » introuvable ; écran : " + str([self.texte(n) for n in vus if self.texte(n)])[:1500])

    def attendre(self, motif, delai=60):
        return self.texte(self.trouver(motif, delai=delai))

    def voit(self, motif):
        return any(re.search(motif, self.texte(n)) for n in self.noeuds())

    def toucher(self, motif, champ=False, rang=0, pause=1.3):
        for _ in range(12):
            n = self.trouver(motif, champ, rang)
            x1, y1, x2, y2 = map(int, n.get("vu").split())
            _, h, _, b = map(int, re.findall(r"-?\d+", n.get("bounds")))
            if y2 - y1 > 24 and y2 - y1 > (b - h) * .6:
                x, y = (x1 + x2) // 2, (y1 + y2) // 2
                self.note("tape", x=x, y=y, quoi=motif or f"champ {rang + 1}")
                self.shell(f"input swipe {x} {y} {x} {y} 90")
                time.sleep(pause)
                return
            self.note("glisse")
            self.shell("input swipe 360 760 360 420 450")
            time.sleep(.9)
        raise RuntimeError(f"[{self.nom}] « {motif} » hors de l'écran")

    def taper(self, texte, rythme=.05):
        self.note("ecrit", quoi=texte)
        c = "; ".join(("input keyevent 62" if l == " " else f"input text '{l}'") + (f"; sleep {rythme}" if rythme else "") for l in texte)
        self.shell(c, t=120)
        self.note("ecrit_fin")
        time.sleep(.8)

    def remplir(self, rang, texte, vite=False):
        self.toucher("", champ=True, rang=rang, pause=1)
        if vite:
            self.note("ecrit", quoi="•"); self.shell("input text " + texte.replace(" ", "%s")); time.sleep(.6)
        else:
            self.taper(texte)

    # ---------- Gestes de Reveal ----------
    def espace_pro(self):
        self.toucher("^À propos$"); self.toucher("^Espace professionnel")

    def ouvrir_espace(self):
        self.remplir(0, PHRASE, vite=True); self.toucher("^Ouvrir$", pause=2.5)

    def creer_code(self, rang=0):
        self.toucher("^Créer son code d’activation$", rang=rang, pause=2)
        return re.sub(r"[^0-9A-Z]", "", self.attendre("^Code d’activation :").split(":")[1])

    def activer(self, code, vite=False):
        self.toucher("^Activer mon espace")
        self.remplir(0, code, vite); self.remplir(1, PHRASE, True); self.remplir(2, PHRASE, True)
        self.toucher("^Activer$", pause=2.5)
        self.attendre("^Notez votre code de secours")
        t = [self.texte(n) for n in self.noeuds()]
        groupes = [x for x in t if re.fullmatch("[0-9A-Z]{4}", x)]
        n = int(re.search(r"groupe n° (\d)", " ".join(t)).group(1))
        time.sleep(1.5)
        self.remplir(0, groupes[n - 1], vite)
        self.toucher("^C’est noté$", pause=2)
        self.attendre("vous confirme$")

    def chiffres(self):
        self.toucher("^Le scan ne marche pas")
        return self.attendre(r"^(\d{5} ?){6}$").replace(" ", "")


def confirmer_chiffres(admin, nom, chiffres):
    admin.toucher("^Saisir des chiffres")
    admin.remplir(0, chiffres, vite=True)
    admin.toucher("^Confirmer$", pause=2)
    admin.attendre("C’est confirmé")


def rouvrir_admin(admin):
    """L'espace se verrouille après 2 minutes : on le rouvre avec la phrase secrète."""
    if admin.voit("^Phrase secrète$|^Ouvrir$"):
        admin.ouvrir_espace()
        admin.toucher("^Campus d’Eyang")


def tournage():
    essai = json.loads(Path("essai.json").read_text())
    ordinateur.preparer_serveur(essai)
    # L'affiche posée devant la caméra virtuelle sera l'écran d'Edwige.
    affiches = Path(SDK) / "emulator/resources/Toren1BD.posters"
    affiches.write_text("poster wall\nsize 1.45 1.45\nposition 0.255 -0.176 -1.8\nrotation 0 0 0\ndefault poster.png\n")
    subprocess.Popen(["Xvfb", ":99", "-screen", "0", "1920x1080x24"]); time.sleep(1)
    subprocess.Popen(["openbox"], stderr=subprocess.DEVNULL)
    admin, edwige, etudiant = Tel("Administrateur", 5554), Tel("Edwige", 5556), Tel("Declarant", 5558)
    tous = (admin, edwige, etudiant)

    def sur(*choisis):
        for p in tous:
            if p not in choisis: p.pause(True)
        for p in choisis: p.pause(False)
    print(sh(f"{SDK}/emulator/emulator", "-version").stdout.splitlines()[:1])
    for p in tous:
        p.creer(); p.pret(); time.sleep(8)
        p.toucher("^Commencer$"); time.sleep(1)
        p.pause(True)

    # ---------- 1. L'administrateur ouvre son espace et invite Edwige ----------
    sur(admin)
    admin.filmer("a1")
    admin.espace_pro()
    admin.toucher("^Utiliser mon code de secours")
    admin.remplir(0, essai["secours"]); admin.remplir(1, PHRASE, True); admin.remplir(2, PHRASE, True)
    admin.toucher("^Ouvrir mon espace$", pause=2)
    admin.attendre("^Établissements$"); admin.note("liste"); time.sleep(3)
    admin.toucher("^Campus d’Eyang", pause=2.5)
    code_edwige = admin.creer_code(0); admin.note("code", quoi=code_edwige); time.sleep(3)
    admin.couper()

    # ---------- 2. Edwige active son espace ----------
    sur(edwige)
    edwige.filmer("b1")
    edwige.espace_pro()
    edwige.activer(code_edwige)
    edwige.note("qr"); time.sleep(3)
    edwige.couper()
    # Devant la caméra virtuelle : l'écran d'Edwige, vu de près, avec le bord de son téléphone.
    image = R / "affiche.png"
    sh("convert", str(edwige.photo("qr")), "-crop", "720x720+0+471", "+repage", "-bordercolor", "#14292D", "-border", "30x30", str(image))

    # ---------- 3. L'administrateur scanne le téléphone d'Edwige ----------
    sur(admin, edwige)
    print("affiche", admin.adb("emu", "virtualscene-image", "wall", str(image)).strip())
    rouvrir_admin(admin)
    edwige.shell("input tap 360 1450")
    admin.filmer("a2"); edwige.filmer("b2")
    admin.toucher("^Confirmer Edwige$", pause=1)
    try:
        admin.attendre("C’est confirmé", delai=30); print("Scan du QR code réussi")
    except RuntimeError as e:
        print("Scan impossible :", str(e)[:400])
        c = edwige.chiffres()
        confirmer_chiffres(admin, "Edwige", c)
    admin.note("confirme"); edwige.attendre("^Dossiers$", 30); edwige.note("dossiers"); time.sleep(3)
    admin.couper(); edwige.couper()

    # ---------- 4. Vitale suit les mêmes étapes, sur le troisième téléphone, avant le signalement ----------
    admin.toucher("^Terminer$"); rouvrir_admin(admin)
    code_vitale = admin.creer_code(0)
    sur(etudiant)
    etudiant.espace_pro(); etudiant.activer(code_vitale, vite=True)
    c = etudiant.chiffres()
    sur(admin)
    rouvrir_admin(admin)
    admin.toucher("^Confirmer Vitale$")
    confirmer_chiffres(admin, "Vitale", c)
    admin.filmer("a3")
    admin.toucher("^Terminer$", pause=2)
    admin.attendre("^Ce campus est ouvert"); admin.note("ouvert"); time.sleep(3)
    admin.couper()
    sur(etudiant)
    etudiant.shell("pm clear cm.reveal.app"); etudiant.shell("pm grant cm.reveal.app android.permission.RECORD_AUDIO"); etudiant.barre(); etudiant.lancer()

    # ---------- 5. Le déclarant ----------
    etudiant.attendre("^Commencer$"); time.sleep(1)
    etudiant.filmer("c1")
    time.sleep(1.5)
    etudiant.toucher("^Commencer$"); etudiant.toucher("^Faire un signalement$", pause=2)
    etudiant.toucher("^Campus d’Eyang"); etudiant.toucher("^Continuer$")
    etudiant.toucher("^Edwige"); etudiant.toucher("^Continuer$")
    etudiant.toucher("^Je suis témoin"); etudiant.toucher("^Menaces"); etudiant.toucher("^Sur le campus")
    etudiant.toucher("", champ=True)
    etudiant.taper(RECIT)
    etudiant.shell("input keyevent 4"); time.sleep(1.5); etudiant.note("recit"); time.sleep(1)
    etudiant.couper()
    etudiant.filmer("c2")
    etudiant.toucher("^Continuer$")
    etudiant.toucher("^Enregistrer un son", pause=2); time.sleep(4)
    etudiant.toucher("^Arrêter et garder$"); etudiant.attendre("^Son, "); time.sleep(1)
    etudiant.toucher("^Continuer$", pause=2)
    code = re.sub(r"[^0-9A-Z]", "", etudiant.attendre("^Votre code").split(":")[1]); etudiant.note("code", quoi=code); time.sleep(2.5)
    etudiant.remplir(0, code)
    etudiant.toucher("^Envoyer$", pause=2)
    etudiant.attendre("Votre message est parti"); etudiant.note("envoye"); time.sleep(3)
    etudiant.couper()

    # ---------- 6. La base de données ----------
    sur()
    ordinateur.recherche(R); ordinateur.table(R)

    # ---------- 7. Edwige lit et répond ----------
    sur(edwige)
    if edwige.voit("^Verrouiller$"):
        edwige.toucher("^Verrouiller$")
    edwige.attendre("^Ouvrir$")
    edwige.filmer("b3")
    if edwige.voit("^Ouvrir$"):
        edwige.ouvrir_espace()
    edwige.attendre("^Dossier "); edwige.note("dossier"); time.sleep(2)
    edwige.toucher("^Dossier ", pause=2.5)
    edwige.attendre("parking"); edwige.note("lu"); time.sleep(3)
    edwige.toucher("^Son, ", pause=3)
    edwige.toucher("^Répondre$", pause=2)
    edwige.toucher("^Merci de m’avoir écrit"); edwige.toucher("^Êtes-vous en sécurité")
    edwige.note("reponse"); time.sleep(1.5)
    edwige.toucher("^Envoyer$", pause=2); edwige.attendre("^Répondre$"); edwige.note("envoye"); time.sleep(2)
    edwige.couper()

    # ---------- 8. Le déclarant revient avec son code ----------
    sur(etudiant)
    etudiant.filmer("c3")
    etudiant.toucher("^Terminer$"); etudiant.toucher("^Reprendre avec mon code$")
    etudiant.remplir(0, code)
    etudiant.toucher("^Ouvrir mon dossier$", pause=2)
    etudiant.attendre("Je prends votre message au sérieux"); etudiant.note("reponse"); time.sleep(4)
    etudiant.couper()

    # Les trois téléphones, tels qu'on les voit sur l'ordinateur.
    for p in tous: p.pause(False)
    ordinateur.photo_emulateurs(R, [lambda p=p: p.shell("input swipe 360 900 360 820 200; sleep .3; input swipe 360 700 360 1000 200") for p in tous])

    # ---------- 9. Quelqu'un modifie la base ----------
    sur(edwige)
    if edwige.voit("^Retour$"):
        edwige.toucher("^Retour$"); time.sleep(1)
    ordinateur.modifier(R)
    if edwige.voit("^Ouvrir$"):
        edwige.ouvrir_espace()
    edwige.attendre("^Dossiers$")
    edwige.filmer("b4")
    edwige.toucher("^Dossier ", pause=2)
    edwige.attendre("n’a pas pu être vérifié"); edwige.note("refus"); time.sleep(4)
    edwige.couper()


try:
    tournage()
    code = 0
except Exception:
    traceback.print_exc(); code = 1
(R / "journal.json").write_text(json.dumps(JOURNAL, ensure_ascii=False, indent=0))
time.sleep(2)
sys.exit(code)
