# ARCHI — Feuille de route

Plateforme d'organisation de PlaZma Esport (League of Legends).
Site statique (GitHub Pages) + Firebase Firestore pour la synchro.
Document de suivi des améliorations et idées à venir.

---

## 🔴 Priorité 1 — Sécurité des données ✅ (implémentée)
Remplacement du mot de passe unique (`plazma2026`) par de vrais comptes.

- [x] **Authentification Firebase** (e-mail/mot de passe) — `login.html`.
- [x] **Comptes, rôles et accès par compartiment** — page `plazma-admin.html`
      (créer un compte, choisir les modules accessibles, admin/membre, désactiver).
- [x] **Règles de sécurité Firestore** (`firestore.rules`) : lecture/écriture
      réservées aux comptes ayant l'accès au module.
- [x] Exception : **création** publique conservée sur `plazma-satisfaction`
      (questionnaire joueur), lecture des réponses réservée au staff.
- [ ] **À faire côté Firebase (console)** : activer Auth e-mail, déployer les
      règles, créer le 1er admin — voir [`SECURITE.md`](SECURITE.md).
- [ ] Suppression complète d'un compte de connexion (Auth) : nécessite la console
      ou un petit backend (Admin SDK). Le retrait d'accès est déjà géré côté app.

## 🟢 Priorité 2 — Gros gains fonctionnels
- [x] **Intégration Discord (webhook)** : module partagé `PZ.discord` (config
      multi-salons dans `plazma/config`, aperçu + confirmation avant envoi).
      - [x] CR de scrim → embed écrit (résultat, erreurs time-codées, axes).
      - [x] Planning (programme de la semaine) et Scouting (synthèse adverse) :
            réutiliser `PZ.discord.publish({channel, embed})`.
- [x] **Dashboard = centre de commande** : agréger les autres pages (prochains
      créneaux du Planning, dernier CR de scrim, dernière fiche de scouting,
      prochain match).
- [x] **Boucle Scrim → stats** : un CR de scrim alimente automatiquement le
      W/L et l'ELO du Dashboard (fin de la double saisie).

## 🟣 Priorité 3 — Confort & finitions
- [x] Glisser-déposer **tactile** (appui long, toutes les pages) (tier list Équipe + scouting) — le DnD natif
      HTML5 ne marche pas sur mobile.
- [x] **Satisfaction dans le temps** : courbe d'évolution note/ambiance/motivation
      sur plusieurs questionnaires (au lieu d'un instantané).
- [x] **Timestamps VOD** dans le CR de scrim (lier chaque erreur à un lien horodaté).
- [x] **Persistance hors-ligne Firestore** (`enablePersistence`).
- [ ] Scripts Firebase en `defer` : demande de réécrire l'initialisation des pages
      (elles utilisent `PZ` immédiatement) — reporté.
- [x] **Ordre de draft guidé** dans le simulateur de scénarios (B1→R1→R2… avec
      surlignage du tour).
- [x] **Multisearch OP.GG** : choix du serveur par fiche, liens de profil `Pseudo-TAG`.

## 📱 Mobile & suivi (v3.27)
- [x] **PWA** : ARCHI s'installe sur l'écran d'accueil (manifest + service worker),
      menu burger, bandeau hors-ligne, champs sans zoom iOS.
- [x] **Export PDF** (Scouting, CR de scrim, Suivi joueur) via l'impression du navigateur.
- [x] **Suivi joueur** (`plazma-joueur.html`, fusionné dans le dossier joueur en 3.35.0) : SoloQ, notes de review, erreurs de
      scrim, ressenti et chronologie sur 30 j / 90 j / 1 an.

## 🏆 Saison 2027 (v3.28, branche `claude/saison-2027`)
- [x] **Dossier joueur** (`plazma-dossier.html`) : remplace les 5 fiches de perf et le suivi
      joueur. Synthèse, évaluation (grille de perf, données conservées), objectifs, journal
      de travail du joueur, mot du staff, notes privées staff, bien-être (staff habilité),
      chronologie. Chaque joueur voit son propre dossier (compte relié à son poste).
- [x] **Espace tactique** (`plazma-tactique.html`) : minimap partagée en temps réel, pions
      (roster + champions), wards avec vision, dessin, flèches, zones, textes, gomme,
      pointeur laser, étapes animées, calques, verrouillage staff, export PNG.
- [ ] Notifications (rappels scrim, questionnaire, nouveau CR) : nécessite Firebase Cloud
      Messaging + une petite fonction serveur.
- [ ] Vue mobile dédiée des CR de scrim (lecture) + lien depuis la notification.
- [x] ARCHI Link : timeline du scrim dans le CR (onglet « Carte & frise » : morts sur la minimap + frise), lane @15, état et mise à jour auto du client.

## 🔵 Pour passer un cap (nécessite un petit backend serverless)
- [ ] **API Riot** via proxy (Cloudflare Worker / Vercel, gratuit) : rangs SoloQ
      du roster, historique de matchs, détection de partie en cours — automatisés.
      L'hébergement des pages reste sur GitHub Pages.

---

## 💡 Idées de nouvelles pages

### Compétition
- **Playbook / Compositions** — bibliothèque de nos compos type (drafts) avec win
  condition, qui joue quoi, notes. Complète le simulateur de draft du Scouting.
- **Calendrier compétitif & résultats** — saison des matchs officiels/tournois,
  adversaires (liens vers les fiches de scouting), résultats, classement.
  Distinct du Planning (qui est l'entraînement hebdo).
- **Répertoire adversaires / ligue** — annuaire des équipes de la ligue avec accès
  rapide à leur fiche de scouting et l'historique des confrontations.

### Développement joueur
- **Suivi & objectifs individuels** — objectifs par joueur suivis dans le temps
  (progression %, dates de review), au-delà de la fiche perf ponctuelle.
- **Tracker SoloQ** — évolution du rang/LP et stats champion par joueur (manuel ou
  via API Riot).
- **Bibliothèque VOD / reviews** — liens de reviews (scrims, officiels, soloq) avec
  timestamps, tags et notes. Centralise le film study.

### Pilotage / staff
- **Bilan hebdo automatique** — rapport agrégé (scrims joués, W/L, satisfaction,
  objectifs) exportable / publiable sur Discord.
- **Check-in quotidien** — pouls quotidien joueur (humeur / énergie / dispo), plus
  léger que le questionnaire satisfaction ; vue coach.
- **Journal de coaching** — timeline des décisions, notes de session, points clés.

---

_Généré et maintenu au fil des échanges. Coche les cases au fur et à mesure._
