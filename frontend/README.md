
Il est conçu pour être lu par un nouveau développeur (ou par vous dans 6 mois) et contient tout ce qu’il faut pour comprendre, installer et lancer le projet.

---

```markdown
# Finance App - Gestion financière personnelle

## 📖 Description

Finance App est une application web complète de gestion financière personnelle.  
Elle permet aux utilisateurs de :

- 📊 **Suivre leurs dépenses et revenus** (CRUD complet)
- 🎯 **Définir des objectifs d’épargne** et suivre leur progression
- 📈 **Visualiser leur situation financière** avec des graphiques interactifs
- 🔐 **Gérer leur compte** (profil, mot de passe)

## 🛠️ Technologies utilisées

### Backend
| Technologie | Version | Rôle |
|-------------|---------|------|
| **Python** | 3.11+ | Langage principal |
| **Flask** | 2.3.3 | Framework web |
| **SQLAlchemy** | 2.0.19 | ORM pour MySQL |
| **JWT** | 2.8.0 | Authentification |
| **bcrypt** | 4.0.1 | Hachage des mots de passe |
| **Marshmallow** | 3.20.1 | Validation des données |

### Frontend
| Technologie | Rôle |
|-------------|------|
| **HTML5 / CSS3 / JavaScript** | Structure, style, interactivité |
| **Tailwind CSS** | Framework CSS utilitaire |
| **Chart.js** | Graphiques (courbe, camembert) |
| **Font Awesome** | Icônes vectorielles |

### Base de données
| Technologie | Rôle |
|-------------|------|
| **MySQL** (WampServer) | Base de données relationnelle |
| **SQLAlchemy** | ORM et connexion |

## 📁 Structure du projet

```

Projet_finance/
├── backend/
│   ├── app.py                 # Point d'entrée Flask
│   ├── config.py              # Configuration (DB, JWT)
│   ├── core/
│   │   ├── database.py        # Connexion MySQL
│   │   └── security.py        # Hachage, JWT, génération ID
│   ├── models/                # Modèles SQLAlchemy
│   ├── routes/                # Endpoints API
│   ├── schemas/               # Validation Marshmallow
│   ├── middleware/            # Authentification, logs
│   ├── utils/                 # Utilitaires
│   └── requirements.txt       # Dépendances Python
│
└── frontend/
├── index.html             # Dashboard
├── login.html             # Connexion
├── register.html          # Inscription
├── profile.html           # Profil utilisateur
├── expenses.html          # Gestion des dépenses
├── income.html            # Gestion des revenus
├── savings.html           # Gestion de l'épargne
├── css/
│   └── style.css          # Styles personnalisés
├── js/
│   ├── api/               # Appels API (client.js)
│   ├── modules/           # Modules par fonctionnalité
│   ├── utils/             # Utilitaires (storage, formatters, validators)
│   └── app.js             # Point d'entrée
└── webfonts/              # Polices Font Awesome

```

## 🚀 Installation et démarrage

### Prérequis

- **Python 3.11** ou supérieur ([Télécharger](https://www.python.org/downloads/))
- **MySQL** (WampServer, XAMPP, ou installation directe)
- **Git** (optionnel, pour cloner le projet)

### 1. Cloner le projet (ou télécharger)

```bash
git clone https://github.com/votre-compte/FinanceApp.git
cd FinanceApp
```

2. Configurer la base de données

1. Démarrer WampServer (ou votre serveur MySQL)
2. Ouvrir phpMyAdmin (http://localhost/phpmyadmin)
3. Créer la base de données en exécutant le script SQL fourni (database/schema.sql)
4. Créer un utilisateur dédié pour l’API :

```sql
CREATE USER 'app_finance_api'@'localhost' IDENTIFIED BY 'VotreMotDePasse';
GRANT SELECT, INSERT, UPDATE, DELETE ON app_finance_db.* TO 'app_finance_api'@'localhost';
FLUSH PRIVILEGES;
```

3. Configurer le backend

```bash
cd backend

# Créer un environnement virtuel
python -m venv venv

# Activer l'environnement (Windows Git Bash)
source venv/Scripts/activate

# Installer les dépendances
pip install -r requirements.txt

# Copier le fichier de configuration
cp .env.example .env

# Modifier .env avec vos identifiants
#   DB_PASSWORD=VotreMotDePasse
#   JWT_SECRET_KEY=UneCleSecreteLongueEtAleatoire

