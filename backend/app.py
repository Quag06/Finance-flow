# ===================================================================
# app.py - Point d'entrée principal de l'application Flask
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Initialiser et configurer l'application Flask.
#       C'est le fichier à exécuter pour démarrer le backend.
# ===================================================================
# EXPLICATION  :
#   Flask est un framework web. Il écoute sur un port (ex: 5000)
#   et attend des requêtes HTTP (GET, POST, etc.).
#   Chaque requête est dirigée vers une "route" (ex: /api/register).
#
#   Ce fichier "app.py" est le point d'entrée.
#   On l'exécute avec : python app.py
# ===================================================================

import os
from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from routes.users import users_bp
from routes.expenses import expenses_bp
from models.expense import Expense
from routes.income import income_bp
from models.income import Income
from routes.savings import savings_bp
from models.savings_goal import SavingsGoal
from models.savings_transaction import SavingsTransaction
from routes.dashboard import dashboard_bp

# Ajouter pour la V2
from routes.preferences import preferences_bp
from routes.imports import imports_bp
from routes.exports import exports_bp


# Ajouter pour la V3
from routes.investments import investments_bp
from routes.notifications import notifications_bp
# ==============================================================
# 1. IMPORTATION DES EXTENSIONS ET BLUEPRINTS
# ==============================================================
# On importe les extensions après avoir défini l'app
# ==============================================================

# Notre configuration (depuis config.py)
from config import Config

# L'objet db (SQLAlchemy) défini dans core/database.py
from core.database import db

# Les blueprints (regroupements de routes)
from routes.auth import auth_bp

# ==============================================================
# 2. CRÉATION DE L'APPLICATION FLASK
# ==============================================================
# Flask(__name__) : crée une instance Flask
#   __name__ est le nom du module (ici '__main__' si exécution directe)
# ==============================================================
app = Flask(__name__)

# ==============================================================
# 3. CHARGEMENT DE LA CONFIGURATION
# ==============================================================
# app.config.from_object() : charge la configuration depuis une classe
# Les attributs de Config deviennent des variables Flask
# Exemple : app.config['SQLALCHEMY_DATABASE_URI']
# ==============================================================
app.config.from_object(Config)

# ==============================================================
# 4. INITIALISATION DES EXTENSIONS
# ==============================================================

# ----------------------------------------------------------
# 4.1 SQLAlchemy (base de données)
# ----------------------------------------------------------
# db.init_app(app) : lie l'objet db à l'application Flask
# Cela permet à SQLAlchemy de connaître la configuration
# ----------------------------------------------------------
db.init_app(app)

# ----------------------------------------------------------
# 4.2 CORS (Cross-Origin Resource Sharing)
# ----------------------------------------------------------
# CORS permet au frontend (ex: http://localhost:3000) d'appeler l'API
# Sans CORS, le navigateur bloquerait les requêtes (erreur CORS)
# ----------------------------------------------------------
CORS(app, origins=Config.CORS_ORIGINS)

# ==============================================================
# 5. CRÉATION DES TABLES (une seule fois)
# ==============================================================
# create_all() crée les tables dans la base si elles n'existent pas
# Utile pour les premières installations
# À désactiver en production après la première exécution
# ==============================================================
with app.app_context():
    db.create_all()
    print("✅ Base de données synchronisée")

# ==============================================================
# 6. ENREGISTREMENT DES BLUEPRINTS (ROUTES)
# ==============================================================
# Chaque blueprint est enregistré avec son URL prefix
# Exemple : auth_bp est accessible sous /api/auth/register
# ==============================================================

# Blueprint d'authentification
app.register_blueprint(auth_bp)

app.register_blueprint(users_bp)

app.register_blueprint(expenses_bp)

app.register_blueprint(income_bp)

app.register_blueprint(savings_bp)

app.register_blueprint(dashboard_bp)

# Ajouter pour la V2

app.register_blueprint(preferences_bp)

app.register_blueprint(imports_bp)

app.register_blueprint(exports_bp)

# Ajouter pour la V3

app.register_blueprint(investments_bp)

app.register_blueprint(notifications_bp)

# ----------------------------------------------------------
# Blueprints à venir (dans les prochaines sessions)
# ----------------------------------------------------------
# from routes.users import users_bp
# from routes.expenses import expenses_bp
# from routes.savings import savings_bp
# from routes.investments import investments_bp
# from routes.dashboard import dashboard_bp
# 
# app.register_blueprint(users_bp, url_prefix='/api/users')
# app.register_blueprint(expenses_bp, url_prefix='/api/expenses')
# app.register_blueprint(savings_bp, url_prefix='/api/savings')
# app.register_blueprint(investments_bp, url_prefix='/api/investments')
# app.register_blueprint(dashboard_bp, url_prefix='/api/dashboard')

# ==============================================================
# 7. ROUTE D'ACCUEIL (vérification que l'API fonctionne)
# ==============================================================
# Une route simple pour tester si le backend est vivant
# Utile pour les health checks (monitoring)
# ==============================================================

