# ===================================================================
# core/database.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Gérer la connexion à la base de données MySQL via SQLAlchemy.
#       Centraliser l'objet 'db' pour toute l'application.
# ===================================================================
# EXPLICATION  :
#   SQLAlchemy est un "traducteur" qui convertit du code Python en SQL.
#   Au lieu d'écrire : SELECT * FROM users WHERE user_id = '123'
#   On écrit : User.query.filter_by(user_id='123').first()
#
#   Avantages :
#     1. Sécurité : pas de risque d'injection SQL
#     2. Lisibilité : le code Python est plus clair
#     3. Portabilité : on peut changer de base de données sans tout réécrire
# ===================================================================

from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text

# ==============================================================
# 1. CRÉATION DE L'OBJET SQLAlchemy (vide pour l'instant)
# ==============================================================
# db est un objet global qui sera configuré dans app.py
# Pourquoi vide ? SQLAlchemy a besoin de connaître l'URL de la base
# Cette URL est définie dans config.py et sera liée dans app.py
# ==============================================================
db = SQLAlchemy()

# ==============================================================
# 2. FONCTIONS UTILITAIRES POUR INTERAGIR AVEC LA BASE
# ==============================================================

def execute_procedure(procedure_name, params=None):
    """
    Exécute une procédure stockée MySQL de manière sécurisée.
    
    UTILISATION :
        result = execute_procedure('AddExpenseWithTransaction', {
            'p_user_id': '123ABCD',
            'p_category_name': 'Alimentation',
            'p_amount': 45.90,
            ...
        })
    
    PARAMÈTRES :
        procedure_name : nom de la procédure stockée (ex: 'AddExpenseWithTransaction')
        params : dictionnaire des paramètres (clé = nom du paramètre, valeur = valeur)
    
    RETOURNE :
        Les résultats de la procédure (fetchall())
    
    SÉCURITÉ :
        Utilise des requêtes paramétrées (text() + bindparams)
        Pas de concaténation de chaînes → pas d'injection SQL
    """
    # ----------------------------------------------------------
    # Étape 1 : Construire la requête SQL avec des placeholders
    # ----------------------------------------------------------
    # Exemple : CALL AddExpenseWithTransaction(:p_user_id, :p_category_name, ...)
    # Les ':' indiquent des paramètres nommés (sécurisés)
    # ----------------------------------------------------------
    if params:
        # Construire la liste des placeholders : :nom1, :nom2, :nom3
        placeholders = ', '.join([f':{key}' for key in params.keys()])
        query_text = f"CALL {procedure_name}({placeholders})"
    else:
        query_text = f"CALL {procedure_name}()"
    
    # ----------------------------------------------------------
    # Étape 2 : Créer un objet "requête texte" avec les placeholders
    # ----------------------------------------------------------
    # text() : indique à SQLAlchemy que c'est du SQL brut (mais sécurisé)
    # ----------------------------------------------------------
    query = text(query_text)
    
    # ----------------------------------------------------------
    # Étape 3 : Lier les valeurs aux placeholders (bindparams)
    # ----------------------------------------------------------
    # Chaque :p_user_id est remplacé par la valeur en toute sécurité
    # SQLAlchemy échappe automatiquement les caractères dangereux
    # ----------------------------------------------------------
    if params:
        for key, value in params.items():
            query = query.bindparams(**{key: value})
    
    # ----------------------------------------------------------
    # Étape 4 : Exécuter la requête dans une transaction
    # ----------------------------------------------------------
    with db.engine.connect() as connection:
        result = connection.execute(query)
        connection.commit()  # Important pour les procédures qui modifient des données
        return result.fetchall() if result.returns_rows else None


def execute_read_query(sql_query, params=None):
    """
    Exécute une requête SELECT (lecture) de manière sécurisée.
    Utilisé pour les lectures complexes qui ne sont pas dans les vues.
    
    PARAMÈTRES :
        sql_query : requête SQL avec placeholders (ex: "SELECT * FROM users WHERE user_id = :uid")
        params : dictionnaire des valeurs (ex: {'uid': '123ABCD'})
    
    RETOURNE :
        Liste des lignes (list of Row objects)
    
    SÉCURITÉ :
        Paramètres nommés, pas de concaténation → pas d'injection SQL
    """
    # ----------------------------------------------------------
    # Créer la requête texte avec placeholders
    # ----------------------------------------------------------
    query = text(sql_query)
    
    # ----------------------------------------------------------
    # Lier les paramètres
    # ----------------------------------------------------------
    if params:
        for key, value in params.items():
            query = query.bindparams(**{key: value})
    
    # ----------------------------------------------------------
    # Exécuter et retourner les résultats
    # ----------------------------------------------------------
    with db.engine.connect() as connection:
        result = connection.execute(query)
        return result.fetchall()


def execute_write_query(sql_query, params=None):
    """
    Exécute une requête d'écriture (INSERT, UPDATE, DELETE) de manière sécurisée.
    
    PARAMÈTRES :
        sql_query : requête SQL avec placeholders
        params : dictionnaire des valeurs
    
    RETOURNE :
        Nombre de lignes affectées (rowcount)
    """
    query = text(sql_query)
    
    if params:
        for key, value in params.items():
            query = query.bindparams(**{key: value})
    
    with db.engine.connect() as connection:
        result = connection.execute(query)
        connection.commit()
        return result.rowcount


def get_user_by_id(user_id):
    """
    Récupère un utilisateur par son ID (lecture simple avec SQLAlchemy ORM).
    Exemple d'utilisation de l'ORM plutôt que du SQL brut.
    
    PARAMÈTRE :
        user_id : identifiant de l'utilisateur (ex: '123ABCD')
    
    RETOURNE :
        Un objet User (modèle SQLAlchemy) ou None
    """
    # ----------------------------------------------------------
    # Import différé pour éviter l'import circulaire
    # models.user a besoin de db, mais db est défini ici
    # ----------------------------------------------------------
    from models.user import User
    
    # ----------------------------------------------------------
    # Requête ORM : User.query.filter_by(user_id=user_id).first()
    # SQL généré : SELECT * FROM users WHERE user_id = %s LIMIT 1
    # ----------------------------------------------------------
    return User.query.filter_by(user_id=user_id).first()


def get_preferences(user_id):
    """
    Récupère les préférences d'un utilisateur (devise, thème, etc.).
    Utilise SQL brut sur la table user_preferences.
    """
    sql = """
        SELECT currency, theme, alert_threshold, language, 
               monthly_budget_alert, savings_reminder, investment_risk_tolerance
        FROM user_preferences
        WHERE user_id = :user_id
    """
    result = execute_read_query(sql, {'user_id': user_id})
    return result[0] if result else None

# ===================================================================
# FIN DE core/database.py
# ===================================================================