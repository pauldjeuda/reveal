# Reveal

Application Android pour signaler un harcèlement à un référent de son établissement, sans dire qui l'on est.

Trois espaces dans la même application :

| Espace | Entrée | Ce qu'il permet |
|---|---|---|
| **Signaleur** | Ouverture de l'application, sans compte | Choisir son campus et son référent, écrire, joindre photo, son ou vidéo, revenir avec un code |
| **Référent** | À propos, Espace professionnel | Lire, répondre, clôturer ou rouvrir ses dossiers |
| **Administrateur** | À propos, Espace professionnel | Gérer établissements et campus, inviter et confirmer les référents, signer la liste. Il n'accède à aucun message |

Le serveur est l'ordinateur d'un membre de l'équipe. Les téléphones le joignent par Internet à l'adresse **https://reveal.tail94fd3d.ts.net**. Pour savoir s'il fonctionne : ouvrir [cette adresse suivie de `/sante`](https://reveal.tail94fd3d.ts.net/sante). Réponse attendue : `{"etat":"ok"}`.

**L'application :** [Reveal.apk](https://github.com/pauldjeuda/reveal/releases/tag/finale)

## Que voulez-vous faire ?

| Situation | Aller à |
|---|---|
| Je suis membre de l'équipe et je veux le projet sur mon ordinateur | [1. Installer sur son ordinateur](#1-installer-sur-son-ordinateur) |
| Tout fonctionne, je veux que mon ordinateur puisse prendre le relais | [2. Préparer un ordinateur de secours](#2-préparer-un-ordinateur-de-secours) |
| **Le serveur est en panne** | [3. Remplacer le serveur en panne](#3-remplacer-le-serveur-en-panne) |
| Le serveur principal est réparé | [4. Revenir au serveur principal](#4-revenir-au-serveur-principal) |
| Le serveur est en panne et personne n'a de copie | [5. Créer un Reveal neuf](#5-créer-un-reveal-neuf) |
| Un message d'erreur s'affiche | [6. Dépannage](#6-dépannage) |

### L'idée à retenir

L'application installée sur les téléphones contient deux valeurs fixes, visibles dans `reveal.config.json` :

- `adresse` : l'endroit où elle va chercher le serveur ;
- `cleAnnuaire` : la clé publique de l'administrateur, qui lui permet de refuser une fausse liste d'établissements.

Un autre ordinateur peut donc remplacer le serveur **sans rien changer sur les téléphones** s'il remplit deux conditions :

1. **il a une copie du dossier `serveur/donnees`** : les dossiers chiffrés, les pièces jointes et les clés du serveur ;
2. **il porte la même adresse** : il est dans le même réseau Tailscale et s'appelle `reveal`.

Le code seul, téléchargé ici, ne suffit pas : **les données ne sont jamais dans Git**. La copie se prépare avant la panne.

## 1. Installer sur son ordinateur

À faire par chaque membre. Windows, macOS et Linux conviennent.

1. Installer [Node.js](https://nodejs.org) version 24 (22.18 au minimum), [Git](https://git-scm.com/downloads) et [Tailscale](https://tailscale.com/download).
2. Ouvrir un terminal (Git Bash sous Windows) et récupérer le code :

   ```bash
   git clone https://gitlab.com/goldmaster2/privacy_n_security.git reveal
   cd reveal
   node --version
   ```

C'est tout pour le serveur : il n'utilise aucune bibliothèque, `npm ci` n'est pas nécessaire. Pour modifier l'application ou lancer les tests, voir [Développer](#développer).

## 2. Préparer un ordinateur de secours

À faire **avant** toute panne, tant que le serveur principal fonctionne.

### 2.1 Entrer dans le réseau Tailscale de Reveal

Tailscale donne au serveur son adresse publique. Seul un ordinateur du même réseau peut reprendre cette adresse.

**La personne propriétaire du réseau** (celle qui a installé le serveur principal) :

1. ouvre [Users](https://login.tailscale.com/admin/users), puis « Invite external users » ;
2. choisit le rôle **Admin**. Avec le rôle Member, on ne peut pas renommer les machines : le remplacement serait impossible en son absence ;
3. envoie le lien d'invitation au membre concerné.

**Le membre de secours :**

1. ouvre le lien et accepte l'invitation avec son propre compte ;
2. se connecte à Tailscale sur son ordinateur en choisissant le réseau `tail94fd3d.ts.net`, pas son réseau personnel ;
3. vérifie dans un terminal que son ordinateur et la machine `reveal` apparaissent tous les deux :

   ```bash
   tailscale status
   ```

Un rôle Admin permet de gérer tout le réseau Tailscale : ne l'accorder qu'aux membres de l'équipe. L'offre gratuite accepte [six personnes](https://tailscale.com/pricing).

### 2.2 Copier les données

**Sur le serveur principal :**

1. arrêter le serveur : `Ctrl+C` dans sa fenêtre ;
2. copier le dossier `serveur/donnees` **en entier** sur une clé USB. Exemple avec une clé `E:` sous Git Bash :

   ```bash
   cp -r serveur/donnees /e/reveal-$(date +%F-%Hh%M)
   ```

3. relancer aussitôt : `npm run serveur`.

**Sur l'ordinateur de secours,** dans le dossier du projet. S'il contient déjà une copie plus ancienne, la première ligne la met de côté ; sinon, passer cette ligne. Dans la deuxième, remplacer `DATE` par la fin du nom créé sur la clé :

```bash
mv serveur/donnees serveur/donnees-$(date +%F-%Hh%M)
cp -r /e/reveal-DATE serveur/donnees
ls serveur/donnees
```

On doit voir au moins `fichiers`, `reveal.db`, `sauvegardes` et `secrets.json`.

> **Copier tout le dossier, jamais `reveal.db` seul.** Après un arrêt brutal, les derniers dossiers se trouvent encore dans `reveal.db-wal`. Et sans `secrets.json`, aucun étudiant ne peut plus revenir avec son code.

### 2.3 Protéger cette copie

Celui qui a ce dossier a tout ce que possède le serveur. Il ne peut pas lire les signalements, mais il voit pour chaque dossier le référent choisi et les dates. Avec environ une semaine de calcul sur une carte graphique haut de gamme, il pourrait aussi lire les réponses des référents.

- La remettre en main propre. Jamais par Git, WhatsApp ou e-mail.
- Une fois copiée, effacer la clé USB, ou la garder sous clé.
- Ordinateur de secours protégé par un mot de passe, disque chiffré si possible (BitLocker, FileVault).

Le fichier `.gitignore` empêche Git d'envoyer `serveur/donnees` et les anciennes copies mises de côté (`serveur/donnees-…`). Supprimer ces anciennes copies dès que la nouvelle est vérifiée.

### 2.4 Quand refaire la copie

| Quand | Pourquoi |
|---|---|
| **Après chaque changement fait par l'administrateur** (référent confirmé, campus ajouté ou renommé) | Les téléphones refusent une liste d'établissements plus ancienne que la dernière qu'ils ont vue |
| **Au moins une fois par semaine**, après l'ouverture de l'espace administrateur | La liste est signée de nouveau à cette occasion |
| **Avant une démonstration** | Pour ne perdre aucun dossier récent |

Tout ce qui arrive après la dernière copie est perdu si le disque du serveur principal ne peut plus être lu.

> Ne pas lancer `npm run installer` sur l'ordinateur de secours tant que tout va bien. S'il est lancé par erreur, il s'arrête sans prendre l'adresse du serveur principal.

## 3. Remplacer le serveur en panne

### Étape 1. Vérifier que c'est bien une panne

Ouvrir https://reveal.tail94fd3d.ts.net/sante depuis un téléphone en données mobiles. Sans réponse, essayer d'abord sur le serveur principal, car c'est plus rapide qu'un remplacement :

- l'ordinateur est-il allumé, réveillé et connecté à Internet ?
- Tailscale est-il connecté ?
- la fenêtre `npm run serveur` est-elle ouverte ? Sinon, relancer la commande.

### Étape 2. Arrêter complètement l'ancien serveur

Fermer sa fenêtre ou éteindre l'ordinateur. **Deux serveurs ne doivent jamais recevoir des dossiers en même temps :** les données se sépareraient et ne pourraient plus être réunies.

Si son disque est encore lisible, refaire la copie de `serveur/donnees` maintenant ([2.2](#22-copier-les-données)) : rien ne sera perdu.

### Étape 3. Donner l'adresse à l'ordinateur de secours

Un membre Admin ouvre [Machines](https://login.tailscale.com/admin/machines) dans la console Tailscale. Pour chaque machine, menu `…`, « Edit machine name », décocher « Auto-generate from OS hostname », puis :

1. renommer l'ancienne machine `reveal` en `reveal-ancien` ;
2. renommer l'ordinateur de secours en `reveal`.

L'ordre compte : un nom ne peut servir qu'à une machine à la fois. Renommer l'ancienne plutôt que la supprimer permet de revenir en arrière.

### Étape 4. Lancer le serveur de secours

Dans le dossier du projet, sur l'ordinateur de secours. Sous Windows, ouvrir le terminal par un clic droit, « Exécuter en tant qu'administrateur ».

```bash
npm run installer
```

Le message doit contenir **« L'adresse n'a pas changé : les téléphones n'ont rien à faire »**. L'installateur n'efface aucune donnée et ne crée aucune nouvelle clé. Ensuite :

```bash
npm run serveur
```

Laisser cette fenêtre ouverte. Désactiver la mise en veille de l'ordinateur et le garder branché.

### Étape 5. Vérifier

1. Sur le serveur de secours, http://localhost:3000/sante répond `{"etat":"ok"}`.
2. Depuis un téléphone en données mobiles, https://reveal.tail94fd3d.ts.net/sante répond la même chose. Le changement d'adresse peut mettre quelques minutes à se propager.
3. Dans l'application : la liste des établissements s'affiche, un étudiant revient avec son code, un référent ouvre un dossier.

Personne n'a de nouveau code à recevoir : les codes des étudiants, des référents et de l'administrateur restent les mêmes. Une personne connectée peut seulement devoir ouvrir de nouveau son espace.

**Un étudiant qui a signalé après la dernière copie** verra son code refusé : son dossier n'est pas dans la copie. Il doit signaler de nouveau. Le référent peut l'annoncer par une affiche ou un message général, sans chercher à savoir de qui il s'agit.

## 4. Revenir au serveur principal

L'ordinateur de secours contient maintenant les dossiers les plus récents. Il faut donc refaire le chemin **dans l'autre sens, données comprises** :

1. arrêter le serveur de secours (`Ctrl+C`) ;
2. copier **son** dossier `serveur/donnees` vers l'ordinateur principal, en mettant d'abord l'ancien de côté ;
3. dans la console Tailscale, renommer l'ordinateur de secours en `reveal-secours`, puis `reveal-ancien` en `reveal` ;
4. sur l'ordinateur principal : `npm run installer`, puis `npm run serveur` ;
5. refaire les vérifications de l'étape 5.

Relancer l'ordinateur principal avec ses anciennes données ferait disparaître tout ce qui est arrivé pendant la panne.

Éviter les allers-retours répétés : un ordinateur qui prend l'adresse peut demander un nouveau certificat HTTPS, et [Let's Encrypt](https://letsencrypt.org/docs/rate-limits/) en délivre cinq au plus par semaine pour une même adresse.

## 5. Créer un Reveal neuf

Pour une toute première installation, ou si le serveur est perdu **sans aucune copie**. Les anciens dossiers et les anciens codes ne sont pas récupérables, et tous les téléphones doivent installer un nouvel APK.

1. Se connecter à Tailscale, puis lancer dans un terminal administrateur :

   ```bash
   npm run installer -- nouveau
   ```

   Si Tailscale affiche un lien, l'ouvrir et accepter : il autorise l'adresse publique.
2. Noter sur papier le **code de secours de l'administrateur**. Il est affiché une seule fois et n'est enregistré nulle part.
3. [Fabriquer un nouvel APK](#fabriquer-lapk) avec le nouveau `reveal.config.json`.
4. Lancer `npm run serveur` et laisser la fenêtre ouverte.

Ensuite, dans l'application :

1. **Administrateur :** À propos, Espace professionnel, « Utiliser mon code de secours ». La première liste est signée : Institut Universitaire Saint Jean, campus d'Eyang (Edwige, Vitale) et d'Etokkoss (Carole, Hermann).
2. Ouvrir un campus, « Créer son code d'activation », et remettre ce code au référent en main propre.
3. **Référent :** « Activer mon espace », noter son code de secours, puis montrer le QR code affiché.
4. **Administrateur :** « Confirmer », puis scanner. Quand les deux référents d'un campus sont confirmés, les étudiants voient ce campus.

**On a la copie des données, mais plus accès au réseau Tailscale ?** Les dossiers et les codes sont sauvés, seule l'adresse change :

```bash
npm run installer -- autre-adresse
```

Il faut alors [fabriquer un nouvel APK](#fabriquer-lapk). L'installer par-dessus l'ancien, sans désinstaller.

## 6. Dépannage

| Message ou problème | Cause | Solution |
|---|---|---|
| « Ce dossier appartient à un Reveal déjà en service, mais ses données ne sont pas sur cette machine » | `serveur/donnees` est absent | Copier les données ([2.2](#22-copier-les-données)). Sans copie : [5](#5-créer-un-reveal-neuf) |
| « L'adresse … appartient encore à l'ancien serveur » | L'ancienne machine s'appelle toujours `reveal` | [Étape 3](#étape-3-donner-ladresse-à-lordinateur-de-secours), dans l'ordre indiqué |
| « Cet ordinateur est connecté à un autre réseau Tailscale » | Connexion à son réseau personnel | Icône Tailscale, changer de compte, choisir `tail94fd3d.ts.net` |
| « Les données de serveur/donnees viennent d'un autre Reveal » | Mauvaise copie, ou `reveal.config.json` modifié | `git checkout reveal.config.json`, puis vérifier la copie |
| « Tailscale est installé mais pas connecté » | Session Tailscale fermée | Ouvrir Tailscale et se connecter |
| « Tailscale n'a pas pu ouvrir l'adresse publique » | Terminal sans droits, ou accès public pas encore autorisé | Windows : terminal administrateur. Linux : une fois `sudo tailscale set --operator=$USER`. Si un lien s'affiche, l'ouvrir et accepter |
| « Le port 3000 est déjà pris » | Le serveur tourne déjà dans une autre fenêtre | Utiliser cette fenêtre, ou la fermer avant de relancer |
| `localhost:3000/sante` répond, mais pas l'adresse publique | Accès public fermé ou nom incorrect | `tailscale funnel status`, puis relancer `npm run installer` |
| Le serveur s'arrête quand l'écran s'éteint | Mise en veille | La désactiver dans les réglages d'alimentation |
| Application : « La liste des établissements n'a pas pu être vérifiée » | Date du téléphone fausse, liste non signée depuis 30 jours, ou copie trop ancienne | Voir ci-dessous |

**« La liste des établissements n'a pas pu être vérifiée » :**

1. Contrôler la date du téléphone.
2. L'administrateur ouvre son espace : si la liste était périmée, elle est signée de nouveau.
3. Si l'administrateur voit lui aussi ce message après un remplacement, la copie est plus ancienne que ce que les téléphones ont déjà vu. La meilleure solution est de retrouver une copie plus récente. Sinon : l'administrateur efface les données de l'application sur son téléphone (Paramètres Android), rentre avec son code de secours, **vérifie que chaque référent affiché est toujours le bon**, puis refait les changements manquants. Chaque changement augmente d'une unité le numéro de la liste. Les téléphones l'acceptent de nouveau quand ce numéro rattrape celui qu'ils avaient vu.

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
npm test                                      # chiffrement et attaques contre le serveur
CHROME=/chemin/vers/chrome npm run test:e2e   # trois téléphones, vrai serveur
```

### Fabriquer l'APK

L'APK contient l'adresse et la clé de `reveal.config.json`. Il n'est à refaire que si l'une des deux change, ou si l'application change.

**Sur GitHub :** envoyer le code sur la branche `finale` de [pauldjeuda/reveal](https://github.com/pauldjeuda/reveal). Les tests sont lancés, les trois rôles sont joués sur un téléphone Android virtuel, puis l'APK apparaît dans Releases. **GitLab ne fabrique pas l'APK** : il garde seulement le code.

**Sur son ordinateur,** avec Java 21 et le SDK Android (installé par [Android Studio](https://developer.android.com/studio), variable `ANDROID_HOME` vers son dossier) :

```bash
npm ci
npm run android
cd android && ./gradlew assembleRelease
```

L'APK se trouve dans `android/app/build/outputs/apk/release/app-release.apk`.

### Réglages du serveur

| Variable | Valeur par défaut | Rôle |
|---|---|---|
| `REVEAL_PORT` | `3000` | Port local. L'installateur ouvre l'adresse publique vers le port 3000 |
| `REVEAL_DONNEES` | `serveur/donnees` | Dossier des données |
| `REVEAL_CONFIG` | `reveal.config.json` | Fichier de l'adresse et de la clé publique |
| `REVEAL_ORIGINES` | vide | Autres origines autorisées, séparées par des virgules |

## À garder en tête

- **Ne jamais mettre dans Git :** `serveur/donnees`, `secrets.json`, le code de secours de l'administrateur. `reveal.config.json` est public, il peut y être.
- **Code de secours de l'administrateur perdu :** il faut créer un Reveal neuf et un nouvel APK. Le garder sous clé, en deux exemplaires. Ce code n'est pas dans la copie des données.
- **Copies automatiques :** `serveur/donnees/sauvegardes` contient une copie de la base par jour, sept au plus. Elles sont sur le même disque et ne contiennent ni les pièces jointes ni `secrets.json` : elles ne remplacent pas la copie de la partie 2.
- **Clé qui signe l'APK :** `android/app/demo.keystore` est publique. Avant une diffusion large, créer une clé secrète et la garder hors du dépôt.
- **Numéros d'urgence** relevés le 22 décembre 2026 : [Canada](https://voyage.gc.ca/fr/assistance/ambassades-consulats/cameroun) (117, 118, 119) et [Belgique](https://diplomatie.belgium.be/fr/pays/cameroun/voyager-au-cameroun-conseils-aux-voyageurs/informations-pratiques-pour-le-cameroun) (113). À faire confirmer par une autorité camerounaise.
- Pas de notification : elles passeraient par un service tiers qui connaît l'appareil.