@app.route('/api/health', methods=['GET'])
def health_check():
    """
    Route de vérification de l'état de l'API.
    Retourne un JSON indiquant que l'API fonctionne.
    """
    return jsonify({
        'status': 'ok',
        'message': 'API Finance - Version 1.0',
        'environnement': app.config['FLASK_ENV']
    }), 200


# ==============================================================
# 8. GESTIONNAIRES D'ERREURS GLOBALES
# ==============================================================
# Ces fonctions capturent les erreurs et retournent du JSON propre
# (au lieu de la page HTML d'erreur par défaut de Flask)
# ==============================================================

# ----------------------------------------------------------
# 8.1 Erreur 404 : Page non trouvée
# ----------------------------------------------------------
@app.errorhandler(404)
def not_found(error):
    """
    Capture les erreurs 404 (route inexistante).
    Retourne un JSON avec le message d'erreur.
    """
    return jsonify({
        'error': 'Route non trouvée',
        'message': 'L\'URL demandée n\'existe pas'
    }), 404


# ----------------------------------------------------------
# 8.2 Erreur 500 : Erreur interne du serveur
# ----------------------------------------------------------
@app.errorhandler(500)
def internal_error(error):
    """
    Capture les erreurs 500 (erreur interne).
    En production, ne pas afficher les détails de l'erreur.
    """
    # En développement, on peut afficher plus de détails
    if app.config['DEBUG']:
        return jsonify({
            'error': 'Erreur interne',
            'message': str(error)
        }), 500
    else:
        # En production, message générique (sécurité)
        return jsonify({
            'error': 'Erreur interne',
            'message': 'Une erreur est survenue. Veuillez réessayer plus tard.'
        }), 500


# ----------------------------------------------------------
# 8.3 Erreur 401 : Non autorisé (gérée par le middleware)
# ----------------------------------------------------------
@app.errorhandler(401)
def unauthorized(error):
    """
    Capture les erreurs 401 (authentification requise).
    """
    return jsonify({
        'error': 'Non autorisé',
        'message': 'Authentification requise pour accéder à cette ressource'
    }), 401


# ----------------------------------------------------------
# 8.4 Erreur 403 : Interdit (accès refusé)
# ----------------------------------------------------------
@app.errorhandler(403)
def forbidden(error):
    """
    Capture les erreurs 403 (accès refusé).
    """
    return jsonify({
        'error': 'Accès refusé',
        'message': 'Vous n\'avez pas les droits pour accéder à cette ressource'
    }), 403


# ----------------------------------------------------------
# 8.5 Erreur 400 : Mauvaise requête
# ----------------------------------------------------------
@app.errorhandler(400)
def bad_request(error):
    """
    Capture les erreurs 400 (requête mal formée).
    """
    return jsonify({
        'error': 'Requête invalide',
        'message': 'Les données envoyées ne sont pas valides'
    }), 400


# ----------------------------------------------------------
# 8.6 Gestionnaire d'erreurs HTTP générique
# ----------------------------------------------------------
@app.errorhandler(HTTPException)
def handle_http_exception(error):
    """
    Capture toutes les erreurs HTTP non spécifiquement gérées.
    Retourne un JSON avec le code et la description.
    """
    return jsonify({
        'error': error.name,
        'message': error.description
    }), error.code


# ==============================================================
# 9. POINT D'ENTRÉE POUR LE DÉMARRAGE
# ==============================================================
# C'est ce bloc qui est exécuté quand on lance :
#   python app.py
# ==============================================================

if __name__ == '__main__':
    # ==========================================================
    # Afficher les informations de démarrage
    # ==========================================================
    print("=" * 60)
    print("🚀 DÉMARRAGE DE L'API FINANCE")
    print("=" * 60)
    print(f"📁 Base de données : {app.config['SQLALCHEMY_DATABASE_URI']}")
    print(f"🌍 Environnement  : {app.config['FLASK_ENV']}")
    print(f"🐛 Debug mode      : {app.config['DEBUG']}")
    print("=" * 60)
    print("📍 Routes disponibles :")
    print("   POST   /api/auth/register  - Inscription")
    print("   POST   /api/auth/login     - Connexion")
    print("   POST   /api/auth/logout    - Déconnexion")
    print("   GET    /api/auth/verify    - Vérification token")
    print("   GET    /api/health         - Vérification API")
    print("=" * 60)
    print("⏳ Démarrage du serveur...")
    print("=" * 60)
    
    # ==========================================================
    # LANCEMENT DU SERVEUR
    # ==========================================================
    # host='0.0.0.0' : écoute sur toutes les interfaces réseau
    #                   (permet d'accéder depuis d'autres machines sur le réseau)
    # port=5000 : port par défaut de Flask
    # debug=app.config['DEBUG'] : mode debug (rechargement automatique)
    # ==========================================================
    app.run(
        host='0.0.0.0',
        port=5000,
        debug=app.config['DEBUG']
    )

# ===================================================================
# NOTES DE SÉCURITÉ
# ===================================================================
# 1. En production, désactiver DEBUG (Debug=False)
# 2. Ne jamais commiter le fichier .env
# 3. En production, changer la clé JWT_SECRET_KEY
# 4. En production, spécifier CORS_ORIGINS (pas '*')
# ===================================================================

# ===================================================================
# FIN DE app.py
# ===================================================================