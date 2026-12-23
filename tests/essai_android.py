"""
Essai de l'APK sur un téléphone Android virtuel, avec un vrai serveur.
Les trois rôles partagent le même téléphone : administrateur, deux référents, étudiant.
"""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET


def adb(*args):
    return subprocess.run(["adb", *args], capture_output=True, text=True, timeout=120).stdout


def noeuds():
    """Éléments de l'écran. `vu` : partie réellement visible, sans ce que cache la barre du bas."""
    adb("shell", "rm", "-f", "/sdcard/ecran.xml")  # jamais une ancienne image
    adb("shell", "uiautomator", "dump", "/sdcard/ecran.xml")
    xml = adb("shell", "cat", "/sdcard/ecran.xml")
    try:
        racine = ET.fromstring(xml[xml.index("<?xml"):].split("?>", 1)[1])
    except (ValueError, ET.ParseError):
        return []
    liste = []

    def parcourir(n, zone):
        if n.tag == "node":
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
            if x2 > x1 and y2 > y1:  # l'ancien moteur donne parfois une taille nulle à un conteneur
                zone = (max(zone[0], x1), max(zone[1], y1), min(zone[2], x2), min(zone[3], y2))
            n.set("vu", " ".join(map(str, zone)))
            liste.append(n)
        for enfant in n:
            parcourir(enfant, zone)
    parcourir(racine, (0, 0, 99999, 99999))
    return liste


def abandonner(vus, motif):
    print("Écran affiché :", [(t, n.get("bounds")) for n in vus if (t := n.get("text") or n.get("content-desc"))])
    print("Écran affiché, structure :", [(n.get("class").split(".")[-1], n.get("resource-id"), n.get("bounds")) for n in vus][:60])
    fenetres = adb("shell", "dumpsys", "window")
    print("Écran affiché, clavier :", re.findall(r"type=ime[^\n]{0,160}", fenetres)[:2])
    sys.exit(f"ÉCHEC : « {motif} » introuvable")


def attendre(motif, champ=False, delai=60):
    """Attend un élément dont le texte ou la description correspond au motif."""
    fin = time.time() + delai
    vus = []
    while time.time() < fin:
        vus = noeuds()
        for n in vus:
            texte = n.get("text") or n.get("content-desc") or n.get("hint") or ""
            if champ and n.get("class") != "android.widget.EditText":
                continue
            if re.search(motif, texte) or (champ and motif == ""):
                return n, texte
        time.sleep(1)
    abandonner(vus, motif)


def cadre(n):
    return list(map(int, re.findall(r"\d+", n.get("bounds"))))


LARGEUR, HAUTEUR = map(int, re.findall(r"(\d+)x(\d+)", adb("shell", "wm", "size"))[-1])


DEBUT = time.time()


