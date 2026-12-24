# Journal des versions — ARCHI

Versionnage sémantique : **MAJEUR.MINEUR.CORRECTIF**
- **MAJEUR** : refonte visuelle ou rupture importante.
- **MINEUR** : nouveau lot de fonctionnalités.
- **CORRECTIF** : corrections de bugs / retouches.

La version courante est définie dans `assets/plazma.js` (`VERSION`), affichée
en **badge** dans la barre de navigation (à côté de « ARCHI ») et rappelée en
bas de la fenêtre **Paramètres**.

> Les synchronisations automatiques Data Dragon / CommunityDragon (icônes de
> champions, sorts) ne sont pas des versions : ce sont des mises à jour de
> données quotidiennes.

---

## 3.76.0 — Tactique : branches qui continuent et fusion

- Une variante ouvre une **branche** : sa lettre suit toutes les étapes suivantes (3B → 4B → 5B), et « + Étape suivante » continue la branche affichée.
- Dans la frise, chaque étape montre des onglets vers la **même étape des autres branches** (4A / 4B…) ; ↑ ↓ passe de l'une à l'autre, en mode présentation aussi.
- **⤵ Fusionner** : quand les situations se rejoignent, la dernière étape d'une branche (ex. 4B) prend pour suite une étape d'une autre branche (ex. 5A) ; à partir de là la numérotation reprend sans lettre (5, 6…). Le même bouton annule la fusion.
- Les tactiques existantes ne sont pas modifiées : seules les étiquettes d'affichage changent (une étape 4 après une variante B devient 4B).

## 3.75.0 — Courbes de rang nettoyées des smurfs

- Les courbes de rang écartent automatiquement les points venus d'un autre compte (ancien bug des smurfs) : un même compte ne peut ni perdre des parties jouées, ni jouer plus de ~40 parties par jour, ni changer de rang plus vite que ses parties ne le permettent. Appliqué partout (Équipe, Dossier, Mon espace, Analyse, Saison) et dans ARCHI Link 0.21.1, qui n'envoie plus ces points.
- Page Équipe : bouton **« Réinitialiser la courbe »** (admin ou le joueur lui-même) : la courbe repart du rang actuel ; ARCHI Link ignore ensuite tous les points plus anciens.

## 3.56.1 — Vue « Toute l'équipe » intégrée aux Dossiers joueurs

- Le tableau de suivi de l'équipe vit maintenant dans `plazma-dossier.html?vue=equipe` (même page que les dossiers individuels).
- `plazma-suivi.html` redirige vers cette vue (anciens liens et favoris toujours valides) ; les liens de l'Accueil et de Mon espace pointent directement vers la nouvelle adresse.

## 3.56.0 — Barre latérale : parties repliables, titres en noms

- Les parties du menu s'appellent **Préparation**, **Débrief**, **Progression** et **Club**.
- Dans la barre latérale, **chaque partie se replie** d'un clic sur son titre ; le choix est mémorisé, et la partie de la page ouverte est toujours dépliée. Par défaut, Préparation, Débrief et Progression sont ouvertes, Club est fermé.

## 3.55.1 — Barre latérale : menu Club repliable

- Dans la barre latérale, le groupe **Club** se replie comme dans la barre du haut : fermé par défaut (ouvert automatiquement sur une de ses pages), un clic sur « Club » le déplie, et le choix est mémorisé.

## 3.55.0 — Menu simplifié en 4 entrées

- Nouveau menu au rythme de la semaine : **Accueil · Préparer** (Planning, Scouting, Draft, Tactique) **· Débriefer** (Compte rendu, Fiche individuelle, Historique) **· Progresser** (Analyse, Dossiers joueurs, Encyclopédie).
- Menu **Club** à part, à droite : Équipe, Satisfaction, Mercato, Club & com, Fiche Coach, et pour les admins Comptes et Système.
- **Suivi joueurs fusionné dans Dossiers joueurs** : vue « Toute l'équipe » (l'ancien tableau de suivi) et vue « Par joueur », reliées par un sélecteur ; l'entrée « Suivi joueurs » disparaît du menu (l'adresse reste valide).

## 3.54.0 — Analyse d'équipe : conditions de victoire, champion pool, duos

- **Analyse → « Ce qui fait gagner l'équipe »** : taux de victoire en scrim selon l'or d'équipe à 15 min (devant / égalité / derrière) et selon qui prend les premiers objectifs (premier sang, larves, dragon, Héraut, première tour), avec une lecture automatique (conversion d'avance, comeback, objectif qui pèse le plus).
- **Champion pool** par joueur : scrim + SoloQ, écart de CS à 15 min, comparé à sa tier list ; étiquettes *confort*, *piège* et *à travailler*.
- **Duos** : chaque duo (bot, mid-jungle, top-jungle, mid-support) contre le duo adverse — écart d'or cumulé à 15 min, part des duels gagnés, taux de victoire selon l'issue du duel ; taux de victoire « ensemble » quand la composition a varié.
- Carte « Historique des scrims » retirée de l'Analyse (simple lien vers la page Historique).
- Nouveau module `assets/team-analysis.js` (+ tests `scripts/test-team-analysis.js`).

## 3.53.0 — Alertes staff sur Discord

- **ARCHI Link 0.18.0** envoie automatiquement, depuis le PC du joueur et sans rien lui afficher, dans le salon Discord **« alertes »** du staff :
  - ⚠ un indicateur en nette baisse par rapport aux 20 parties précédentes ;
  - ⚠ 3 dernières parties nettement sous la moyenne du joueur ;
  - 📊 un **point hebdo** par joueur (axes de travail, progrès, points à surveiller), à la première synchro de chaque semaine.
- Chaque alerte n'est envoyée qu'une fois par semaine ; l'historique des envois est gardé en local et dans `plazma-stats` (survit à une réinstallation).
- Dossier joueur (staff) : bouton « Envoyer le point au salon Discord “alertes” », qui permet aussi à un admin de configurer le webhook du salon.
- `client/metrics.js` est une copie de `assets/metrics.js` (vérifiée par `npm test` et `npm run check:metrics`).

## 3.52.0 — Analyse automatique de la performance