# Lancer le serveur
python app.py
```

Le backend est accessible sur http://127.0.0.1:5000

4. Configurer le frontend

1. Copier le dossier frontend dans C:\wamp64\www\Projet_finance\
2. Copier Font Awesome local (ou utiliser le CDN)
3. Ouvrir http://localhost/Projet_finance/frontend/login.html

📡 Endpoints API principaux

Méthode      Endpoint          Description                Auth
POST      /api/auth/register          Inscription           ❌
POST      /api/auth/login             Connexion             ❌
GET      /api/me Profil               utilisateur           ✅
PUT      /api/me                      Modifier profil       ✅
PUT      /api/me/password             Changer mot de passe  ✅
POST      /api/expenses              Ajouter une dépense    ✅
GET      /api/expenses                Lister les dépenses   ✅
PUT     /api/expenses/{id}            Modifier une dépense  ✅
DELETE  /api/expenses/{id}            Supprimer une dépense ✅
POST    /api/income                   Ajouter un revenu     ✅
GET     /api/income                 Lister les revenus      ✅
PUT    /api/income/{id}             Modifier un revenu      ✅
DELETE /api/income/{id}             Supprimer un revenu     ✅
POST  /api/savings/goals            Créer un objectif       ✅
GET   /api/savings/goals            Lister les objectifs    ✅
POST /api/savings/transactions      Ajouter un versement    ✅
GET     /api/dashboard              KPI tableau de bord     ✅

🧪 Tests avec Postman

1. Importer la collection Postman (fichier FinanceApp.postman_collection.json)
2. Configurer l’environnement :
   · baseUrl = http://127.0.0.1:5000/api
3. Tester dans l’ordre : Register → Login → Expenses → Income → Savings

📝 Tests utilisateur (navigateur)

Page  -> URL   -> Actions
Inscription -> http://localhost/Projet_finance/frontend/register.html - Créer un compte
Connexion  -> http://localhost/Projet_finance/frontend/login.html -> Se connecter
Dashboard -> http://localhost/Projet_finance/frontend/index.html -> Voir les KPI et graphiques
Dépenses -> http://localhost/Projet_finance/frontend/expenses.html -> Ajouter/modifier/supprimer
Revenus  -> http://localhost/Projet_finance/frontend/income.html -> Ajouter/modifier/supprimer
Épargne -> http://localhost/Projet_finance/frontend/savings.html -> Objectifs + versements
Profil -> http://localhost/Projet_finance/frontend/profile.html -> Modifier ses infos

🐛 Dépannage

Problème                              Solution
Chart is not defined ->  Vérifier que Chart.js est chargé (CDN ou fichier local)
[object Object] dans les notifications -> Vérifier client.js et notifications.js
401 Unauthorized   ->                     Token expiré → refaire un login
404 Not Found    ->                    Vérifier que le backend tourne (python app.py)
Les graphiques sont vides   ->    Ajouter des dépenses/revenus sur plusieurs mois

🤝 Contribution (pour la V2)

Les contributions sont les bienvenues pour la version 2 !

Fonctionnalités prévues pour la V2

Fonctionnalité            Description                                     Difficulté
Import CSV               Importer des relevés bancaires                     Moyenne
Préférences utilisateur    Devise, thème, notifications                     Faible
Notifications email        Alertes de budget, rappels                       Moyenne
Export PDF/CSV               Exporter les données                           Faible
Amélioration des graphiques  Plus d’options Chart.js                        Faible

Comment contribuer

1. Forker le projet
2. Créer une branche (git checkout -b feature/ma-fonctionnalite)
3. Committer (git commit -m 'Ajout de ma fonctionnalité')
4. Pousser (git push origin feature/ma-fonctionnalite)
5. Ouvrir une Pull Request

📄 Licence

Ce projet est sous licence MIT. Voir le fichier LICENSE pour plus d’informations.

👤 Auteur

[Votre nom] - [votre-email@example.com]

🙏 Remerciements

· Flask
· SQLAlchemy
· Tailwind CSS
· Chart.js
· Font Awesome

---

Dernière mise à jour : 18 mai 2026
Version : 1.0
Statut : Production-ready pour V1

```

---

# ✅ CE QUE CE FICHIER CONTIENT

| Section | Utilité pour un nouveau développeur |
|---------|-------------------------------------|
| **Description** | Comprendre le but de l’application |
| **Technologies** | Savoir ce qui est utilisé |
| **Structure du projet** | S’y retrouver dans les dossiers |
| **Installation** | Démarrer sans aide |
| **Endpoints API** | Tester avec Postman |
| **Tests** | Vérifier le fonctionnement |
| **Dépannage** | Résoudre les erreurs courantes |
| **Contribution V2** | Participer au projet |

---

ce fichier dans `README.md` à la racine de votre projet. 