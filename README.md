# Reveal

Application Android (Ionic 9, Angular 22, Capacitor 9) qui permet à une personne de signaler du harcèlement **sans dire qui elle est** à un référent de son établissement. Une seule application sert les deux rôles : l'étudiant et le référent.

> **Version de démonstration.** Il n'y a pas de serveur. Tous les services sont des **simulations en mémoire** derrière des interfaces (`MODE_DEMO = true`). Rien n'est chiffré, rien n'est envoyé, rien n'est protégé : le bandeau « Démonstration » le dit sur les écrans concernés. Ne saisissez aucune information réelle.

## Prérequis

| Outil | Version | Pourquoi |
|---|---|---|
| Node.js | **24 ou plus** | Capacitor CLI 9 l'exige (`engines`). Angular 22 tourne aussi avec Node 22, mais `npx cap` non. |
| JDK | 21 | Gradle / Android Gradle Plugin |
| Android SDK | plate-forme 37, build-tools à jour | `compileSdk = 37`, `minSdk = 26` |

## Lancer dans le navigateur

```bash
npm ci
npm start            # http://localhost:4200
```

Ou, comme dans les tests : `npm run build:debug && npm run serve:statique`.
Le navigateur doit autoriser l'appareil photo et le micro pour tester le scan, la photo et le son. Pour scanner l'affiche de démonstration sans caméra, utilisez « Importer une image » avec `docs/design/qr-demo.png`.

## Tests

```bash
npm test             # tests unitaires (vitest, via ng test)
npm run test:e2e     # parcours complets, Playwright, Chromium 390 × 844
```

Les tests E2E construisent l'application puis la servent sur le port 4200 (voir `playwright.config.ts`). Ils couvrent les parcours A à H, la fenêtre « Quitter sans envoyer », la conservation du texte après « Urgence », l'échec d'envoi sans doublon, le stockage vide après « Effacer ce téléphone », le bouton retour sur chaque écran et le verrouillage du référent après 2 minutes (horloge simulée).

Les contrôles visuels (320 × 640, mode sombre, texte à 200 %, mouvements réduits) se font en comparant les écrans à `docs/design/captures/`.

## Construire l'APK (débogage)

```bash
npm ci
npm run apk:debug    # build web (développement) + cap sync + gradle assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Sans ordinateur configuré : le workflow GitHub Actions `.github/workflows/apk-debug.yml` construit le même APK à chaque push sur `main` (ou à la demande) et le dépose en **artefact** `reveal-debug-apk`. Il n'utilise **aucun secret** et ne signe rien.

- Identifiant d'application : `cm.reveal.app` ; nom : « Reveal » ; portrait uniquement.
- `allowBackup="false"`, règles d'extraction vides, trafic non chiffré interdit, `FLAG_SECURE` (pas de capture ni d'aperçu dans les applications récentes).
- Permissions : réseau (et état du réseau, pour le mode hors connexion), appareil photo, micro. Rien d'autre.

### APK optimisé et release GitHub

```bash
npm run apk:release   # build web « demo » (minifié) + R8 + réduction des ressources → android/app/build/outputs/apk/release/app-release.apk
```

~3,5 Mo contre ~9 Mo en débogage. La configuration Angular `demo` est celle de production **sans** la garde `MODE_DEMO`. L'APK est signé avec la clé de débogage (aucun secret) : installable à la main, **pas publiable sur un magasin**. Pousser un tag `vX.Y.Z` déclenche `.github/workflows/release-apk.yml`, qui l'ajoute à la release GitHub.

### Passer en production

Le build de production est **volontairement refusé** tant que `MODE_DEMO` vaut `true` (`src/app/config/reglages.ts`) : `ng build` échoue avec « Type 'true' is not assignable to type 'false' » (`garde-production.prod.ts`). Brancher de vrais services (`DossiersService`, `EspaceReferentService`, `EtablissementService`, `PiecesJointesService`, `CoffreLocal`), puis passer `MODE_DEMO` à `false`. Voir les `TODO(serveur)` dans `src/app/coeur/services/`.

## Valeurs de démonstration

| Quoi | Valeur (format court, 6 caractères) |
|---|---|
| Affiche à scanner | `docs/design/qr-demo.png` (établissement fictif « École de démonstration », référents titulaire et suppléant) |
| Code de reprise, dossier avec échange (D58B) | `K7Q2MX` |
| Code de reprise, dossier clos (E9B3) | `C9QS22` |
| Code de reprise, dossier au message modifié + numéro manquant (T7R3) | `A1T3R7` *(ajouté)* |
| Code d'activation référent | `ACT4VE` |
| Phrase secrète de démonstration | `le fleuve coule vers la mer` |
| Code de secours référent | `V8HN4T` |
| Empreinte de la clé | `4F2A 91CE 07BD C83E 5A16 E2F9` |
| Espace désactivé par l'administrateur | phrase `cet espace est désactivé par administration` *(ajouté)* |
| Échec d'envoi simulé (une seule fois) | écrire `#echec` dans le récit ou le message |
| Envoi lent | écrire `#lent` |

