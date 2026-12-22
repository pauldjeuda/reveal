"""Essai de l'APK sur un téléphone Android virtuel : un signalement complet, puis le retour avec le code."""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET


def adb(*args):
    return subprocess.run(["adb", *args], capture_output=True, text=True, timeout=120).stdout


def noeuds():
    adb("shell", "uiautomator", "dump", "/sdcard/ecran.xml")
    xml = adb("shell", "cat", "/sdcard/ecran.xml")
    try:
        return list(ET.fromstring(xml[xml.index("<?xml"):].split("?>", 1)[1]).iter("node"))
    except (ValueError, ET.ParseError):
        return []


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
    print("Écran affiché :", [t for n in vus if (t := n.get("text") or n.get("content-desc"))])
    sys.exit(f"ÉCHEC : « {motif} » introuvable")


def toucher(motif, champ=False):
    n, _ = attendre(motif, champ)
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
    time.sleep(1.5)


def ecrire(texte):
    adb("shell", "input", "text", texte.replace(" ", "%s"))
    time.sleep(1)


def fermer_clavier():
    if "mInputShown=true" in adb("shell", "dumpsys", "input_method"):
        adb("shell", "input", "keyevent", "111")
        time.sleep(1)


def capture_noire():
    """Vrai si la capture d'écran est refusée ou si le milieu de l'image est entièrement noir."""
    brut = subprocess.run(["adb", "exec-out", "screencap"], capture_output=True, timeout=60).stdout
    if len(brut) < 1000:
        return True
    largeur, hauteur = int.from_bytes(brut[:4], "little"), int.from_bytes(brut[4:8], "little")
    image = brut[-largeur * hauteur * 4:]
    milieu = image[largeur * 4 * (hauteur // 5):largeur * 4 * (hauteur * 4 // 5)]
    return not any(any(milieu[c::4]) for c in range(3))


print(adb("install", "-r", sys.argv[1]).strip())
print("Accueil d'Android, capture noire :", capture_noire())
adb("logcat", "-c")
adb("shell", "am", "start", "-W", "-n", "cm.reveal.app/.MainActivity")
attendre("^Commencer$")
noire = capture_noire()
print("Reveal affiché, capture noire :", noire)
if not noire:
    sys.exit("ÉCHEC : l'écran de Reveal peut être capturé")
toucher("^Commencer$")
toucher("^Faire un signalement$")
toucher("", champ=True)
ecrire("ueb")
fermer_clavier()
toucher("Exemple B")
toucher("^Continuer$")
toucher("Anne")
toucher("^Continuer$")
toucher("^Je suis témoin")
toucher("^Menaces")
toucher("^Continuer$")
toucher("^Continuer sans fichier$")
_, annonce = attendre("^Votre code")
code = re.sub(r"[^0-9A-Z]", "", annonce.split(":")[1])
print("Code affiché :", len(code), "caractères")
toucher("", champ=True)
ecrire(code)
fermer_clavier()
toucher("^Envoyer le signalement$")
attendre("Votre message est parti")
print("Signalement chiffré et envoyé")
toucher("^Terminer$")
toucher("^Reprendre avec mon code$")
toucher("", champ=True)
ecrire(code)
fermer_clavier()
toucher("^Ouvrir mon dossier$")
attendre("n’est plus affiché")
print("Dossier rouvert avec le code, signalement non affiché")
plantages = [l for l in adb("logcat", "-d", "AndroidRuntime:E", "*:S").splitlines() if "cm.reveal.app" in l]
sys.exit("ÉCHEC : plantage\n" + "\n".join(plantages) if plantages else 0)
