# Reveal

Application Android pour signaler un harcèlement à un référent de son établissement, sans dire qui l'on est.

Trois espaces dans la même application :

| Espace | Entrée | Ce qu'il permet |
|---|---|---|
| **Signaleur** | Ouverture de l'application, sans compte | Choisir son campus et son référent, écrire, joindre photo, son ou vidéo, revenir avec un code |
| **Référent** | À propos, Espace professionnel | Lire, répondre, clôturer ou rouvrir ses dossiers |
| **Administrateur** | À propos, Espace professionnel | Gérer établissements et campus, inviter et confirmer les référents, signer la liste. Il n'accède à aucun message |

## Mettre en service

Il faut un ordinateur qui reste allumé et connecté : c'est le serveur. Aucune bibliothèque à installer pour lui, Node suffit.

1. Installer [Node.js](https://nodejs.org) 24 ou plus, et [Tailscale](https://tailscale.com/download), puis se connecter à Tailscale.
2. Récupérer ce code et ouvrir un terminal dans son dossier. Sous Windows, ouvrir le terminal en tant qu'administrateur : Tailscale le demande pour créer l'adresse publique.
3. `npm run installer` : crée les clés, ouvre une adresse HTTPS fixe et affiche une seule fois le **code de secours de l'administrateur**. À noter sur papier.
4. Envoyer `reveal.config.json` sur GitHub : `git commit -am "Adresse du serveur" && git push`. L'APK relié à ce serveur se fabrique et apparaît dans **Releases**.
5. `npm run serveur`, et laisser la fenêtre ouverte. Pour vérifier depuis un téléphone : ouvrir `https://votre-adresse/sante`.

Ensuite, dans l'application :

1. **Administrateur :** À propos, Espace professionnel, « Utiliser mon code de secours ». La première liste est signée : Institut Universitaire Saint Jean, campus d'Eyang (Edwige, Vitale) et d'Etokkoss (Carole, Hermann).
2. Ouvrir un campus, « Créer son code d'activation », et remettre ce code au référent en main propre.
3. **Référent :** « Activer mon espace », noter son code de secours, puis montrer le QR code affiché.
4. **Administrateur :** « Confirmer », puis scanner. Quand les deux référents d'un campus sont confirmés, les étudiants voient ce campus.

## Architecture

```
Téléphone                                          Ordinateur du serveur
écrans → mémoire → chiffrement (fil séparé)  ──HTTPS──▶  serveur Node → SQLite (reveal.db) + fichiers chiffrés
```

| Dossier | Rôle |
|---|---|
| `src/app/coeur/protocole.ts` | Tout le chiffrement, avec libsodium |
| `src/app/coeur/` | Client du serveur, liste signée, sessions, états de l'étudiant, du référent et de l'administrateur |
| `src/app/etudiant`, `espace`, `referent`, `admin`, `commun` | Écrans |
| `serveur/serveur.ts`, `base.ts` | Serveur HTTP et base, sans dépendance |
| `tests/` | Chiffrement, attaques contre le serveur, parcours à trois téléphones, essai sur Android |

### Qui peut lire quoi

| | Signalement et fichiers | Réponses du référent |
|---|---|---|
| Référent choisi | Oui | Oui |
| Étudiant, avec son code | Non, jamais réaffiché | Oui |
| Autre référent, administrateur | Non | Non |
| Voleur du code à 6 caractères | Non | Oui |
| Voleur de la base seule | Non | Non |
| Personne qui contrôle entièrement le serveur | Non | Oui, après environ une semaine de calcul (une carte graphique haut de gamme) |

Le serveur voit : le référent choisi, les dates, les tailles, l'état des dossiers, et l'adresse réseau le temps de la connexion (jamais enregistrée).

### Comment

- **Dossier.** Le téléphone tire une clé K au hasard. Le signalement est chiffré avec K (XChaCha20-Poly1305), puis fermé avec la clé publique du référent (X25519). K est rangée dans une enveloppe pour le référent et dans un casier ouvert par le code de l'étudiant (Argon2id, 64 Mio, 3 passes).
- **Serveur.** Le casier reçoit une seconde serrure (AES-256-GCM) et le jeton d'accès n'est gardé qu'en empreinte (HMAC-SHA-256), avec deux clés gardées dans `serveur/donnees/secrets.json`, hors de la base.
- **Connexion.** Référents et administrateur signent un défi à usage unique (Ed25519). Aucun mot de passe ne circule.
- **Liste des établissements.** Signée (Ed25519) sur le téléphone de l'administrateur. La clé publique est inscrite dans l'APK. L'application refuse une liste modifiée, périmée (30 jours) ou plus ancienne que la dernière vue. Elle est signée de nouveau quand l'administrateur ouvre son espace.
- **Confirmation d'un référent.** L'administrateur compare en personne la clé reçue par le serveur avec celle du téléphone, par QR code ou par 30 chiffres. Un serveur malveillant ne peut pas glisser sa propre clé.
- **Limites d'essais.** 40 codes faux par heure et par adresse, 300 au total ; 10 codes d'activation faux par heure.
- **Suppressions.** Dossier clos après 90 jours, dossier sans activité après 12 mois. Copie de la base chaque jour, sept gardées : une donnée supprimée peut y rester sept jours.

## Développer

```bash
npm ci
npm test                                   # chiffrement et attaques contre le serveur
CHROME=/chemin/vers/chrome npm run test:e2e   # trois téléphones, vrai serveur
```

Chaque envoi sur `finale` ou `main` lance les tests, joue les trois rôles sur un téléphone Android virtuel, puis publie l'APK si `reveal.config.json` est rempli.

## À garder en tête

- **Sauvegarder `serveur/donnees/`** sur un autre support, `secrets.json` à part. Sans ce fichier, les étudiants ne peuvent plus revenir avec leur code.
- **Code de secours de l'administrateur perdu :** il faut réinstaller et publier un nouvel APK. Gardez-le sous clé, en deux exemplaires.
- **Clé qui signe l'APK :** `android/app/demo.keystore` est publique. Avant une diffusion large, créez une clé secrète et gardez-la hors du dépôt.
- **Numéros d'urgence** relevés le 22 décembre 2026 : [Canada](https://voyage.gc.ca/fr/assistance/ambassades-consulats/cameroun) (117, 118, 119) et [Belgique](https://diplomatie.belgium.be/fr/pays/cameroun/voyager-au-cameroun-conseils-aux-voyageurs/informations-pratiques-pour-le-cameroun) (113). À faire confirmer par une autorité camerounaise.
- Pas de notification : elles passeraient par un service tiers qui connaît l'appareil.