- **Dossier joueur → « Analyse automatique »** : 11 indicateurs calculés sans saisie à partir des parties SoloQ d'ARCHI Link (écarts de CS/gold à 15 min, CS/min, CS/min de 15 à 25 min, morts avant 14 min, morts isolées, morts juste avant un objectif adverse, vision, wards détruites, dégâts/min). Moyenne des 20 dernières parties au poste principal, comparée à une référence haut elo du poste, à la période précédente (tendance) et séparée victoires / défaites.
- **Axes prioritaires** : les 2 indicateurs les plus sous la référence, pondérés par ce qui fait gagner le joueur, avec un conseil.
- **Objectifs automatiques** 🤖 : chaque axe devient un objectif chiffré du PDI (départ → cible, échéance 4 semaines), dont la progression se met à jour seule avec les parties suivantes.
- **Alertes staff** : indicateur en chute nette ou 3 parties de suite sous la moyenne.
- Nouveau module `assets/metrics.js` (+ tests `scripts/test-metrics.js`).
- **ARCHI Link 0.17.0** : la timeline note maintenant le CS à 25 min et le contexte de chaque mort (précoce, isolée, avant un objectif adverse) ; les anciens résumés sont recalculés depuis les timelines brutes encore présentes.

## 3.51.3 — Draft Discord : bans par phase

- Image et texte Discord : bans 1 → 3 puis bans 4 → 5, de gauche à droite, séparés par un trait discret.

## 3.51.2 — Draft Discord : choix du format

- Avant l'envoi, choix du format : **Texte + image**, **Image seulement** ou **Texte seulement** (le dernier choix est retenu), et des scénarios à envoyer (tous ou celui affiché).

## 3.51.1 — Draft Discord : icônes

- Le message Discord d'une draft contient une **image** avec les icônes des champions (picks par rôle + bans barrés), en plus du texte.
- Correctif : plus jamais « PlaZma vs PlaZma » — l'autre côté prend le nom de l'adversaire (ou le « vs … » du nom du scénario). Corrigé aussi à l'import des scénarios depuis le Scouting.
- Les `**` n'apparaissent plus dans le message.

## 3.51.0 — Draft : Discord et sauvegarde

- Draft : bouton **Discord** pour envoyer les scénarios (tous les scénarios remplis, ou seulement celui affiché) : picks par rôle et bans des deux côtés, un message par scénario. Salon « draft » à configurer au premier envoi.
- Correctif : les drafts n'étaient **jamais sauvegardées** — la collection `plazma-drafts` n'avait pas de règle Firestore (accès = droit Scouting). **Republier `firestore.rules`.**
- La draft est sauvegardée immédiatement si on change de page, l'erreur de sauvegarde est affichée, et on retrouve le scénario ouvert en revenant. Après un import depuis le Scouting, on bascule sur le premier scénario importé.

## 3.50.3 — Club : 4 colonnes, nettoyage

- Tâches du club : colonnes Idée → À faire → En cours → Terminé.
- Boutons « Supprimer les doublons » (garde la plus ancienne carte) et « Tout effacer » (tâches uniquement, confirmation en tapant EFFACER).
- L'import ignore aussi les doublons à l'intérieur du fichier.
- Feuille de route mise à jour (34 tâches réparties sur les 4 statuts).

## 3.50.2 — Club : import fiabilisé

- Import CSV en une seule écriture (tout ou rien) ; l'erreur éventuelle s'affiche dans la fenêtre, et un message apparaît si le serveur ne répond pas.

## 3.50.1 — Club : erreurs visibles

- Club & com : un enregistrement refusé (règles Firestore non publiées, droit manquant) affiche maintenant un message clair au lieu d'échouer en silence.

## 3.50.0 — Club & communication

- Nouvelle page **Communication** (menu « Club ») : planning des publications en colonnes Idée → À faire → Prêt → Publié (glisser-déposer), réseaux, date, responsable, brief et lien ; publications en retard signalées en rouge ; filtre par réseau.
- Onglet **Ressources** : logos, charte, modèles de visuels, liens Drive/Canva rangés par catégorie.
- Onglet **Tâches du club** : kanban À faire → En cours → Fait, catégories (Sportif, Communication, Partenaires, Administratif, Finances, Événements, Communauté), priorité, échéance, responsable.
- **Import / export CSV** des tâches (séparateur `;` ou `,`, compatible Excel / Google Sheets ; colonnes `titre;categorie;statut;priorite;responsable;echeance;notes`). Les doublons (même titre) sont ignorés.
- Feuille de route du club prête à importer : `docs/club/plazma-taches-club.csv` (28 tâches).
- Nouveau droit **« Club & communication »** dans Comptes / groupes de droits (staff uniquement, jamais les comptes joueurs). Collection Firestore `plazma-com` — **redéployer `firestore.rules`**.

## v3.49.0 — Espace admin privé
- « Mon espace » d'un administrateur devient son espace privé, lisible par son seul compte (pas même par un autre admin) :
  - **Vue d'ensemble** : check-ins manquants, état d'ARCHI Link par joueur, CR sans score, carnet du coach (lien) ;
  - **Mes tâches** : à cocher, avec échéance facultative (en rouge si dépassée) ;
  - **Mon carnet privé** : notes par thème (Club, Coach, chaque joueur, Recrutement, Autre).
- « Mon espace » apparaît maintenant dans le menu des admins.
- Règles Firestore : nouvelle collection `plazma-private/<uid>` (accès à ce seul compte). **À déployer.**