def toucher(motif, champ=False, rang=0):
    """Touche un élément. Fait défiler l'écran s'il est plus bas."""
    print(f"  · {time.time() - DEBUT:4.0f} s", motif or f"champ {rang + 1}", flush=True)
    fin = time.time() + 60
    vus = []
    while time.time() < fin:
        vus = noeuds()
        trouves = [n for n in vus if (n.get("class") == "android.widget.EditText" or not champ)
                   and re.search(motif, n.get("text") or n.get("content-desc") or n.get("hint") or "")]
        if len(trouves) <= rang:
            time.sleep(1)
            continue
        x1, y1, x2, y2 = map(int, trouves[rang].get("vu").split())
        _, haut, _, bas = cadre(trouves[rang])
        if y2 - y1 > 30 and y2 - y1 > (bas - haut) * 0.6:
            adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
            time.sleep(1.2)
            return
        adb("shell", "input", "swipe", str(LARGEUR // 2), str(int(HAUTEUR * .45)), str(LARGEUR // 2), str(int(HAUTEUR * .25)), "400")
        time.sleep(1)
    abandonner(vus, motif)


def ecrire(texte):
    adb("shell", "input", "text", texte.replace(" ", "%s"))
    time.sleep(1)


def remplir(rang, texte):
    """Écrit dans un champ et vérifie que le téléphone a bien reçu le texte."""
    for _ in range(3):
        toucher("", champ=True, rang=rang)
        ecrire(texte)
        champs = [n for n in noeuds() if n.get("class") == "android.widget.EditText"]
        if len(champs) <= rang or len((champs[rang].get("text") or "").replace(" ", "")) >= len(texte.replace(" ", "")):
            return
        adb("shell", "input", "keycombination", "113", "29")
        adb("shell", "input", "keyevent", "67")
    sys.exit(f"ÉCHEC : le champ {rang + 1} ne reçoit pas le texte")


def capture_noire():
    """Vrai si la capture d'écran est refusée ou si le milieu de l'image est entièrement noir."""
    brut = subprocess.run(["adb", "exec-out", "screencap"], capture_output=True, timeout=60).stdout
    if len(brut) < 1000:
        return True
    largeur, hauteur = int.from_bytes(brut[:4], "little"), int.from_bytes(brut[4:8], "little")
    image = brut[-largeur * hauteur * 4:]
    milieu = image[largeur * 4 * (hauteur // 5):largeur * 4 * (hauteur * 4 // 5)]
    return not any(any(milieu[c::4]) for c in range(3))


def autoriser():
    """Accepte la demande d'Android pour la caméra ou le micro, et vérifie que la fenêtre a disparu."""
    acceptee = False
    for _ in range(12):
        demandes = [n for n in noeuds() if re.search("^While using the app", n.get("text") or "")]
        if demandes:
            x1, y1, x2, y2 = cadre(demandes[0])
            adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
            acceptee = True
        elif acceptee:
            return True
        time.sleep(1.5)
    return False


PHRASE = "le fleuve coule vers la mer"


def ouvrir_espace(nom=None):
    if nom:
        toucher(f"^{nom}$")
    remplir(0, PHRASE)
    toucher("^Ouvrir$")


def creer_code(rang):
    toucher("^Créer son code d’activation$", rang=rang)
    _, t = attendre("^Code d’activation :")
    return re.sub(r"[^0-9A-Z]", "", t.split(":")[1])


def activer(code):
    """Active l'espace d'un référent et renvoie les 30 chiffres à dicter."""
    if any("autre espace" in (n.get("text") or "") for n in noeuds()):
        toucher("autre espace")
    toucher("^Activer mon espace")
    remplir(0, code)
    remplir(1, PHRASE)
    remplir(2, PHRASE)
    toucher("^Activer$")
    attendre("^Notez votre code de secours")
    textes = [n.get("text") or "" for n in noeuds()]
    groupes = [t for t in textes if re.fullmatch("[0-9A-Z]{4}", t)]
    demande = int(re.search(r"groupe n° (\d)", " ".join(textes)).group(1))
    if len(groupes) != 7:
        sys.exit(f"ÉCHEC : {len(groupes)} groupes lus dans le code de secours")
    remplir(0, groupes[demande - 1])
    toucher("^C’est noté$")
    attendre("vous confirme$")
    toucher("^Le scan ne marche pas")
    _, chiffres = attendre(r"^(\d{5} ?){6}$")
    toucher("^Verrouiller$")
    return chiffres.replace(" ", "")


def confirmer(nom, chiffres, premiere_fois):
    ouvrir_espace("Administrateur")
    toucher("^Campus d’Eyang")
    toucher(f"^Confirmer {nom}$")
    if premiere_fois:
        print("Autorisation de la caméra demandée et acceptée :", autoriser())
        time.sleep(3)
        if any("n’est pas disponible" in (n.get("text") or "") for n in noeuds()):
            sys.exit("ÉCHEC : la caméra ne s'ouvre pas")
    toucher("^Saisir des chiffres")
    remplir(0, chiffres)
    toucher("^Confirmer$")
    attendre("C’est confirmé")
    print(nom, "est confirmé : l'annuaire est signé et publié")
    toucher("^Terminer$")


secours_admin = sys.argv[2]
print("Android", adb("shell", "getprop", "ro.build.version.release").strip(), "|", re.search(r"Current WebView package.*", adb("shell", "dumpsys", "webviewupdate")).group(0))
print(adb("install", "-r", sys.argv[1]).strip())
adb("shell", "am", "start", "-W", "-a", "android.settings.SETTINGS")
time.sleep(3)
print("Réglages d'Android, capture noire :", capture_noire())
adb("shell", "input", "keyevent", "KEYCODE_HOME")
time.sleep(2)
adb("logcat", "-c")
adb("shell", "am", "start", "-W", "-n", "cm.reveal.app/.MainActivity")
attendre("^Commencer$")
noire = capture_noire()
print("Reveal affiché, capture noire :", noire)
if not noire:
    sys.exit("ÉCHEC : l'écran de Reveal peut être capturé")

# ---------- Administrateur ----------
toucher("^Commencer$")
n, _ = attendre("^Urgence$")
if cadre(n)[1] < HAUTEUR * 0.045:
    sys.exit(f"ÉCHEC : le bouton Urgence est sous l'heure, à {cadre(n)[1]} pixels du haut")

# Clavier ouvert : le bouton du bas doit rester visible au-dessus.
toucher("^Reprendre avec mon code$")
toucher("", champ=True)
time.sleep(4)
etat = adb("shell", "dumpsys", "window")
hauts = [int(y) for y in re.findall(r"type=ime[^\n]*?[fF]rame=\[\d+,(\d+)\]\[\d+,\d+\][^\n]*?visible=true", etat)]
n, _ = attendre("^Ouvrir mon dossier$")
print("Clavier ouvert, haut du clavier :", hauts[:1], "| bouton du bas :", n.get("bounds"))
if not hauts:
    sys.exit("ÉCHEC : le clavier ne s'est pas ouvert, contrôle impossible")
if cadre(n)[3] > min(hauts):
    sys.exit("ÉCHEC : le clavier cache le bouton du bas")
toucher("^Retour$")
toucher("^À propos$")
toucher("^Espace professionnel")
toucher("^Utiliser mon code de secours")
remplir(0, secours_admin)
remplir(1, PHRASE)
remplir(2, PHRASE)
toucher("^Ouvrir mon espace$")
attendre("^Établissements$")
print("Administrateur connecté, première liste signée")
toucher("^Campus d’Eyang")
code_edwige = creer_code(0)
toucher("^Verrouiller$")

# ---------- Deux référents ----------
chiffres = activer(code_edwige)
confirmer("Edwige", chiffres, True)
code_vitale = creer_code(0)
toucher("^Verrouiller$")
chiffres = activer(code_vitale)
confirmer("Vitale", chiffres, False)
attendre("^Ce campus est ouvert")
toucher("^Verrouiller$")
toucher("^Quitter$")

# ---------- Étudiant, avec un son ----------
toucher("^Faire un signalement$")
toucher("^Campus d’Eyang")
toucher("^Continuer$")
toucher("^Edwige")
toucher("^Continuer$")
toucher("^Je suis témoin")
toucher("^Menaces")
toucher("^Continuer$")
toucher("^Enregistrer un son")
print("Autorisation du micro demandée et acceptée :", autoriser())
time.sleep(4)
# Le chronomètre change chaque seconde : sur Android 14, l'écran ne peut alors pas être relu.
# On touche « Arrêter et garder » à sa place connue, au centre de l'écran d'un Pixel 6.
adb("shell", "input", "tap", str(LARGEUR // 2), "778")
time.sleep(2)
_, son = attendre("^Son, ")
print("Son enregistré :", son)
toucher("^Continuer$")
_, annonce = attendre("^Votre code")
code = re.sub(r"[^0-9A-Z]", "", annonce.split(":")[1])
remplir(0, code)
toucher("^Envoyer$")
attendre("Votre message est parti")
print("Signalement envoyé au serveur, avec son fichier")
toucher("^Terminer$")

# ---------- Edwige lit et répond ----------
toucher("^À propos$")
toucher("^Espace professionnel")
ouvrir_espace("Edwige, Campus d’Eyang")
toucher("^Dossier ")
attendre("Je suis témoin. Menaces.")
toucher("^Son, ")
time.sleep(4)
if any("n’a pas pu être ouvert" in (n.get("text") or "") for n in noeuds()):
    sys.exit("ÉCHEC : le son ne s'ouvre pas")
toucher("^Répondre$")
toucher("^Merci de m’avoir écrit")
toucher("^Envoyer$")
attendre("^Répondre$")
print("Edwige a lu le signalement, ouvert le son et répondu")
toucher("^Verrouiller$")
toucher("^Quitter$")

# ---------- L'étudiant revient ----------
toucher("^Reprendre avec mon code$")
remplir(0, code)
toucher("^Ouvrir mon dossier$")
attendre("^Réponse reçue$")
attendre("Je prends votre message au sérieux")
attendre("n’est plus affiché")
print("L'étudiant lit la réponse avec son code ; son signalement n'est pas réaffiché")
plantages = [l for l in adb("logcat", "-d", "AndroidRuntime:E", "*:S").splitlines() if "cm.reveal.app" in l]
sys.exit("ÉCHEC : plantage\n" + "\n".join(plantages) if plantages else 0)
