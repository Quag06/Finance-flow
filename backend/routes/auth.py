# ===================================================================
# routes/auth.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Gérer l'authentification des utilisateurs.
#       Routes : /register, /login, /logout
# ===================================================================
# EXPLICATION  :
#   Une "route" est une URL sur laquelle l'application répond.
#   Exemple : /api/register
#   Flask exécute la fonction associée quand un client appelle cette URL.
#
#   Les routes d'authentification sont PUBLIQUES (pas besoin de token)
#   car l'utilisateur n'a pas encore de token avant de se connecter.
# ===================================================================

from flask import Blueprint, request, jsonify, g
from sqlalchemy import text
from core.database import db
from models.user import User
from schemas.user_schema import RegisterSchema, LoginSchema, UserResponseSchema
from core.security import (
    hash_password,
    verify_password,
    create_access_token,
    generate_unique_user_id
)
from middleware.auth import token_required
from datetime import datetime, timedelta
from flask import current_app

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


# ==============================================================
# ROUTE 1 : INSCRIPTION (REGISTER)
# ==============================================================
@auth_bp.route('/register', methods=['POST'])
def register():
    """Inscription d'un nouvel utilisateur."""
    
    # ÉTAPE 1 : Récupérer et valider les données JSON
    data = request.get_json()
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = RegisterSchema()
    errors = schema.validate(data)
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    # ÉTAPE 2 : Vérifier que l'email n'existe pas
    existing_email = User.find_by_email(data['email'])
    if existing_email:
        return jsonify({
            'error': 'Email déjà utilisé',
            'message': 'Un compte existe déjà avec cet email'
        }), 400
    
    # ÉTAPE 3 : Vérifier que le pseudo n'existe pas
    existing_pseudo = User.find_by_pseudo(data['pseudo'])
    if existing_pseudo:
        return jsonify({
            'error': 'Pseudo déjà utilisé',
            'message': 'Ce pseudo est déjà pris'
        }), 400
    
    # ÉTAPE 4 : Générer un ID utilisateur unique
    user_id = generate_unique_user_id(db.session)
    
    # ÉTAPE 5 : Hacher le mot de passe
    password_hash = hash_password(data['password'])
    
    # ÉTAPE 6 : Créer l'utilisateur
    new_user = User(
        user_id=user_id,
        last_name=data['last_name'],
        first_name=data['first_name'],
        pseudo=data['pseudo'],
        email=data['email'],
        password_hash=password_hash,
        is_active=True
    )
    db.session.add(new_user)
    db.session.commit()
    
    # ÉTAPE 7 : Créer un token JWT
    token = create_access_token(user_id)
    
    # ÉTAPE 8 : Enregistrer la session en base
    expires_at = datetime.utcnow() + timedelta(
        seconds=current_app.config['JWT_EXPIRATION_SECONDS']
    )
    client_ip = request.headers.get('X-Forwarded-For', request.remote_addr)
    user_agent = request.headers.get('User-Agent', '')
    
    db.session.execute(
        text("""
            INSERT INTO user_sessions (user_id, token, expires_at, ip_address, user_agent)
            VALUES (:user_id, :token, :expires_at, :ip, :ua)
        """),
        {
            'user_id': user_id,
            'token': token,
            'expires_at': expires_at,
            'ip': client_ip,
            'ua': user_agent
        }
    )
    db.session.commit()
    
    # ÉTAPE 9 : Retourner la réponse
    response_schema = UserResponseSchema()
    user_data = response_schema.dump(new_user)
    
    return jsonify({
        'user': user_data,
        'token': token
    }), 201


# ==============================================================
# ROUTE 2 : CONNEXION (LOGIN)
# ==============================================================
@auth_bp.route('/login', methods=['POST'])
def login():
    """Connexion d'un utilisateur existant."""
    
    # ÉTAPE 1 : Récupérer et valider les données
    data = request.get_json()
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = LoginSchema()
    errors = schema.validate(data)
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    # ÉTAPE 2 : Trouver l'utilisateur
    identifier = data['email_ou_pseudo']
    user = User.find_by_email_or_pseudo(identifier)
    
    if not user:
        return jsonify({
            'error': 'Identifiants invalides',
            'message': 'Email/Pseudo ou mot de passe incorrect'
        }), 401
    
    # ÉTAPE 3 : Vérifier que le compte est actif
    if not user.is_active:
        return jsonify({
            'error': 'Compte désactivé',
            'message': 'Ce compte a été désactivé. Contactez l\'administrateur.'
        }), 401
    
    # ÉTAPE 4 : Vérifier le mot de passe
    if not verify_password(data['password'], user.password_hash):
        return jsonify({
            'error': 'Identifiants invalides',
            'message': 'Email/Pseudo ou mot de passe incorrect'
        }), 401
    
    # ÉTAPE 5 : Mettre à jour la date de dernière connexion
    user.update_last_login()
    
    # ÉTAPE 6 : Créer un token
    token = create_access_token(user.user_id)
    
    # ÉTAPE 7 : Enregistrer la session (version avec text())
    expires_at = datetime.utcnow() + timedelta(
        seconds=current_app.config['JWT_EXPIRATION_SECONDS']
    )
    client_ip = request.headers.get('X-Forwarded-For', request.remote_addr)
    user_agent = request.headers.get('User-Agent', '')
    
    db.session.execute(
        text("""
            INSERT INTO user_sessions (user_id, token, expires_at, ip_address, user_agent)
            VALUES (:user_id, :token, :expires_at, :ip, :ua)
        """),
        {
            'user_id': user.user_id,
            'token': token,
            'expires_at': expires_at,
            'ip': client_ip,
            'ua': user_agent
        }
    )
    db.session.commit()
    
    # ÉTAPE 8 : Retourner la réponse
    response_schema = UserResponseSchema()
    user_data = response_schema.dump(user)
    
    return jsonify({
        'user': user_data,
        'token': token
    }), 200


# ==============================================================
# ROUTE 3 : DÉCONNEXION (LOGOUT)
# ==============================================================
@auth_bp.route('/logout', methods=['POST'])
@token_required
def logout():
    """Déconnexion : invalide le token actuel en base."""
    
    auth_header = request.headers.get('Authorization')
    token = auth_header.split()[1] if auth_header else None
    
    if not token:
        return jsonify({
            'error': 'Token manquant',
            'message': 'Impossible de se déconnecter sans token'
        }), 400
    
    db.session.execute(
        text("DELETE FROM user_sessions WHERE token = :token"),
        {'token': token}
    )
    db.session.commit()
    
    return jsonify({
        'message': 'Déconnecté avec succès'
    }), 200


# ==============================================================
# ROUTE 4 : VÉRIFICATION DE TOKEN (VERIFY)
# ==============================================================
@auth_bp.route('/verify', methods=['GET'])
@token_required
def verify_token():
    """Vérifie si le token est valide et retourne l'utilisateur associé."""
    
    user_id = g.user_id
    user = User.query.get(user_id)
    
    if not user or not user.is_active:
        return jsonify({
            'valid': False,
            'message': 'Utilisateur non trouvé ou inactif'
        }), 401
    
    response_schema = UserResponseSchema()
    user_data = response_schema.dump(user)
    
    return jsonify({
        'valid': True,
        'user': user_data
    }), 200


# ===================================================================
# FIN DE routes/auth.py
# ===================================================================