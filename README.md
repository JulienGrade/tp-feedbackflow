# FeedbackFlow

## Présentation

FeedbackFlow est une application backend conçue pour démontrer une
modélisation NoSQL avancée avec MongoDB et le driver officiel Node.js.

Le projet met en œuvre un système réaliste de gestion de feedback pour
un produit numérique. Les utilisateurs peuvent créer, consulter,
enrichir et gérer des feedbacks, tandis que les administrateurs
disposent de capacités de modération et de gestion.

L'implémentation volontairement réalisée sans Mongoose permet d'exposer
clairement les opérations natives MongoDB et les choix de modélisation
orientés documents.

------------------------------------------------------------------------

## Objectifs du projet

Ce projet démontre :

-   Une modélisation documentaire réaliste avec MongoDB
-   L'utilisation du driver officiel mongodb (sans ORM/ODM)
-   La conception orientée agrégat
-   La gestion de données imbriquées
-   Les mises à jour partielles avec opérateurs MongoDB
-   Une architecture backend modulaire et maintenable
-   Une interface frontend structurée en modules JavaScript
-   L'utilisation de Docker pour la base de données
-   La génération de données hétérogènes via un script de seed

------------------------------------------------------------------------

## Stack technique

### Backend

-   Node.js
-   Express.js
-   MongoDB (driver officiel)
-   Docker (container MongoDB)

### Frontend

-   HTML servi par Express
-   TailwindCSS (CDN)
-   JavaScript vanilla modulaire

------------------------------------------------------------------------

## Pourquoi MongoDB ?

FeedbackFlow utilise MongoDB car :

-   Les feedbacks contiennent des métadonnées hétérogènes
-   Les structures peuvent évoluer dynamiquement
-   Les commentaires, votes et historiques sont fortement liés au
    feedback
-   Les mises à jour partielles sont fréquentes
-   Le modèle orienté document est plus naturel que la normalisation
    relationnelle dans ce contexte

------------------------------------------------------------------------

## Stratégie de modélisation

### Modèle Agrégat (Embedding)

Chaque document feedback contient :

-   Champs principaux (title, description, type, status)
-   Tags (tableau)
-   Votes (tableaux up/down)
-   Commentaires (sous-documents)
-   Historique des actions
-   Métadonnées flexibles
-   Champs personnalisés dynamiques

Ce choix permet :

-   Une lecture unique pour charger un feedback complet
-   Des écritures atomiques
-   Une cohérence forte au niveau du document
-   Une simplicité de requêtage

------------------------------------------------------------------------

## Embedding vs Référencement

### Implémentation actuelle : Embedding

Avantages :

-   Lecture en une requête
-   Écritures atomiques
-   Pas de jointure nécessaire
-   Simplicité structurelle

Inconvénients :

-   Croissance potentielle de la taille des documents
-   Tableaux volumineux si très forte activité

### Alternative : Référencement

Des exemples sont disponibles dans :

docs/examples/reference-native-driver.js\
docs/examples/reference-mongoose.js

Le référencement est préférable si :

-   Les sous-collections deviennent volumineuses
-   On souhaite paginer indépendamment les commentaires
-   Les entités doivent être partagées entre plusieurs agrégats

------------------------------------------------------------------------

## Structure du projet

    src/
      app.js
      server.js
      db/
      routes/
      controllers/
        feedback/
          handlers/
          shared/
    public/
      js/
    views/
    docs/
      examples/

### Backend

-   Contrôleurs découpés par responsabilité
-   Handlers spécialisés
-   Helpers partagés
-   Middleware d'erreurs global

### Frontend

Modules JavaScript séparés :

-   state.js
-   list.js
-   modal.js
-   filters.js
-   create.js
-   api.js

------------------------------------------------------------------------

## Installation

### 1. Lancer MongoDB avec Docker

    docker-compose up -d

### 2. Installer les dépendances

    npm install

### 3. Lancer l'application

    npm run dev

