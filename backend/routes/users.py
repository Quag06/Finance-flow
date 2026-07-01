# ===================================================================
# routes/users.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Gérer le profil utilisateur (consultation, modification, mot de passe)
#       Routes : /me (GET, PUT), /me/password (PUT)
# ===================================================================
# EXPLICATION  :
#   Ce fichier contient les endpoints (URLs) qui permettent à un utilisateur
#   connecté de gérer son propre profil.
#
#   TOUTES CES ROUTES SONT PROTÉGÉES. Cela signifie qu'elles nécessitent
#   un token JWT valide dans le header Authorization.
#   Le middleware @token_required vérifie ce token avant d'exécuter la route.
# ===================================================================

# --------------------------------------------------------------
# IMPORTS NÉCESSAIRES
# --------------------------------------------------------------
# flask : framework web
#   - Blueprint : permet de regrouper des routes (organisation)
#   - request : pour lire les données envoyées par le client
#   - jsonify : pour convertir un dictionnaire Python en réponse JSON
#   - g : objet global à la requête (stocke l'user_id du token)
# --------------------------------------------------------------
from flask import Blueprint, request, jsonify, g

# SQLAlchemy : pour exécuter du SQL brut si nécessaire (pas utilisé ici)
from sqlalchemy import text

# Notre objet db (connexion à la base) et le modèle User
from core.database import db
from models.user import User

# Marshmallow : pour valider les données entrantes
from schemas.user_schema import ProfileUpdateSchema, UserResponseSchema

# Fonctions de sécurité : hachage, vérification, validation mot de passe
from core.security import hash_password, verify_password, is_valid_password_strength

# --------------------------------------------------------------
# DÉCORATEUR D'AUTHENTIFICATION
# --------------------------------------------------------------
# token_required : vérifie que le token JWT est valide avant d'exécuter la route
# Il stocke l'user_id dans g.user_id
# --------------------------------------------------------------
from middleware.auth import token_required

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
# Un Blueprint est un "mini-applicatif" Flask.
# Il permet de regrouper des routes liées (ici : les routes utilisateur)
# url_prefix='/api' : toutes les routes de ce blueprint commencent par /api
# Exemple : /api/me, /api/me/password
# ==============================================================
users_bp = Blueprint('users', __name__, url_prefix='/api')


# ==============================================================
# ROUTE 1 : RÉCUPÉRER LE PROFIL (GET /api/me)
# ==============================================================
# @users_bp.route('/me', methods=['GET']) : cette fonction répond à
#   GET /api/me
# @token_required : cette route est PROTÉGÉE (nécessite un token JWT)
# ==============================================================

