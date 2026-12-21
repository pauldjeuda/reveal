# Décisions

Choix faits pendant la réalisation, surtout là où le cahier des charges (`PROMPT_CLAUDE_CODE.md`) et les maquettes se contredisent ou se taisent. Le cahier des charges l'emporte sur les maquettes.

## Pile et outils
- Angular 22 (composants autonomes, signaux, sans zone), Ionic 9, Capacitor 9, TypeScript strict. Ionic s'importe depuis `@ionic/angular` (la racine est déjà la version autonome).
- **Node 24 obligatoire** pour `@capacitor/cli` 9. Le reste de la chaîne tourne avec Node 22. `package.json` déclare `engines.node >= 24` et le workflow CI installe Node 24.
- Tests unitaires avec le lanceur intégré (`ng test`, vitest) ; E2E avec `@playwright/test`.

## Navigation
- Toutes les navigations remplacent l'entrée d'historique (`replaceUrl`) ; `NavService` tient la pile des gestionnaires de retour (fenêtre d'abord, puis écran). Le bouton retour du navigateur est rattaché à la même porte par un écouteur `popstate` posé **avant** le routeur (`retour-navigateur.ts`) : sans cela le routeur d'Angular naviguait vers l'ancienne URL et contournait les écrans qui bloquent le retour (R2) ou le gèrent (F1).
- E6 : le retour mène à E5, sans passer par F1 (§10 prime sur le tableau des fenêtres, §13).
- E10 et E11 : retour à l'écran d'où l'on vient (`versCommun` / `retourCommun`), saisie intacte.
- R5 : le retour verrouille l'espace et mène à R3 (§8).

## Mode démonstration
- `MODE_DEMO` est une constante exportée ; le build de production échoue à la compilation tant qu'elle vaut `true` (fichier remplacé en production, `garde-production.prod.ts`). `fournisseursServices()` refuse aussi de démarrer sans elle.
- Le bandeau « Démonstration » est visible sur E2, E11 et R3 (§8). **En plus**, par honnêteté : sur E9 (à la place de « Chiffré de bout en bout »), sur la confirmation d'envoi E7, sur R1 et R4a (écrans qui promettent une protection par la phrase). Il n'est pas affiché sur R5 et R7.
- Valeurs de démonstration ajoutées : code `A1T3R7` (dossier T7R3 : message modifié et numéro manquant, états E9b), phrase `cet espace est désactivé par administration` (R3, espace désactivé), équivalents au format long. `K7Q2MX` ouvre le dossier D58B.

## Référent
- R1 reçoit un lien « Restaurer mes dossiers » : sans lui, le parcours H n'est pas atteignable depuis un téléphone neuf (E2 mène à R1 quand aucun espace n'est activé).
- En démonstration, la phrase de démonstration est toujours acceptée, même sans activation préalable.
- Après R2 → R7 → R5, la liste est vide si le référent vient d'activer son espace (la simulation partage toutefois les dossiers de démonstration : l'espace activé les voit).
- Aucun extrait de message dans la liste (R5) ; le code de secours n'est affiché qu'à R2, juste après l'activation, et vidé à la sortie ou au verrouillage.
- Verrouillage à 2 minutes mesuré sur l'heure réelle (vérifiée au retour au premier plan) et non sur un minuteur seul, que le système peut suspendre.
- Attente après phrase incorrecte : 0, 0, 0, 30 s, 1 min, 5 min (`REGLAGES.ATTENTES_PHRASE_S`). Le décompte est en mémoire : il ne survit pas à la fermeture de l'application (en vrai, il sera du côté du coffre local).

## Étudiant
- E5 : la zone de texte est liée au titre visible par `aria-labelledby` (pas d'étiquette cachée en double).
- « Prendre une photo » = `<input capture>` du système (limite connue, README).
- La conservation du brouillon et du message en cours survit à « Urgence » ; rien ne survit à « Effacer ce téléphone » ni à la fermeture.
- E8 et R4 : 5 essais, puis 60 s de pause avec décompte ; le message ne dit jamais si le dossier a existé.
- E9 : les messages quittent la mémoire en quittant la conversation, sauf accès gardé (qui ne conserve que le code, dans `CoffreLocal`, en mémoire en démonstration — `TODO(serveur)` : Android Keystore).
- Photos : ré-encodage JPEG par canvas (retire l'EXIF), 5 Mo au plus ; sons et vidéos par `MediaRecorder`.

## Android
- Écran de démarrage et icônes générés à partir de `src/assets/logo/` (icône adaptative avec couche monochrome), sans outil externe.
- `FLAG_SECURE` posé dans `MainActivity` en plus du plugin PrivacyScreen. `ReglagesSystemePlugin` (Java) ouvre la fiche de l'application pour réactiver caméra ou micro.
- La politique de contenu autorise `ws://localhost:*` et `http://localhost:*` en `connect-src` pour le serveur de développement ; à resserrer avec le vrai domaine du serveur au moment de la production.