Pour le format long (28 caractères, `FORMAT_CODE: 'long'`), les valeurs équivalentes sont dans `src/app/coeur/fictif/donnees.ts`.
Les dossiers côté référent : A41F (nouveau, avec un son), 7C02 (deux messages non lus), D58B, T7R3 et E9B3 (clos). Les dates sont calculées par rapport au jour courant.

## Organisation du code

`src/app/` : `config/` (réglages, routes), `coeur/` (modèles, contrats de services, simulations dans `fictif/`, états en mémoire, gardes, utilitaires), `composants/` (design system `rv-*`), `etudiant/`, `referent/`, `commun/` (Urgence, Ce que Reveal protège, fenêtres partagées). Les textes sont dans `src/assets/textes/fr.json`, les jetons de design dans `src/theme/jetons.css`.

## Vie privée

- Seuls « accueil vu », l'établissement scanné et le thème survivent au redémarrage. Aucun récit, code ou message en `localStorage`, IndexedDB ou Preferences.
- Aucun service tiers : ni statistiques, ni rapport de plantage, ni police ou script distant. Le lecteur de QR code est local.
- Content Security Policy stricte dans `src/index.html`. Pas de contenu dans les journaux, les titres de page ni les paramètres d'URL.
- « Effacer ce téléphone » vide les états en mémoire, le stockage, les caches et les Blobs (`URL.revokeObjectURL`).
- Le chiffrement n'est **pas** simulé : l'interface `CoffreLocal` et les `TODO(serveur)` marquent où il viendra.

## Dépendances ajoutées, et pourquoi

| Paquet | Raison |
|---|---|
| `@ionic/angular` | Composants de défilement et d'actualisation (`ion-content`, `ion-refresher`), mode Material. |
| `@capacitor/core`, `cli`, `android` | Enveloppe native Android. |
| `@capacitor/app` | Bouton retour Android, retour au premier plan. |
| `@capacitor/keyboard`, `@capacitor/status-bar` | Redimensionnement au clavier ; barre d'état assortie au thème. |
| `@capacitor/network` | Détecter le mode hors connexion (bandeau de la conversation). |
| `@capacitor/preferences` | Les trois seules valeurs persistantes. |
| `@capacitor/privacy-screen` | Aperçu masqué dans les applications récentes. |
| `@capacitor/splash-screen` | Écran de démarrage Android (thème `Theme.SplashScreen`). |
| `jsqr` | Lecture locale du QR code (aucun lecteur passant par les services Google). Utilisé aussi pour décoder une image importée. |
| `@playwright/test` (dev) | Tests E2E. |

Pas de `@capacitor/clipboard` : le code de reprise n'a pas de bouton « Copier » (le presse-papiers est lisible par d'autres applications).

## Limites connues

- Les numéros d'urgence ne sont pas renseignés (`src/assets/urgence.json`, `numero: null`) : le bouton « Appeler » reste désactivé et affiche « [Numéro à vérifier] ». Aucun numéro n'est inventé.
- « Prendre une photo » utilise le sélecteur de capture du système (`<input capture>`), pas un appareil photo intégré à l'application.
- L'APK de débogage se construit (vérifié : Gradle 9.8, SDK 37, 9 Mo, permissions et réglages de sauvegarde contrôlés avec `aapt2`), mais il n'a **pas été installé ni lancé** sur un téléphone ou un émulateur : le comportement natif (caméra, micro, bouton retour Android, `FLAG_SECURE`, plugin des réglages) n'est pas vérifié.

Les choix qui s'écartent de la lettre du cahier des charges sont dans `DECISIONS.md`.
