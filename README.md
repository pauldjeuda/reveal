# Reveal

Application Android pour signaler un harcèlement à un référent de son établissement, sans dire qui l'on est. Le signalement est chiffré de bout en bout.

**Version 1.0.0, premier APK.** Le chiffrement est réel. Le serveur est **simulé dans le téléphone** : rien ne passe d'un téléphone à l'autre, et les établissements sont fictifs. N'écrivez rien de réel.

## Installer l'APK

Page **Releases** du dépôt, version « Reveal, APK à tester » :

| Fichier | Usage |
|---|---|
| `Reveal.apk` | L'application. Les captures d'écran y sont bloquées. |
| `Reveal-projection.apk` | La même, captures permises, pour projeter l'écran devant le jury. |

Android demande d'autoriser l'installation depuis le navigateur : c'est normal hors du Play Store.

## Essayer tout le parcours sur un seul téléphone

1. **Référent :** À propos, Ouvrir l'espace référent, Activer mon espace. Code d'activation : `REVA24`. Choisissez une phrase de cinq mots.
2. Recopiez le groupe demandé du code de secours, puis touchez « L'administrateur a confirmé ». L'Université Exemple A devient trouvable. Quittez l'espace.
3. **Étudiant :** Faire un signalement, cherchez `UEA`, écrivez à Mme Claire Exemple, notez le code, envoyez.
4. **Référent :** déverrouillez, lisez, répondez.
5. **Étudiant :** Reprendre avec mon code.

Pour essayer la restauration : « Restaurer mes dossiers », puis « utiliser le code d'exemple ». Vous devenez la titulaire de l'Université Exemple B.

## Développer

Node 24 et, pour l'APK, JDK 21 et Android SDK.

```bash
npm ci
npm start            # http://localhost:4200
npm test             # chiffrement
npm run build && npm run test:e2e   # parcours complets, Chrome requis
npm run android && cd android && ./gradlew assembleRelease
```

Chaque envoi sur `main` lance les tests, fabrique les deux APK, essaie le premier sur un téléphone Android virtuel, puis les publie (`.github/workflows/apk.yml`).

## Organisation

| Dossier | Rôle |
|---|---|
| `src/app/coeur/protocole.ts` | Tout le chiffrement, avec libsodium. Tourne dans un fil séparé (`crypto.worker.ts`). |
| `src/app/coeur/serveur.ts` | Contrat du serveur. `serveur-simule.ts` l'applique dans le téléphone. |
| `src/app/coeur/etudiant.ts`, `espace.ts` | États de l'étudiant et du référent, en mémoire. |
| `src/app/etudiant`, `referent`, `commun` | Écrans. |
| `src/app/coeur/textes.ts` | Phrases préremplies et numéros d'urgence. |

Angular et Ionic en composants autonomes. Six composants Ionic : application, navigation, en-tête, contenu, pied, bouton, plus la fenêtre de confirmation. Aucun service tiers, aucune statistique, aucune police distante.

## Ce qui reste sur le téléphone

- **Étudiant :** rien. Texte, fichiers et code vivent en mémoire et disparaissent à la fermeture.
- **Référent :** son code de secours, chiffré par sa phrase secrète.
- **Démonstration seulement :** la base du serveur simulé, qui ne contient que des données chiffrées.

## Avant un service réel

- Écrire le vrai serveur et l'outil de l'administrateur sur ordinateur, puis remplacer `ServeurSimule` dans `src/main.ts` et supprimer `demo.ts`. Le serveur doit ajouter ce que la simulation ne fait pas : authentifier chaque requête, chiffrer le casier avec une clé gardée hors de la base, limiter les essais par adresse.
- Tirer une nouvelle clé de signature de l'annuaire. Celle de la démonstration est dans l'application, donc publique.
- Remplacer `android/app/demo.keystore` par une clé secrète.
- Confirmer les numéros d'urgence, puis passer `NUMEROS_CONFIRMES` à `true` dans `textes.ts`. Sources relevées le 22 décembre 2026 : [Affaires étrangères du Canada](https://voyage.gc.ca/fr/assistance/ambassades-consulats/cameroun) (117, 118, 119) et [de Belgique](https://diplomatie.belgium.be/fr/pays/cameroun/voyager-au-cameroun-conseils-aux-voyageurs/informations-pratiques-pour-le-cameroun) (113).

## Limites connues

- Avec un code à 6 caractères, celui qui contrôle entièrement le serveur peut lire les **réponses du référent** après quelques semaines de calcul. Il ne peut jamais lire le signalement.
- JavaScript ne garantit pas l'effacement immédiat des clés en mémoire.
- Pas de notification : l'étudiant et le référent reviennent d'eux-mêmes.
