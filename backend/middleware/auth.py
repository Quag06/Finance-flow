# ===================================================================
# middleware/auth.py
# AUTEUR : [mon nom]
# DATE : 2026-05-16
# ===================================================================
# BUT : Fournir un décorateur @token_required pour protéger les routes.
#       Vérifie le token JWT avant d'exécuter la route.
# ===================================================================
# EXPLICATION  :
#   Un décorateur est une fonction qui "enveloppe" une autre fonction.
#   Il ajoute du comportement avant/après l'exécution de la fonction originale.
#
#   Ici, @token_required vérifie le token JWT AVANT d'exécuter la route.
#   Si le token est invalide, la route n'est jamais appelée.
#
#   Exemple d'utilisation :
#       @token_required
#       def protected_route():
#           user_id = g.user_id  # Récupéré depuis le token
#           return jsonify({'message': f'Bonjour {user_id}'})
# ===================================================================

from functools import wraps
from flask import request, jsonify, g
import jwt
from config import Config

# ==============================================================
# DÉCORATEUR : token_required
# ==============================================================
# Ce décorateur s'applique aux routes qui nécessitent une authentification.
# ==============================================================

def token_required(f):
    """
    Décorateur : vérifie que la requête contient un token JWT valide.
    
    FONCTIONNEMENT :
        1. Récupère le header 'Authorization' de la requête
        2. Vérifie le format : 'Bearer <token>'
        3. Extrait et vérifie le token JWT (signature + expiration)
        4. Stocke l'user_id dans g (contexte Flask)
        5. Exécute la route originale (si le token est valide)
        6. Renvoie une erreur 401 si le token est invalide ou absent
    
    PARAMÈTRE :
        f : la fonction route à protéger
    
    RETOURNE :
        La fonction décorée (avec la vérification ajoutée)
    
    HEADER ATTENDU :
        Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
    
    RÉPONSES D'ERREUR :
        401 - Token manquant, format invalide, expiré ou signature invalide
    """
    
    @wraps(f)
    def decorated(*args, **kwargs):
        # ==========================================================
        # ÉTAPE 1 : Récupérer le header Authorization
        # ==========================================================
        # request.headers : dictionnaire des headers HTTP
        # .get('Authorization') : récupère la valeur du header (ou None)
        # ==========================================================
        auth_header = request.headers.get('Authorization')
        
        # ----------------------------------------------------------
        # Vérifier si le header est présent
        # ----------------------------------------------------------
        if not auth_header:
            return jsonify({
                'error': 'Token manquant',
                'message': 'Vous devez fournir un token JWT dans le header Authorization'
            }), 401
        
        # ==========================================================
        # ÉTAPE 2 : Vérifier le format 'Bearer <token>'
        # ==========================================================
        # Le header doit être de la forme : 'Bearer eyJhbGciOiJIUzI1NiIs...'
        # split() : découpe la chaîne en liste ['Bearer', 'eyJhbGci...']
        # len(parts) != 2 : pas assez de parties
        # parts[0].lower() != 'bearer' : le premier mot n'est pas 'Bearer'
        # ==========================================================
        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != 'bearer':
            return jsonify({
                'error': 'Format du token invalide',
                'message': 'Utilisez le format : Authorization: Bearer <token>'
            }), 401
        
        # Extraire le token (la deuxième partie)
        token = parts[1]
        
        # ==========================================================
        # ÉTAPE 3 : Vérifier et décoder le token JWT
        # ==========================================================
        try:
            # jwt.decode() vérifie automatiquement :
            #   - La signature (intégrité du token)
            #   - La date d'expiration (exp)
            #
            # Si la vérification échoue, une exception est levée
            # ======================================================
            payload = jwt.decode(
                token,
                Config.JWT_SECRET_KEY,
                algorithms=[Config.JWT_ALGORITHM]
            )
            
            # Extraire l'ID utilisateur du payload
            # 'sub' est la convention JWT pour "subject" (le sujet du token)
            user_id = payload.get('sub')
            
            if not user_id:
                raise jwt.InvalidTokenError("Pas de 'sub' dans le token")
            
        except jwt.ExpiredSignatureError:
            # ------------------------------------------------------
            # Token expiré (date d'expiration dépassée)
            # ------------------------------------------------------
            return jsonify({
                'error': 'Token expiré',
                'message': 'Veuillez vous reconnecter pour obtenir un nouveau token'
            }), 401
            
        except jwt.InvalidTokenError as e:
            # ------------------------------------------------------
            # Token invalide (signature erronée, mal formé, etc.)
            # ------------------------------------------------------
            return jsonify({
                'error': 'Token invalide',
                'message': f'Le token fourni n\'est pas valide : {str(e)}'
            }), 401
            
        except Exception as e:
            # ------------------------------------------------------
            # Autre erreur inattendue
            # ------------------------------------------------------
            return jsonify({
                'error': 'Erreur de validation du token',
                'message': str(e)
            }), 401
        
        # ==========================================================
        # ÉTAPE 4 : Stocker l'ID utilisateur dans le contexte 'g'
        # ==========================================================
        # 'g' est un objet Flask spécifique à la requête.
        # Il permet de partager des données entre le middleware et la route.
        #
        # Exemple : dans la route, on peut faire 'user_id = g.user_id'
        # ==========================================================
        g.user_id = user_id
        
        # ==========================================================
        # ÉTAPE 5 : Exécuter la route originale
        # ==========================================================
        # La route peut accéder à g.user_id pour savoir quel utilisateur
        # est authentifié.
        # ==========================================================
        return f(*args, **kwargs)
    
    return decorated


# ==============================================================
# FONCTION UTILITAIRE : get_current_user_id
# ==============================================================
# Raccourci pour récupérer l'ID utilisateur dans une route protégée
# ==============================================================

def get_current_user_id():
    """
    Récupère l'ID de l'utilisateur actuellement authentifié.
    
    ATTENTION : Cette fonction doit être appelée DANS une route protégée
                par @token_required (sinon g.user_id n'existe pas).
    
    RETOURNE :
        user_id (string)
    
    EXEMPLE :
        @token_required
        def my_route():
            user_id = get_current_user_id()
            # user_id contient '123ABCD'
            return jsonify({'user_id': user_id})
    """
    return g.user_id

# ===================================================================
# NOTE SUR LE CONTEXTE 'g'
# ===================================================================
# Flask fournit un objet 'g' (global) qui est :
#   - Unique par requête (chaque requête a son propre g)
#   - Vidé automatiquement à la fin de la requête
#   - Parfait pour stocker des données temporaires comme l'utilisateur
#
# Alternative : passer user_id comme paramètre dans l'URL
#   Mais le décorateur ne pourrait pas le faire automatiquement.
#   L'approche avec 'g' est plus propre.
# ===================================================================

# ===================================================================
# FIN DE middleware/auth.py
# ===================================================================