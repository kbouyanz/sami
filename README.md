# NOVA — Boutique gaming

Boutique complète en HTML, CSS, JavaScript et Node.js sans dépendances externes.

## Fonctionnalités

- Catalogue chargé depuis le serveur
- Recherche et filtres par catégorie
- Session panier persistante pendant la navigation
- Quantités et contrôle des stocks côté backend
- Création de commandes persistante dans `data/orders.json`
- Mise à jour automatique du stock

## Démarrage local

```powershell
node server.js
```

Puis ouvrir `http://localhost:3000`.

## API

- `GET /api/health` — état du serveur
- `GET /api/products` — liste des produits
- `GET /api/cart` — panier de la session
- `POST /api/cart` — ajouter un produit
- `PUT /api/cart` — modifier une quantité
- `DELETE /api/cart` — vider le panier
- `POST /api/checkout` — confirmer une commande

Toutes les routes panier utilisent l'en-tête `X-Session-Id`.

## Déploiement gratuit

Node.js peut être déployé gratuitement sur Render. Définir la commande de build comme vide ou `npm install`, puis la commande de démarrage `npm start`. Le port est fourni automatiquement via la variable `PORT`.

## Site déployé

- URL publique : https://nova-boutique-tqw4.onrender.com
- Dépôt GitHub : https://github.com/kbouyanz/sami
- Backend testé : `/api/health`
- Catalogue testé : 8 produits
- Panier testé : ajout et calcul du total

Le service Render gratuit peut redémarrer après une période d'inactivité et les fichiers JSON peuvent être réinitialisés lors d'un redémarrage. Pour conserver durablement les produits, commandes et stocks, connecter une base PostgreSQL.