## v3.48.0 — Espace Coach + groupes de droits
- **Espace Coach** (Mon espace d'un compte staff relié au poste Coach) : sans tier list, SoloQ ni check-in. À la place :
  - « Objectifs fixés par la direction » (repris de la Fiche Coach : objectifs, points forts, axes de progression) ;
  - « Mes objectifs », avec exercices à cocher, comme les joueurs ;
  - « Mon carnet de coaching » : notes par joueur ou par thème (équipe, draft, séances…), lisibles par le coach et les admins uniquement.
  - Les admins le consultent en lecture via le bouton « Espace du coach » de la Fiche Coach.
- **Groupes de droits** (Comptes → « Groupes de droits ») : chaque groupe a un nom et un niveau par module. Un membre rattaché à un groupe reçoit ses droits, et modifier le groupe met à jour tous ses membres. Retoucher la grille d'un membre le passe en « Personnalisé ». Les groupes de départ reprennent les anciens préréglages (Staff complet, Analyste, Coach, Joueur).
- Règles Firestore : nouvelle collection `plazma-coachbook`, document `plazma/access-groups` (admins), lecture de la Fiche Coach par le coach lui-même. **À déployer.**

## v3.47.2 — Mon espace allégé
- Retrait du bloc « Ma lane à 15 min en scrim » : la carte « Mes moyennes » donne déjà l'écart à 15 min.

## v3.47.1 — « Mes moyennes » dans Mon espace
- La carte des moyennes (30 derniers jours) apparaît en haut de Mon espace, avec un lien vers l'Historique. Calcul commun aux deux pages (`assets/player-card.js`).

## v3.47.0 — Carte « mes moyennes »
- Historique : quand un joueur est sélectionné (automatique pour un compte joueur), une carte simple donne ses moyennes sur la période choisie, séparées SoloQ / Scrims / Flex à 5 : écart de gold et de CS à 15 min, CS/min, K/D/A et KDA, vision/min, dégâts/min, nombre de parties et % de victoires. Pas de note, pas de tendance.

## v3.46.1 — Historique : le joueur se repère
- Ton champion et ta ligne de stats sont mis en avant (contour et surlignage couleur d'accent) dans chaque partie. Côté staff, c'est le joueur choisi dans le filtre qui ressort.

## v3.46.0 — Navigation simplifiée
- **Dashboard fusionné dans l'accueil** : nouveau bloc « Saison » (prochain événement, matchs officiels, objectifs de la saison), ajouté par défaut côté staff. L'ancienne page devient « Saison » (objectifs, officiels, stats, paramètres), retirée du menu mais toujours accessible depuis le bloc, le pied de page et Ctrl+K ; même adresse. Ses panneaux en double avec l'accueil sont masqués.
- **Historique des scrims d'Analyse → page Historique**, onglet « Séries de scrims » (une ligne par scrim avec le score du CR). Lien direct : `plazma-historique.html?t=series`.

## v3.45.0 — Audit + revue d'avant-scrim
- **Bug corrigé (Planning)** : la navigation par semaine se trompait autour du Nouvel An (le 2 janvier 2027 aurait ouvert « 2027-W53 », et la semaine 1 de 2027 aurait commencé le 28 décembre). Le Planning utilise maintenant le calcul ISO commun.
- **Champ « Adversaire »** sur les créneaux Scrim / Match officiel, avec la liste des équipes connues (fiches scouting + CR). Il pré-remplit le CR et apparaît dans le message Discord.
- **« Préparer »** (Planning et accueil) : fiche scouting, drafts préparées et historique contre l'adversaire, en une fenêtre. Rien de nouveau n'est stocké.
- Scouting et Draft s'ouvrent directement sur une fiche via `?id=`.

## v3.44.0 — Accueil en blocs personnalisables
- « Espaces » remplacés par un tableau de bord : À faire maintenant, Prochains événements (fiche scouting ✓/✗), Forme récente (staff) ; Prochain scrim, À faire, Derniers CR (joueurs).
- « ✎ Personnaliser » : déplacer, retirer, ajouter parmi 11 blocs fixes ; disposition enregistrée par compte (plazma-prefs).

## 3.x — Interface pro

### 3.43.1

- Barre réduite : au survol, l'icône grossit et le nom de la page apparaît dans une bulle à droite.
- Nouvelles icônes : Scouting (jumelles), Draft (deux colonnes de picks), Dossiers joueurs, Fiche coach (sifflet), Mercato (transferts), Dashboard (jauge), Encyclopédie (livre ouvert), Comptes, Système (réglages).

### 3.43.0 — Barre latérale et réglages d'affichage

- **Barre latérale** pour le staff : toutes les pages visibles, groupées par section, avec une icône par page. On peut la réduire en icônes seules (bouton « Réduire », choix retenu). Les joueurs gardent la barre du haut, et le téléphone garde le menu ☰.
- **Réglages d'affichage** (icône ⚙ en haut) : navigation (auto, latérale ou en haut), barre ouverte ou réduite, thème, couleur d'accent (6 couleurs), densité, taille du texte, animations réduites, mot de passe et réinitialisation. Enregistrés sur l'appareil.
- **Ctrl + K** : recherche rapide pour aller à une page.

### 3.42.0 + ARCHI Link 0.16.0 — Scrims sans replay, Flex à 5, page Historique

- ARCHI Link n'a plus besoin du replay .rofl. Après chaque partie personnalisée ou Flex, il lit le détail des 10 joueurs dans l'historique du client League, une fois revenu au lobby.
  - Parties personnalisées : import automatique dans le compte rendu du créneau, avec l'heure réelle de la partie. Un replay téléchargé en plus n'est jamais compté en double.
  - Flex à 5 avec au moins 4 joueurs du roster dans le même camp : envoyées à ARCHI avec l'historique SoloQ.
- Nouvelle page **Historique** (menu Performance) : scrims, Flex à 5 et SoloQ au même endroit, filtres par type, joueur et période, taux de victoire, détail des 10 joueurs au clic. Un compte joueur voit son propre historique par défaut.

### ARCHI Link 0.15.1 — audit performance & sûreté

- Sync SoloQ allégée : l'historique complet (200 parties) n'est lu qu'au démarrage puis toutes les 6 h. Les autres cycles lisent les 20 dernières parties.
- Envoi à ARCHI seulement si les données ont changé ; sinon seul un petit état part, au plus toutes les 30 min.
- PowerShell (recherche de League) lancé au plus toutes les 30 min quand League est fermé, et le dossier trouvé est retenu.
- Index des replays lu une fois par cycle ; un seul traitement par nouveau replay ; import auto des scrims sans relire les vieux replays.
- Deux cycles ne peuvent plus se chevaucher.
- Le journal est plafonné (~2 Mo) et les timelines brutes de plus de 30 jours sont supprimées.
- Mise à jour automatique : l'exe téléchargé est vérifié par empreinte SHA-256 publiée avec la release.
- Le dossier Replays est surveillé même s'il est créé après le démarrage.

### 3.41.0 — ARCHI Link : carte des morts, lane @15, état et mise à jour auto

- CR de scrim : nouvel onglet **« Carte & frise »** par game (mode édition) et section du même nom en lecture. Il contient la minimap avec nos morts (couleur du poste, minute) et nos kills, des filtres 0–15 / 15+ / par joueur, et la frise chronologique, déplacée ici. L'onglet « Stats » garde la courbe de gold et le tableau.
- Suivi joueurs : colonnes **Lane @15 (scrims)**, moyenne ±gold/±CS contre le vis-à-vis sur les 10 dernières games avec mini-barres par game, et **ARCHI Link** (actif, version dépassée, pas de synchro depuis X j, non installé).
- Mon espace : carte « Ma lane à 15 min en scrim », masquée tant qu'il n'y a pas de données.
- ARCHI Link 0.15.0 :
  - envoie son état (version, dernière synchro, options, résultat des timelines en partie personnalisée) ;
  - se met à jour tout seul, hors sélection de champions et hors partie.

### 3.40.0 — Mini-map tactique

- Zoom sur la carte : molette (centré sur la souris) ou boutons + / − / ⤢ ; déplacement en restant appuyé sur Espace ou avec le clic molette.
- Nouveau calque « Camps de jungle » : les 12 camps (couleur du côté) et les 2 carapateurs, alignés sur la minimap officielle.

### 3.39.3 — Bouton « Installer ARCHI »

- Nouvelle icône téléphone dans la barre du haut : lance l'installation (Android/ordinateur) ou affiche les étapes adaptées (iPhone Safari/Chrome). Masquée une fois l'appli installée.

### 3.39.2 — Retours coach

- CR (lecture et aperçu) : les sauts de ligne et lignes vides d'une remarque sont conservés.
- Tactique : changer de tactique enregistre d'abord la précédente (l'envoi différé pouvait écrire dans la nouvelle) ; boutons Précédent/Suivant du navigateur entre tactiques ; plus d'affichage de l'ancienne tactique pendant le chargement.
- Draft : l'import d'une fiche Scouting remplit aussi nos bans (cibles de ban), leurs bans habituels et ajoute les scénarios préparés dans la fiche.

### 3.39.1 — Écriture des remarques individuelles

- En édition : un joueur à la fois (onglets avec le nombre de remarques), grande zone d'écriture et aperçu en direct du rendu final.
- Boutons « + Minutage » et « + Champion », aide sous la zone, Ctrl + Entrée pour passer au joueur suivant.

### 3.39.0 — Compte rendu lisible

- **Mode Lecture / Édition** : le CR s'affiche comme un document (lecture par défaut, choix mémorisé). Les comptes sans droit d'écriture restent en lecture.
- **Remarques individuelles** : un onglet par joueur, texte pleine largeur ; minutages (« 2:40 … ») détectés automatiquement et cliquables vers la VOD ; « sur Olaf » devient un sous-titre « Game 1 · sur Olaf ».
- Games en lecture : notes triées par minutage, résultat de chaque game. Points clés en listes à puces. Bilan affiché en entier.
- Sommaire collant ; en-tête compact avec score ; barre d'actions allégée (Nouveau, PDF, Vider dans « ⋯ »).
- Corrigé : capsule vide à côté du titre, niveau « Émeraude » coupé, appréciation du bilan coupée (zone de texte), préfixe « PZ » dans le tableau par joueur.

### 3.38.1 — Mon espace

- Sur ses propres objectifs, le joueur peut ajouter des exercices, marquer « ✓ Atteint » et supprimer.
- Ligne « À travailler » toujours visible ; plus de cadre bleu après un clic sur un bouton.

### 3.38.0 — Dossier (staff) plus lisible

- Corrigé : cadre bleu autour de l'onglet cliqué ; joueurs affichés deux fois (pastilles masquées quand la liste latérale est visible) ; textes mal coupés (raccourcis, « Retours du staff »).
- Tuiles factuelles : Check-in (fait / à faire), Dernier retour staff, Objectifs en cours — plus de note « Évaluation staff » ni d'indice de forme.
- Synthèse réordonnée : PDI en premier, check-in, satisfaction, journal, SoloQ en bas. Encadré « Créer un objectif » quand il n'y en a aucun.
- Check-in : réponses de la semaine + historique seulement à partir de 2 semaines.
- Onglet Bien-être supprimé : les questionnaires de satisfaction passent dans la Synthèse (courbe à partir de 2 questionnaires).
- Chronologie : filtres (Check-in, Objectifs & journal, Notes staff, Fiches, SoloQ, Satisfaction) et changements de palier regroupés par semaine. En-tête : « SoloQ : en hausse/baisse » au lieu de « Forme ».

### 3.37.1 — Mon espace

- Page joueur renommée **Mon espace**.
- Corrigé : émojis minuscules du check-in, tier list qui débordait de la carte (libellé « Scrim ready » coupé).
- Le joueur peut **ajouter son propre objectif** et des **champions à travailler** (ligne « À travailler », la même que dans le dossier).
- Bouton **Mes fiches individuelles** (liste datée, accès direct à chaque fiche).

### 3.37.0 — Une seule page pour le joueur

- **Ma progression** (ex-Mon espace) devient l'unique page du joueur : check-in rempli sur place, objectifs avec exercices à cocher, classement SoloQ, tier list modifiable, mot du staff.
- Le **dossier complet** est réservé au staff : un compte joueur qui l'ouvre est renvoyé vers « Ma progression », et l'entrée disparaît de son menu.
- Le journal de travail n'est plus proposé au joueur (le staff peut toujours l'utiliser dans le dossier).

