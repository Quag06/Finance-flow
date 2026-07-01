# ===================================================================
# config.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Centraliser toute la configuration de l'application Flask.
#       Les valeurs sensibles sont lues depuis le fichier .env
#       (qui n'est JAMAIS commité sur GitHub).
# ===================================================================
# EXPLICATION  :
#   La configuration est un ensemble de variables (comme des réglages)
#   qui contrôlent le comportement de l'application.
#   Exemples :
#     - Adresse de la base de données
#     - Clé secrète pour les tokens JWT
#     - Mode debug (afficher les erreurs ou non)
# ===================================================================

import os
from pathlib import Path
from dotenv import load_dotenv

# ==============================================================
# 0. VÉRIFIER QUE .env EXISTE (sinon, erreur claire)
# ==============================================================
env_file = Path('.env')
if not env_file.exists():
    print("=" * 70)
    print("❌ ERREUR : Fichier .env manquant")
    print("=" * 70)
    print("Le fichier .env contient les secrets (mots de passe, clés).")
    print("Il est IGNORÉ par git pour des raisons de sécurité.")
    print("\n👉 Créez-le à partir du modèle :")
    print("   Windows : copy .env.example .env")
    print("   Linux   : cp .env.example .env")
    print("\n👉 Ensuite, ouvrez .env et remplissez les valeurs (DB_PASSWORD, JWT_SECRET_KEY).")
    print("=" * 70)
    raise FileNotFoundError(
        "Fichier .env manquant. Copiez .env.example vers .env et remplissez les secrets."
    )


# --------------------------------------------------------------
# 1. CHARGER LES VARIABLES D'ENVIRONNEMENT DEPUIS .env
# --------------------------------------------------------------
# load_dotenv() : fonction qui lit le fichier .env et crée
#                 des variables d'environnement (os.getenv)
# --------------------------------------------------------------
load_dotenv()