@users_bp.route('/me', methods=['GET'])
@token_required
def get_profile():
    """
    Récupère le profil de l'utilisateur connecté.
    
    COMMENT FONCTIONNE CETTE ROUTE ?
        1. Le middleware @token_required a déjà vérifié le token JWT
        2. Il a stocké l'ID utilisateur dans g.user_id
        3. On récupère cet ID
        4. On interroge la base pour trouver l'utilisateur correspondant
        5. On retourne ses informations (sauf le mot de passe !)
    
    RETOURNE (200 OK) :
        {
            "user_id": "720PTBQ",
            "pseudo": "smartin",
            "first_name": "Sophie",
            "last_name": "Martin",
            "email": "sophie.martin@example.com",
            "created_at": "2026-05-16T14:13:11",
            "last_login": "2026-05-16T14:18:33",
            "is_active": true
        }
    
    ERREURS POSSIBLES :
        - 404 : Utilisateur non trouvé (le token correspond à un user supprimé)
        - 403 : Compte désactivé (is_active = False)
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'ID utilisateur depuis le token
    # ----------------------------------------------------------
    # g.user_id a été défini par le middleware auth.py
    # C'est l'ID (ex: '720PTBQ') de l'utilisateur authentifié
    # ----------------------------------------------------------
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Récupérer l'utilisateur dans la base de données
    # ----------------------------------------------------------
    # User.query.get(user_id) : SQLAlchemy génère automatiquement :
    #   SELECT * FROM users WHERE user_id = '720PTBQ' LIMIT 1
    # Retourne None si aucun utilisateur n'existe avec cet ID
    # ----------------------------------------------------------
    user = User.query.get(user_id)
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Vérifier que l'utilisateur existe encore
    # ----------------------------------------------------------
    if not user:
        return jsonify({
            'error': 'Utilisateur non trouvé',
            'message': 'L\'utilisateur associé à ce token n\'existe plus'
        }), 404  # 404 = Not Found
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Vérifier que le compte n'est pas désactivé
    # ----------------------------------------------------------
    # is_active est un champ booléen (TRUE = actif, FALSE = désactivé)
    # Un compte peut être désactivé sans être supprimé (soft delete)
    # ----------------------------------------------------------
    if not user.is_active:
        return jsonify({
            'error': 'Compte désactivé',
            'message': 'Ce compte a été désactivé'
        }), 403  # 403 = Forbidden (accès refusé)
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Convertir l'objet User en dictionnaire
    # ----------------------------------------------------------
    # UserResponseSchema définit quels champs sont renvoyés au client
    # Cela garantit qu'on n'expose JAMAIS le mot de passe (password_hash)
    # ----------------------------------------------------------
    response_schema = UserResponseSchema()
    user_data = response_schema.dump(user)
    
    # ----------------------------------------------------------
    # ÉTAPE 6 : Retourner la réponse JSON
    # ----------------------------------------------------------
    # jsonify() convertit le dictionnaire en réponse HTTP JSON
    # 200 = OK (succès)
    # ----------------------------------------------------------
    return jsonify(user_data), 200


# ==============================================================
# ROUTE 2 : METTRE À JOUR LE PROFIL (PUT /api/me)
# ==============================================================
# PUT est la méthode HTTP pour MODIFIER complètement une ressource
# Ici, on modifie les champs du profil utilisateur
# Tous les champs sont OPTIONNELS (on ne modifie que ceux fournis)
# ==============================================================

@users_bp.route('/me', methods=['PUT'])
@token_required
def update_profile():
    """
    Met à jour les informations du profil utilisateur.
    
    COMMENT FONCTIONNE CETTE ROUTE ?
        1. On récupère l'utilisateur connecté (via le token)
        2. On lit les données JSON envoyées par le client
        3. On valide ces données (Marshmallow)
        4. On vérifie l'unicité du pseudo et de l'email (si modifiés)
        5. On sauvegarde les modifications
        6. On retourne le profil mis à jour
    
    ATTENDU (JSON) - tous les champs sont optionnels :
        {
            "last_name": "Durand",      (optionnel)
            "first_name": "Sophie",     (optionnel)
            "pseudo": "sophiedurand",   (optionnel)
            "email": "sophie.durand@example.com" (optionnel)
        }
    
    RETOURNE (200 OK) : le profil mis à jour (même format que GET /me)
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'utilisateur connecté
    # ----------------------------------------------------------
    user_id = g.user_id
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({
            'error': 'Utilisateur non trouvé'
        }), 404
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Lire les données JSON envoyées par le client
    # ----------------------------------------------------------
    # request.get_json() : lit le corps de la requête (body)
    # Le client doit envoyer Content-Type: application/json
    # ----------------------------------------------------------
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400  # 400 = Bad Request
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Valider les données avec Marshmallow
    # ----------------------------------------------------------
    # ProfileUpdateSchema définit les règles :
    #   - last_name : string, 1-50 caractères
    #   - first_name : string, 1-50 caractères
    #   - pseudo : format valide (lettres, chiffres, _ , -)
    #   - email : format email valide
    # ----------------------------------------------------------
    schema = ProfileUpdateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors  # Marshmallow donne des messages d'erreur clairs
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Mettre à jour le nom (si fourni)
    # ----------------------------------------------------------
    # 'last_name' in data : vérifie si le champ est présent dans le JSON
    # ----------------------------------------------------------
    if 'last_name' in data:
        user.last_name = data['last_name']
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Mettre à jour le prénom (si fourni)
    # ----------------------------------------------------------
    if 'first_name' in data:
        user.first_name = data['first_name']
    
    # ----------------------------------------------------------
    # ÉTAPE 6 : Mettre à jour le pseudo (si fourni ET différent)
    # ----------------------------------------------------------
    # Il faut vérifier que le nouveau pseudo n'est pas déjà utilisé
    # par un AUTRE utilisateur (pas l'utilisateur lui-même)
    # ----------------------------------------------------------
    if 'pseudo' in data and data['pseudo'] != user.pseudo:
        # Vérifier si un autre utilisateur a déjà ce pseudo
        existing = User.find_by_pseudo(data['pseudo'])
        
        # Si un utilisateur existe ET que ce n'est pas l'utilisateur courant
        if existing and existing.user_id != user_id:
            return jsonify({
                'error': 'Pseudo déjà utilisé',
                'message': 'Ce pseudo est déjà pris par un autre utilisateur'
            }), 400
        
        user.pseudo = data['pseudo']
    
    # ----------------------------------------------------------
    # ÉTAPE 7 : Mettre à jour l'email (si fourni ET différent)
    # ----------------------------------------------------------
    if 'email' in data and data['email'] != user.email:
        existing = User.find_by_email(data['email'])
        
        if existing and existing.user_id != user_id:
            return jsonify({
                'error': 'Email déjà utilisé',
                'message': 'Cet email est déjà utilisé par un autre compte'
            }), 400
        
        user.email = data['email']
    
    # ----------------------------------------------------------
    # ÉTAPE 8 : Sauvegarder les modifications dans la base
    # ----------------------------------------------------------
    # db.session.commit() : envoie toutes les modifications à MySQL
    # SQLAlchemy génère automatiquement la requête UPDATE
    # ----------------------------------------------------------
    db.session.commit()
    
    # ----------------------------------------------------------
    # ÉTAPE 9 : Retourner le profil mis à jour
    # ----------------------------------------------------------
    response_schema = UserResponseSchema()
    user_data = response_schema.dump(user)
    
    return jsonify(user_data), 200