### 3.36.0 — Progression joueurs

- **Mon espace** (`plazma-moi.html`, comptes liés à un joueur) : à faire de la semaine (check-in, exercices, ressources du PDI), PDI en cours, retours du staff, prochaines séances, raccourcis D / J.
- **Suivi joueurs** (`plazma-suivi.html`, staff) : tableau factuel par joueur (check-in, objectifs, exercices, journal 7 j, dernier retour staff) et signaux (objectif échu, pas de retour depuis 7 j, fatigue signalée). Aucune note.
- **Dossier sur PC** : liste des joueurs à gauche (≥ 1280 px), panneau « Retours du staff » visible par le joueur (`notes` dans `plazma-dossiers`), raccourcis ← → / O / J / N.

### 3.35.0 — Audit et nettoyage

- **Corrigé** : « Réinitialiser » sur la page Équipe effaçait aussi les tier lists des joueurs ; la sauvegarde de l'identité d'équipe se fait désormais en fusion (`merge`).
- **Corrigé** : notes de scrim anciennes sans identifiant (IDs DOM en double, édition/suppression de la mauvaise note).
- **Corrigé** : identifiants de notes (scrim, fiche individuelle) qui repartaient à `e1` après rechargement et entraient en collision.
- **Corrigé** : le service worker renvoyait `index.html` à la place des scripts/images hors ligne.
- **Corrigé** : plusieurs fonctions `esc` locales plantaient sur les nombres ou affichaient `0` vide → `PZ.esc` commun.
- **Pages retirées** (redirigées via `404.html`) : `plazma-perf-*` → dossier (onglet éval), `plazma-joueur` → dossier, `plazma-soloq` → Équipe, `plazma-stats` → Club.
- **Dashboard** : le panneau Roster (doublon de l'accueil/Équipe) devient un lien vers l'Effectif.
- **Outil** : `scripts/bump-version.js` met à jour VERSION, le cache du service worker et les `?v=` des assets.
- Versions 3.27 à 3.34 : mercato, fiches équipe titulaire, historique scouting, droits staff, check-in hebdo, PDI, frise des games (voir l'historique git).

### Non publié — Fiche individuelle (coaching)

- **Review individuelle → Fiche individuelle** : renommage (page, menu, accueil)
  pour le coaching individuel de chaque joueur.
- **Lien avec la fiche de performance** : bandeau live sous le sélecteur joueur
  (score moyen, compétences évaluées, objectifs perf), bouton « Reprendre les
  objectifs » et accès direct à la fiche de perf du rôle.
- **Depuis chaque fiche de perf** : bouton « Fiche individuelle (coaching) »
  qui ouvre la dernière fiche du joueur (ou en crée une).

### Non publié — Data analyse .rofl + timelines (branche `data-analyse`, en test)
- **Parseur `.rofl` complet**, partagé entre le site et ARCHI Link
  (`client/rofl.js` = `assets/rofl-browser.js`) : en plus des 11 champs
  existants, on garde maintenant le niveau et l'XP, le CS lane/jungle (dont la
  jungle ennemie), les dégâts par type, les dégâts subis et mitigés, les dégâts
  aux structures et aux objectifs, les soins et boucliers sur les alliés, le CC,
  les wards posées/détruites et les pinks, les objectifs, le temps mort, les
  multi-kills, les sorts lancés, les objets, les runes et les sorts d'invocateur.
- **Analyse** (`Rofl.derive` / `Rofl.aggregatePlayers`) : KP, part des dégâts,
  du gold et des morts de l'équipe, dégâts par gold, CS/gold/dégâts/vision par
  minute, wards par minute, % de temps mort… et **diffs vs le vis-à-vis** (gold,
  CS, dégâts, vision, niveau, XP).
- **Compte-rendu de scrim** : le tableau par game affiche KP, DMG%, Gold%,
  ±Gold/±CS vs le vis-à-vis et, quand la timeline est jointe, ±Gold et ±CS
  **à 15 min**. Nouveau bloc **Par joueur** (moyennes sur les games du scrim).
- **ARCHI Link 0.14.0 — timelines** (nouvelle option, active par défaut) : après
  la partie, uniquement hors sélection et hors partie, récupère via l'API locale
  du client League la timeline minute par minute (`game-timelines`). Le résumé
  compact (stats et diffs @10/@15/@20 vs vis-à-vis, courbe de gold d'équipe,
  objectifs datés, premiers objectifs, morts positionnées, wards par phase) est
  joint aux games de scrim (`gN_stats.tl`) et à l'historique SoloQ
  (`matches[].tl`). Le brut (`statsJson` complet, timeline complète) reste en
  local dans `archi-data/`.
- **Smurfs (ARCHI Link)** : chaque compte Riot connecté sur le PC a désormais
  son propre rang et son propre historique (`archi-data/accounts.json`). Seul le
  **compte principal** alimente l'elo, la courbe et les dernières parties
  affichés dans ARCHI. Le compte principal est celui saisi dans la configuration
  (« Compte principal »), sinon celui choisi sur ARCHI (sélecteur sur la carte
  SoloQ, joueur concerné ou admin), sinon le mieux classé des comptes vus.
  Les anciens relevés, impossibles à attribuer à un compte, ne sont plus envoyés.
- **Courbes de progression SoloQ** refaites : repères à chaque division (et
  par tier au-delà de 8 divisions), axe temporel avec dates, variation de LP
  sur la période, bulle au survol (rang, LP, date).
- **CR de scrim — vue timeline** : courbe d'écart de gold minute par minute
  (point de vue PlaZma, avance en vert / retard en rouge), objectifs placés
  dans le temps (dragons, larves, héraut, baron, tours avant 20', inhibiteurs),
  diffs @10/@15/@20 et premiers objectifs.

### 3.26.0 — Objectifs en kanban + scrims auto (ARCHI Link)
- **Objectifs du club** (accueil) transformés en **tableau kanban** à trois
  colonnes (À faire · En cours · Terminé). Les cartes se déplacent par
  glisser-déposer : le statut suit la colonne (passage en *Terminé* → 100 %,
  retour en *À faire* → 0 %). Nouveau champ **Tags** (chips colorées, couleur
  stable par libellé).
- **Import automatique des scrims** via **ARCHI Link** (option à activer sur un
  seul poste) : quand une partie personnalisée est jouée pendant un créneau de
  scrim du Planning, le replay `.rofl` est reconnu (≥ 4 joueurs du roster d'un
  même camp), rattaché au bon compte-rendu et ses stats y sont écrites
  automatiquement (champions, KDA, CS, gold, score). Dédoublonnage par
  signature de partie ; document de CR déterministe par créneau pour éviter les
  doublons entre postes. Nécessite l'accès « scrim » (édition) et « planning »
  (lecture) sur le compte ARCHI ; sinon rien n'est écrit. (ARCHI Link v0.13.0.)

### 3.11.0 — Fusion SoloQ ↔ Équipe
- Le **suivi SoloQ** (rang, courbe, parties récentes) est intégré en haut de la
  page **Équipe** ; la page SoloQ autonome est supprimée (redirection) et retirée
  de la navigation et de l'accueil — une page de moins.

### 3.10.0 — Page « Suivi SoloQ »
- Nouvelle page **SoloQ** (nav + accueil) dédiée au suivi des joueurs : une carte
  par joueur avec rang + icône d'elo, **courbe de progression** sur l'échelle
  (palier · division · LP) au fil des relevés, et **dernières parties classées**
  (icônes de champions, KDA, victoire/défaite).
- Alimentée automatiquement par le client local (collection `plazma-stats`),
  aucune saisie. Visible par tous les membres connectés.

### 3.9.0 — Visuels (rôles, elo, champions) + client en .exe
- **Icônes de rôles** (Top/Jungle/Mid/ADC/Support) sur les cartes du roster
  (accueil) et les lignes du Dashboard.
- **Icône d'elo** devant le rang SoloQ dans le Dashboard (Platine, Diamant ;
  d'autres paliers s'ajoutent en déposant `assets/icone_<palier>.png`).
- **CR de match** : le nom du champion est remplacé par son **icône** dans le
  tableau de stats de chaque game (repli sur le texte si l'image manque). Icônes
  aussi dans « Champions les plus joués » du Dashboard.
- **Client local** : build **`.exe`** (sans installer Node) via GitHub Actions
  (`Build client Windows`), chemins compatibles exe (config.json et archi-data à
  côté de l'exécutable).

### 3.8.0 — Rang SoloQ dans ARCHI (client local branché)
- Le **Dashboard** lit la collection `plazma-stats` (un doc par joueur) et affiche
  le **rang SoloQ** (tier, division, LP, winrate) + une **mini-courbe de LP** dans
  le roster, dès que le client local a envoyé les données.
- **Client local** (`client/`) : nouvelle option `push` qui envoie le rang et
  l'historique à ARCHI, authentifié avec le compte ARCHI du joueur (HTTPS, comme
  le site). Chaque joueur n'écrit que son propre document.
- **Règles Firestore** : nouvelle section `plazma-stats` — lecture par les membres
  actifs, écriture réservée au joueur concerné (ou admin). À redéployer dans la
  console Firebase.

### 3.7.0 — Remplaçant « Haito » (6e joueur)
- Nouveau poste **remplaçant** structurel (toujours présent, nom/emoji éditables) :
  **Haito**. Visible dans une section « Remplaçants » sur l'accueil, dans le roster
  du Dashboard, avec son propre champ op.gg, et dans les disponibilités du Planning.

### Client local — premier jet (client/, v0.1.0)
- Nouveau dossier `client/` : programme Windows (Node.js) qui, sans clé Riot,
  lit le **rang SoloQ** (API locale du client League), parse automatiquement les
  **replays .rofl** et tient un **historique du rang**. Ne touche pas au jeu
  (aucun risque Vanguard). Ce premier jet écrit en local (`archi-data/`) et
  n'envoie encore rien à ARCHI : but = valider les données sur un vrai PC.

### 3.6.0 — Rappels Discord, synthèse .rofl, interface & mobile
- **Rappels Discord** (Planning, bouton « Rappel ») : « Dispos à remplir » (liste
  les joueurs qui n'ont pas renseigné leurs dispos de la semaine) et « Prochaine
  session » (jour, heure, type) — un clic, publié sur Discord.
- CR de scrim : les moyennes .rofl deviennent une **synthèse compacte** (une ligne
  de puces : WR, gold, KDA, CS/min, durée, dégâts, vision) au lieu du gros bloc.
- **Vue mobile soignée** : barre de navigation défilante, tableaux de stats
  scrollables, notes et cartes joueurs réagencées, pas de débordement horizontal.

### 3.5.0 — Analyse .rofl : par joueur, champions, lane
- CR de scrim : colonne **±Gold** par joueur dans le tableau de chaque game
  (différentiel de gold sur la lane, quand la position est dans le .rofl).
- Dashboard : nouveau panneau **« Analyse des games »** (dépliable) calculé sur
  tous les CR qui ont des .rofl :
  - **Par joueur** : games, winrate, KDA, CS/min, **±Gold lane**, dégâts, vision ;
  - **Champions les plus joués** avec leur winrate.
- Association automatique des joueurs du .rofl au roster via les comptes op.gg
  (les smurfs/adversaires non reconnus sont ignorés).

### 3.4.0 — Moyennes .rofl dans le Dashboard + finitions
- Le Dashboard agrège désormais les stats **.rofl de tous les CR** dans le bloc
  Performance : **diff. de gold de fin moyenne, KDA équipe, CS/min, durée moyenne**
  (visible dès qu'au moins un `.rofl` est importé).
- CR de scrim : moyennes mieux présentées (K/D/A sur une ligne, libellés clarifiés).

### 3.3.0 — CR de scrim : import .rofl optionnel + moyennes
- **Import de replay `.rofl`** (facultatif) dans le compte rendu : glisser-déposer
  ou bouton par game. Le fichier est lu **localement dans le navigateur** (rien
  n'est envoyé), même si le patch a expiré.
- Remplit automatiquement, par game : **champions, KDA, CS, gold, dégâts, vision**
  et la **durée**, plus le **résultat V/D** et le **score** du match.
- Détection du **camp de PlaZma** via les comptes op.gg du roster (sinon choix
  Bleu/Rouge dans l'aperçu avant validation).
- Bloc **« Moyennes »** sur les games importées du CR : victoires, **diff. de gold
  de fin de partie**, KDA équipe, CS/min, durée, dégâts, vision.
- Moyennes reprises dans la publication Discord du CR.
- Limite : le `.rofl` ne contient que les stats de **fin de partie** (pas de
  timeline), donc pas de « gold @15 » ; et le format peut évoluer côté Riot, la
  lecture échoue proprement si un fichier n'est pas reconnu.

### 3.2.0 — CR de scrim : débrief libre par game
- Chaque game du compte rendu a désormais un champ **« Débrief de la game »** :
  une appréciation libre du déroulé, sans timer ni catégorie, en complément des
  erreurs et points forts. Idée proposée par le staff.
- Ces débriefs sont inclus dans la publication Discord du CR.

### 3.1.0 — Dashboard recentré, page Club unifiée, Planning ↔ CR ↔ Stats
- **Liens automatiques Planning → CR → Stats** : chaque créneau Scrim / Match
  officiel affiche l'état de son compte rendu (« Préparer le CR », « CR à remplir »,
  « CR · 2–1 »). Un clic crée le CR pré-rempli (date, adversaire) et rattaché au
  créneau ; les CR existants sont reliés automatiquement par date.
- **Dashboard** recentré sur la semaine : prochain rendez-vous, sessions avec
  état des CR, bloc Performance calculé (winrate scrims et par game, CR remplis
  sur 4 semaines, présence, erreurs récurrentes, CR manquants), résultats,
  objectifs, roster avec liens op.gg. Fin de la saisie manuelle des rangs SoloQ.
- **Club** : « Pilotage du club » et « Statistiques du club » fusionnés en une
  page à onglets (Pilotage · Chiffres), avec un bloc Sportif calculé depuis les CR.
  L'ancienne adresse `plazma-stats.html` redirige vers l'onglet Chiffres.
- **Theorycraft retiré** (remplacé par Draft sur l'accueil).

### 3.0.0 — Refonte visuelle sobre et minimaliste
- Nouveau socle visuel sur toutes les pages : neutres froids, un seul accent,
  typo IBM Plex Sans / Mono, cartes à plat avec filet fin, arrondis discrets.
- Accueil et connexion réécrits : plus de logo « forgé », bulles, étoiles,
  effet verre ni ondes au clic.
- Décor retiré : particules, étoiles, curseur lumineux, halos, dégradés,
  majuscules très espacées, emojis d'interface (restent ceux du roster et des
  embeds Discord).
- Conservées : les micro-animations des icônes au survol (déconnexion,
  Discord, idées, boutons d'action).

---

## 2.x — Refonte visuelle & administration

### 2.12.1 — Planning : menus corrigés + dates butoir
- **Correctif d'empilement** : les menus « Pré-remplir » et « … » passaient
  derrière les cartes (les cartes deviennent des contextes d'empilement à cause
  de l'animation d'entrée `.content>*`). La barre d'outils est remontée
  (`z-index`), les popovers s'affichent bien au-dessus.
- **Dates butoir** : en vue Calendrier, **clic droit sur un jour** pour ajouter
  une échéance (ex. « Fin des inscriptions à la Ouat ») ; clic sur la pastille
  pour la supprimer. Stockées dans `plazma/schedule-deadlines` (droit Planning,
  aucune règle Firestore à redéployer). Nouvelle entrée de légende « Date butoir ».

### 2.12.0 — Statistiques du club (tableau de bord chiffré)
- **Nouvelle page admin `Statistiques du club`** (`plazma-stats.html`),
  complément quantitatif du Pilotage :
  - **Communauté & audience** : abonnés par réseau (X, Insta, TikTok, YouTube,
    Twitch) + membres Discord, total agrégé et courbe d'évolution.
  - **Finances** : trésorerie, revenus/dépenses du mois, résultat net et
    « autonomie » (runway), courbe de trésorerie.
  - **Effectif & RH** : titulaires / remplaçants / staff / total, calculé
    automatiquement depuis les comptes.
  - **Suivi mensuel** : bouton « Enregistrer le relevé du mois » qui fige un
    snapshot daté → variations (▲/▼) et courbes alimentées automatiquement ;
    historique sur 12 mois.
- Saisie hybride (auto quand ARCHI a la donnée, manuelle sinon), sauvegarde
  auto et partagée entre admins (doc Firestore `plazma/club-stats`).
- Accès via un **bouton dédié** sur l'accueil (admins) + gate admin.
- ⚠️ **Règles Firestore** mises à jour (`club-stats` en admin) : à redéployer
  manuellement dans la console Firebase.

### 2.11.0 — Pilotage du club (vue hors-terrain)
- **Nouvelle page admin `Pilotage du club`** (`plazma-club.html`) : regroupe
  tout le hors-sportif en 6 domaines — Organisation, Compétition, Équipe,
  Infrastructure, Visibilité, Ressources. Chaque domaine est une checklist
  vivante d'objectifs à 3 états (à faire / en cours / atteint), avec barre de
  progression par domaine, résumé global (anneau + compteurs) et notes.
- Objectifs de départ pré-remplis (base crédible d'un club esport), éditables,
  ajoutables et supprimables. Sauvegarde automatique et partagée entre admins
  (doc Firestore `plazma/club-vision`, réservé aux administrateurs).
- Accès via un **bouton dédié** sur l'accueil (visible uniquement pour les
  admins) et gate admin dans `plazma.js`.
- ⚠️ **Règles Firestore** mises à jour (`club-vision` en admin) : à redéployer
  manuellement dans la console Firebase.

### 2.10.2 — Crayon, monogrammes, perf & nettoyage
- **Correctif accents** : `index.html` avait été ré-encodé par erreur (les
  accents s'affichaient « Ã‰quipe »). Encodage UTF-8 rétabli.
- **Icône « Nouveau »** : le « + » est remplacé par un **crayon** propre qui
  glisse en traçant un trait au survol (animation revue, plus fluide).
- **Fiches joueurs/staff** : les emojis d'avatar laissent place à un
  **monogramme** (initiales) dans la couleur du rôle — plus sobre et pro.
- **Perf accueil** : `champions.js` (Data Dragon) n'est plus chargé sur
  l'accueil (il ne servait qu'au wiki) et la barre de progression du scroll est
  throttlée en `requestAnimationFrame` (fin du layout thrashing qui faisait
  ramer la page).
- **Wiki champions retiré** : page `plazma-wiki.html`, section de recherche de
  l'accueil, carte outil et lien de navigation supprimés. L'« Encyclopédie »
  (wiki-perf) est conservée.

### 2.10.1 — Fiches accueil, animations & renommage des comptes
- **Correctif page Système** : l'icône du titre « Vue d'ensemble » n'avait pas
  de dimensions (SVG `.ib` hors bouton) et s'étirait, poussant les indicateurs
  tout en bas. Les icônes `.ib` ont désormais une taille par défaut.
- **Fiches joueurs/staff de l'accueil** revues : liseré de rôle, halo coloré et
  avatar animé au survol, flèche « Voir la fiche » qui glisse.
- **Bouton « + Nouveau »** : le « + » qui tournait est remplacé par un **stylo
  qui écrit** une ligne au survol.
- **Pastille « Synchronisé »** : animation plus riche (cœur qui respire + double
  onde verte ; anneau ambre qui tourne pendant la sauvegarde).
- **Comptes** : possibilité de **renommer** le nom affiché d'un membre depuis
  « Gérer le membre » (le pseudo de connexion reste fixe).

### 2.10.0 — Bascule thème animée & épuration
- **Bascule clair/sombre** en révélation circulaire **depuis le bouton**
  (View Transitions API), repli propre si non supporté / reduced-motion.
- Retrait des boutons **Backup**, **Export PNG** et **Import** sur toutes les
  pages (peu utiles) — barres d'outils allégées.

### 2.9.0 — Passe « de-slop » (identité visuelle)
- Suppression des marqueurs « design IA » : plus de dégradé cyan→violet,
  cartes/panneaux **sans bordure** (hiérarchie par fond + ombre), retrait du
  **glassmorphism** (topbar/cartes opaques), filets colorés de KPI enlevés.
- Typographie d'identité : **Space Grotesk** (titres) + **JetBrains Mono**
  (chiffres/timers), Manrope conservé pour le texte.
- Eyebrows en casse normale (fin du tracking majuscule générique).
- `DESIGN.md` : règles verrouillées pour ne plus re-dériver vers la moyenne.

### 2.8.0 — Données croisées : schéma scrim, cockpit & présence
- **Scrim → données structurées** : chaque erreur porte désormais une
  **gravité** (Faible/Moyenne/Haute) et un **responsable** (joueur ou équipe),
  en plus du timer et de la catégorie — base de l'analyse agrégée.
- **Dashboard « Aujourd'hui »** : panneau cockpit sobre (prochain créneau 21h,
  dispo de l'effectif, forme, adversaire, point à travailler) qui fait parler
  Planning + Scrims + Scouting entre eux.
- **Disponibilités & présence** (créneau 21h) dans le Planning : chaque joueur
  saisit ses dispos (self-service), le staff renseigne la présence réelle ;
  total collectif par jour.

### 2.7.1 — Fluidité des animations
- Barre de progression du scroll et soulignement de nav animés en
  `transform: scaleX` (au lieu de `width`) : rendu GPU, plus fluide (règle
  « transform only »).

### 2.7.0 — Planning, idées & épuration
- **Drag & drop** dans le planning : glisse un créneau d'un jour à l'autre.
- **Boîte à idées** enrichie : catégories, compteur de caractères et onglet
  « Mes idées » (historique local).
- **Page de maintenance** redessinée (logo animé, carte, cohérence visuelle).
- Retrait de la fenêtre **Paramètres** (qualité), désormais 100 % automatique.
- **Bouton de déconnexion** ajouté sur l'accueil.

### 2.6.0 — Gestion des comptes & roster
- Refonte de la page **Comptes & accès** (avatars, recherche, badges, modales) —
  corrige le bug des variables CSS `--line`/`--card`.
- **Catégories de membres** (titulaire / remplaçant / staff) façon GitHub.
- **Lien compte ↔ joueur** et **roster dynamique** (ajout/suppression de joueurs).
- Introduction du **versionnage** et du badge de version.

### 2.5.0 — Paramètres & Boîte à idées
- Fenêtre **Paramètres** (qualité visuelle low/medium/high) accessible partout.
- **Boîte à idées** + notification admin (badge non lues), boutons masqués
  selon les droits.

### 2.4.0 — Performance
- Densité d'effets **adaptative** (auto selon l'appareil), optimisations de
  rendu, allègement des animations de l'accueil.

### 2.3.0 — Animation du logo
- **Formation du logo** sur le login puis l'accueil, transition douce
  login → accueil, retour au **curseur natif**.

### 2.2.0 — Administration du site
- Page **Système** (admins) : quotas Firebase réels, activité par utilisateur,
  annonces et maintenance des modules ; suivi d'usage Firestore.

### 2.1.0 — Micro-détails de connexion
- Bouton succès, œil afficher/masquer du mot de passe, **toasts** empilés en bas
  à droite, animations des boutons déconnexion/paramètres.

### 2.0.0 — Refonte du login
- Nouvelle page de connexion : socle rond, ambiance cyan (étoiles/bulles),
  thème clair/sombre, **bouton jour/nuit** soleil/lune.

---

## 1.x — Contenu LoL & outils d'analyse

### 1.10.0 — Données de sorts pré-résolues
- `assets/spells.json` généré via GitHub Action (Data Dragon + CommunityDragon :
  dégâts et ratios).

### 1.9.0 — Theorycraft avancé
- Builds A/B comparés (objets, runes), time-to-kill, bascule Solo / Duo,
  sélection complète des runes.

### 1.8.0 — Wiki : statistiques détaillées
- Tableau comparatif des stats de base, dégâts des sorts **par rang**
  (Data Dragon / CommunityDragon), sélecteur de niveau.

### 1.7.0 — Theorycrafting LoL
- Page de theorycraft : eHP, pénétration, DPS, équilibre.

### 1.6.0 — CR Match & champions
- **CR Match** + **Review individuelle** + sélecteur de champions (Data Dragon),
  correction des écritures Firestore parasites.

### 1.5.0 — Thème clair/sombre
- Bascule light/dark, étoiles de fond visibles dans les deux modes.

### 1.4.0 — Fiches perf enrichies
- **Radar chart** sur les fiches joueur.

### 1.3.0 — Encyclopédie Staff
- Nouvelle fiche encyclopédie Staff, curseur personnalisé.

### 1.2.0 — Accueil animé
- Animations & micro-détails de l'accueil, épuration du hero.

### 1.1.0 — Wiki étoffé
- Fiches Tempo, coaching, recrutement, psychologie, Trading, Flow &
  Concentration ; build du wiki automatisé.

### 1.0.0 — Socle ARCHI
- Base de l'outil : modules Planning, Scrim (CR), Scouting, Équipe, Dashboard,
  Coach, Satisfaction, Fiches perf, et l'encyclopédie (wiki), sur
  GitHub Pages + Firebase.

---

_Note : le versionnage a été formalisé rétroactivement à partir de l'historique
Git. Les dates et le détail complet des commits restent consultables via
`git log`._