Application accessible sur :

    http://localhost:3000

------------------------------------------------------------------------

## Variables d'environnement

Variables optionnelles :

    MONGODB_URI=mongodb://localhost:27017
    MONGODB_DB=feedbackflow
    PORT=3000
    NODE_ENV=development

------------------------------------------------------------------------

## Script de Seed

Réinitialiser et peupler la base :

    npm run seed

Génère :

-   250 feedbacks
-   Métadonnées variables
-   Champs personnalisés hétérogènes
-   Répartition réaliste des statuts
-   Votes simulés
-   Commentaires aléatoires
-   Historique d'actions cohérent

------------------------------------------------------------------------

## Index MongoDB

Création des index :

    npm run indexes

Index définis :

-   Index texte (title, description)
-   Index sur status
-   Index sur type
-   Index sur createdAt

------------------------------------------------------------------------

## Gestion des rôles

Les rôles sont simulés via en-têtes HTTP :

-   x-user-id
-   x-role (user \| admin)

L'interface propose un bouton permettant de basculer entre les rôles.

------------------------------------------------------------------------

## Endpoints API

### Feedback

-   GET /api/feedbacks
-   GET /api/feedbacks/:id
-   POST /api/feedbacks
-   PATCH /api/feedbacks/:id
-   DELETE /api/feedbacks/:id

### Interactions

-   POST /api/feedbacks/:id/comments
-   DELETE /api/feedbacks/:id/comments/:commentId
-   POST /api/feedbacks/:id/votes/up
-   POST /api/feedbacks/:id/votes/down
-   POST /api/feedbacks/:id/tags
-   DELETE /api/feedbacks/:id/tags/:tag
-   PATCH /api/feedbacks/:id/status

------------------------------------------------------------------------

## Opérations MongoDB utilisées

-   insertOne
-   find
-   findOne
-   findOneAndUpdate
-   deleteOne
-   countDocuments

### Opérateurs utilisés

-   \$set
-   \$push
-   \$addToSet
-   \$pull
-   \$inc
-   \$text

------------------------------------------------------------------------

## Décisions d'architecture

-   Pas d'abstraction ODM pour conserver le contrôle total
-   Usage explicite des opérateurs MongoDB
-   Séparation stricte des responsabilités
-   Middleware global de gestion d'erreurs
-   Refactorisation modulaire backend et frontend
-   Interface pensée comme un outil métier

------------------------------------------------------------------------

## Considérations production

Pour un déploiement réel :

-   Ajouter une authentification robuste
-   Ajouter une validation stricte des requêtes (Joi, Zod)
-   Ajouter du rate limiting
-   Ajouter un logger structuré (Pino)
-   Activer l'authentification MongoDB
-   Mettre en place un monitoring
-   Implémenter une pagination avancée pour les tableaux volumineux

------------------------------------------------------------------------

## Quand mongoose est recommandé ? 

- Quand on a de nombreux documents dans lesquels on doit mettre en place de nombreuses références
- Quand tu veux standardiser, sécuriser et industrialiser une grosse base de code.

Avec le driver, si tu oublies une validation, tu peux insérer n’importe quoi.
Avec Mongoose, tu peux imposer required, minLength, enums, types, etc. de manière centralisée.

Casting automatique des types
Exemple classique : ObjectId géré automatiquement, dates converties, etc.
En driver natif, tu dois être explicite partout (ce qui est très bien, mais plus verbeux).

Hooks (middleware) au niveau modèle
pre('save'), pre('findOneAndUpdate'), etc.
Pratique pour : audit, updatedAt, normalisation de tags, logs, etc.
Sans Mongoose, tu dois appliquer ces règles manuellement dans tes handlers/services (ce que tu fais déjà).

Populate “simple” pour les références
Ça ne fait pas de vraie jointure magique (MongoDB fait un $lookup au final), mais ça standardise le pattern.

Plugins / patterns réutilisables
Soft delete, pagination, validation, optimistic concurrency, etc.