class Config:
    """
    Classe de configuration principale.
    Toutes les variables sont des attributs de cette classe.
    
    Pourquoi une classe ?
        - Organisation : toutes les configs sont regroupées
        - Héritage possible (config de prod qui hérite de config de base)
        - Flask attend un objet avec des attributs en majuscules
    """
    
    # ==========================================================
    # 1. CONFIGURATION DE LA BASE DE DONNÉES (MySQL)
    # ==========================================================
    
    # ----------------------------------------------------------
    # SQLALCHEMY_DATABASE_URI : chaîne de connexion à MySQL
    # Format : mysql+mysqlconnector://user:password@host/database
    # ----------------------------------------------------------
    # Exemple complet :
    #   mysql+mysqlconnector://app_finance_api:MonMdp@localhost/app_finance_db
    # ----------------------------------------------------------
    # Pourquoi mysql+mysqlconnector ?
    #   - mysql : protocole MySQL
    #   - mysqlconnector : driver Python officiel (plus stable)
    # ----------------------------------------------------------
    SQLALCHEMY_DATABASE_URI = (
        f"mysql+mysqlconnector://"
        f"{os.getenv('DB_USER')}:{os.getenv('DB_PASSWORD')}"
        f"@{os.getenv('DB_HOST')}/{os.getenv('DB_NAME')}"
    )
    
    # ----------------------------------------------------------
    # SQLALCHEMY_TRACK_MODIFICATIONS : désactive le suivi des modifs
    # Valeur : False (recommandé pour les performances)
    # Pourquoi ? Chaque modification d'objet SQLAlchemy serait traquée
    #           inutilement si on met True. On économise de la RAM.
    # ----------------------------------------------------------
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # ----------------------------------------------------------
    # SQLALCHEMY_ENGINE_OPTIONS : paramètres avancés de connexion
    # ----------------------------------------------------------
    # pool_size : nombre de connexions simultanées à garder ouvertes
    #             10 est un bon compromis pour un petit projet
    # pool_recycle : temps max (en secondes) avant recyclage connexion
    #                3600 = 1 heure (évite les connexions mortes)
    # ----------------------------------------------------------
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_pre_ping':True
    }
    
    # ==========================================================
    # 2. CONFIGURATION JWT (JSON Web Tokens)
    # ==========================================================
    
    # ----------------------------------------------------------
    # JWT_SECRET_KEY : clé secrète pour signer les tokens
    # ⚠️ NE JAMAIS PARTAGER CETTE CLÉ ⚠️
    # Si un hacker l'obtient, il peut créer des faux tokens
    # ----------------------------------------------------------
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY')
    
    # ----------------------------------------------------------
    # Vérification : si la clé n'est pas définie, on lève une erreur
    # Pourquoi ? Une application sans clé JWT ne peut pas fonctionner
    #           Il vaut mieux échouer explicitement que de continuer
    # ----------------------------------------------------------
    if not JWT_SECRET_KEY:
        raise ValueError(
            " JWT_SECRET_KEY non définie dans le fichier .env\n"
            "Générez une clé et ajoutez-la dans .env :\n"
            "JWT_SECRET_KEY=votre_clé_secrète"
        )
    
    # ----------------------------------------------------------
    # JWT_EXPIRATION_SECONDS : durée de vie d'un token (en secondes)
    # 3600 secondes = 1 heure
    # Valeur par défaut si non définie dans .env : 3600
    # ----------------------------------------------------------
    JWT_EXPIRATION_SECONDS = int(os.getenv('JWT_EXPIRATION_SECONDS', 3600))
    
    # ----------------------------------------------------------
    # JWT_ALGORITHM : algorithme de signature
    # HS256 = HMAC-SHA256 (standard, sécurisé, rapide)
    # ----------------------------------------------------------
    JWT_ALGORITHM = 'HS256'
    
    # ==========================================================
    # 3. CONFIGURATION FLASK (environnement)
    # ==========================================================
    
    # ----------------------------------------------------------
    # FLASK_ENV : environnement d'exécution
    # Valeurs possibles :
    #   - 'development' : mode développement (erreurs détaillées)
    #   - 'production'  : mode production (erreurs cachées)
    # ----------------------------------------------------------
    FLASK_ENV = os.getenv('FLASK_ENV', 'development')
    
    # ----------------------------------------------------------
    # DEBUG : mode debug (recharge automatique à chaque modification)
    # ⚠️ À METTRE À FALSE EN PRODUCTION ⚠️
    # Pourquoi ?
    #   - En production, afficher les erreurs détaillées est un risque
    #   - Un hacker pourrait voir la structure de votre code
    # ----------------------------------------------------------
    DEBUG = os.getenv('DEBUG', 'False').lower() == 'true'
    
    # ----------------------------------------------------------
    # TESTING : mode test (utilisé par pytest)
    # Ne pas confondre avec DEBUG
    # ----------------------------------------------------------
    TESTING = False
    
    # ==========================================================
    # 4. CONFIGURATION DE SÉCURITÉ (CORS)
    # ==========================================================
    
    # ----------------------------------------------------------
    # CORS_ORIGINS : domaines autorisés à appeler l'API
    # En développement : tout est autorisé ('*')
    # En production : liste précise des domaines frontend
    # ----------------------------------------------------------
    if FLASK_ENV == 'production':
        # En production, spécifier exactement les domaines autorisés
        # Exemple : ['https://monapp.com', 'https://www.monapp.com']
        CORS_ORIGINS = os.getenv('CORS_ORIGINS', '').split(',')
    else:
        # En développement, on autorise tout (simplifie les tests)
        CORS_ORIGINS = '*'
    
    # ==========================================================
    # 5. RATE LIMITING (anti-bruteforce)
    # ==========================================================
    
    # ----------------------------------------------------------
    # RATELIMIT_DEFAULT : limites par défaut
    # Format : "nombre de requêtes par période"
    # Exemple : "5 per minute" = 5 requêtes par minute
    # ----------------------------------------------------------
    RATELIMIT_DEFAULT = "5 per minute"
    
    # ----------------------------------------------------------
    # RATELIMIT_STORAGE_URL : où stocker les compteurs
    # 'memory://' = en mémoire RAM (simple, mais perdu au redémarrage)
    # Pour la production, utiliser Redis : 'redis://localhost:6379'
    # ----------------------------------------------------------
    RATELIMIT_STORAGE_URL = "memory://"
    
    # ==========================================================
    # 6. LOGGING (pour le débogage en production)
    # ==========================================================
    
    # ----------------------------------------------------------
    # LOG_LEVEL : niveau de détail des logs
    # Valeurs possibles : DEBUG, INFO, WARNING, ERROR, CRITICAL
    # ----------------------------------------------------------
    LOG_LEVEL = os.getenv('LOG_LEVEL', 'INFO')
    
    # ----------------------------------------------------------
    # LOG_FILE : chemin du fichier de logs
    # Les logs sont écrits dans ce fichier (utile en production)
    # ----------------------------------------------------------
    LOG_FILE = os.getenv('LOG_FILE', 'logs/app.log')


# ===================================================================
# VÉRIFICATION DE COHÉRENCE (sécurité)
# ===================================================================

# --------------------------------------------------------------
# Vérification 1 : mode DEBUG en production = DANGEREUX
# --------------------------------------------------------------
if Config.FLASK_ENV == 'production' and Config.DEBUG:
    print("=" * 60)
    print("⚠️ ATTENTION ⚠️")
    print("DEBUG est activé en mode PRODUCTION !")
    print("C'est un risque de sécurité MAJEUR.")
    print("Désactivez DEBUG en production.")
    print("=" * 60)

# --------------------------------------------------------------
# Vérification 2 : clé JWT trop courte (risque)
# --------------------------------------------------------------
if len(Config.JWT_SECRET_KEY) < 32:
    print("=" * 60)
    print("⚠️ ATTENTION ⚠️")
    print("Votre clé JWT est trop courte (< 32 caractères).")
    print("Générez une clé plus longue et sécurisée.")
    print("=" * 60)

# --------------------------------------------------------------
# Vérification 3 : mot de passe base par défaut (dangereux)
# --------------------------------------------------------------
if os.getenv('DB_PASSWORD') == 'AppFinance@2026#Secure!':
    print("=" * 60)
    print("⚠️ ATTENTION ⚠️")
    print("Vous utilisez le mot de passe par défaut pour la base.")
    print("Changez-le en production !")
    print("=" * 60)

# ===================================================================
# FIN DE config.py
# ===================================================================