# ==============================================================
# ROUTE 3 : CHANGER LE MOT DE PASSE (PUT /api/me/password)
# ==============================================================
# Cette route permet à l'utilisateur de changer son mot de passe.
# Pour des raisons de sécurité, on lui demande son mot de passe ACTUEL
# avant de le changer.
# ==============================================================

@users_bp.route('/me/password', methods=['PUT'])
@token_required
def change_password():
    """
    Change le mot de passe de l'utilisateur connecté.
    
    COMMENT FONCTIONNE CETTE ROUTE ?
        1. On récupère l'utilisateur connecté
        2. On lit le JSON envoyé (ancien mot de passe + nouveau)
        3. On vérifie que l'ancien mot de passe est correct (bcrypt)
        4. On valide que le nouveau mot de passe est assez fort
        5. On hache le nouveau mot de passe (bcrypt)
        6. On sauvegarde le nouveau hash
        7. On retourne un message de succès
    
    ATTENDU (JSON) :
        {
            "current_password": "AncienMotDePasse",
            "new_password": "NouveauMotDePasse123!"
        }
    
    RETOURNE (200 OK) :
        {
            "message": "Mot de passe changé avec succès"
        }
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'utilisateur connecté
    # ----------------------------------------------------------
    user_id = g.user_id
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({
            'error': 'Utilisateur non trouvé'
        }), 404
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Lire les données JSON
    # ----------------------------------------------------------
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Vérifier que les deux champs sont présents
    # ----------------------------------------------------------
    # .get('key') : récupère la valeur, retourne None si la clé n'existe pas
    # ----------------------------------------------------------
    current_password = data.get('current_password')
    new_password = data.get('new_password')
    
    if not current_password or not new_password:
        return jsonify({
            'error': 'Champs manquants',
            'message': 'Les champs "current_password" et "new_password" sont requis'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Vérifier l'ancien mot de passe
    # ----------------------------------------------------------
    # verify_password() : compare le mot de passe saisi avec le hash stocké
    # Retourne True si identique, False sinon
    # ----------------------------------------------------------
    if not verify_password(current_password, user.password_hash):
        return jsonify({
            'error': 'Mot de passe incorrect',
            'message': 'Le mot de passe actuel est incorrect'
        }), 401  # 401 = Unauthorized (non autorisé)
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Valider la robustesse du nouveau mot de passe
    # ----------------------------------------------------------
    # is_valid_password_strength() vérifie :
    #   - 8 caractères minimum
    #   - Au moins une majuscule
    #   - Au moins une minuscule
    #   - Au moins un chiffre
    #   - Au moins un caractère spécial (!@#$%^&*())
    # ----------------------------------------------------------
    is_valid, message = is_valid_password_strength(new_password)
    
    if not is_valid:
        return jsonify({
            'error': 'Mot de passe trop faible',
            'message': message
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 6 : Hacher le nouveau mot de passe
    # ----------------------------------------------------------
    # hash_password() : transforme le mot de passe en clair en un hash bcrypt
    # Le hash est stocké en base, JAMAIS le mot de passe en clair
    # ----------------------------------------------------------
    user.password_hash = hash_password(new_password)
    
    # ----------------------------------------------------------
    # ÉTAPE 7 : Sauvegarder le nouveau hash dans la base
    # ----------------------------------------------------------
    db.session.commit()
    
    # ----------------------------------------------------------
    # ÉTAPE 8 : Retourner un message de succès
    # ----------------------------------------------------------
    return jsonify({
        'message': 'Mot de passe changé avec succès'
    }), 200

# ===================================================================
# FIN DE routes/users.py
# ===================================================================