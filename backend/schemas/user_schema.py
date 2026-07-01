# ===================================================================
# schemas/user_schema.py
# AUTEUR : Quick Agur 
# DATE : 2026-05-16
# ===================================================================
# BUT : Valider les données d'inscription et de connexion.
#       Marshmallow garantit que les entrées sont propres et sécurisées.
# ===================================================================
# EXPLICATION POUR DÉBUTANT :
#   Marshmallow est une bibliothèque de validation.
#   On définit des "schémas" qui décrivent la structure attendue des données.
#   Si les données ne correspondent pas au schéma → erreur + message clair.
#
#   Exemple :
#       schema = RegisterSchema()
#       result = schema.load(request.json)  # Valide et nettoie
#       if result.errors: return erreur
# ===================================================================

from marshmallow import Schema, fields, validate, ValidationError
import re

# ==============================================================
# FONCTIONS DE VALIDATION PERSONNALISÉES
# ==============================================================
# Ces fonctions sont appelées automatiquement par Marshmallow
# Elles lèvent une ValidationError si la valeur n'est pas acceptable.
# ==============================================================

def validate_password_strength(password: str) -> None:
    """
    Valide la robustesse d'un mot de passe.
    
    RÈGLES :
        - Minimum 8 caractères
        - Au moins une lettre majuscule
        - Au moins une lettre minuscule
        - Au moins un chiffre
        - Au moins un caractère spécial parmi !@#$%^&*()
    
    PARAMÈTRE :
        password : mot de passe à vérifier
    
    Lève :
        ValidationError avec un message explicite si le mot de passe est faible
    
    POURQUOI CES RÈGLES ?
        - 8 caractères : standard minimum (NIST recommande)
        - Majuscule + minuscule + chiffre : complexité
        - Caractère spécial : résiste aux attaques par dictionnaire
    """
    if len(password) < 8:
        raise ValidationError("Le mot de passe doit contenir au moins 8 caractères")
    
    if not re.search(r'[A-Z]', password):
        raise ValidationError("Le mot de passe doit contenir au moins une lettre majuscule")
    
    if not re.search(r'[a-z]', password):
        raise ValidationError("Le mot de passe doit contenir au moins une lettre minuscule")
    
    if not re.search(r'[0-9]', password):
        raise ValidationError("Le mot de passe doit contenir au moins un chiffre")
    
    if not re.search(r'[!@#$%^&*()]', password):
        raise ValidationError("Le mot de passe doit contenir au moins un caractère spécial (!@#$%^&*())")


def validate_pseudo(value: str) -> None:
    """
    Valide le pseudo de l'utilisateur.
    
    RÈGLES :
        - 3 à 50 caractères
        - Uniquement lettres (a-z, A-Z), chiffres (0-9), underscore (_) et tiret (-)
        - Pas d'espaces
    
    PARAMÈTRE :
        value : pseudo à vérifier
    
    Lève :
        ValidationError avec un message explicite
    
    POURQUOI CES RÈGLES ?
        - Évite les caractères dangereux (;, <, >, etc.)
        - Limite la longueur pour l'affichage
        - Uniformise le format
    """
    pattern = r'^[a-zA-Z0-9_-]{3,50}$'
    if not re.match(pattern, value):
        raise ValidationError(
            "Le pseudo doit contenir 3 à 50 caractères "
            "(lettres, chiffres, _, - uniquement)"
        )


# ==============================================================
# SCHÉMA D'INSCRIPTION (REGISTER)
# ==============================================================
# Ce schéma valide les données envoyées à l'endpoint POST /register
# ==============================================================

class RegisterSchema(Schema):
    """
    Schéma de validation pour l'inscription d'un nouvel utilisateur.
    
    CHAMPS OBLIGATOIRES :
        - last_name : nom de famille
        - first_name : prénom
        - pseudo : pseudonyme (unique)
        - email : adresse email (unique, format valide)
        - password : mot de passe (robuste)
    """
    
    # ----------------------------------------------------------
    # last_name : nom de famille
    # ----------------------------------------------------------
    # Str() : doit être une chaîne de caractères
    # required=True : champ obligatoire
    # validate=validate.Length(min=1, max=50) : taille entre 1 et 50
    # ----------------------------------------------------------
    last_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=50),
        error_messages={
            "required": "Le nom est obligatoire",
            "null": "Le nom ne peut pas être vide"
        }
    )
    
    # ----------------------------------------------------------
    # first_name : prénom
    # ----------------------------------------------------------
    first_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=50),
        error_messages={"required": "Le prénom est obligatoire"}
    )
    
    # ----------------------------------------------------------
    # pseudo : pseudonyme (validation personnalisée)
    # ----------------------------------------------------------
    pseudo = fields.Str(
        required=True,
        validate=validate_pseudo,  # Fonction personnalisée ci-dessus
        error_messages={"required": "Le pseudo est obligatoire"}
    )
    
    # ----------------------------------------------------------
    # email : adresse email
    # ----------------------------------------------------------
    # Email() : validation automatique du format (ex: user@domain.com)
    # ----------------------------------------------------------
    email = fields.Email(
        required=True,
        error_messages={
            "required": "L'email est obligatoire",
            "invalid": "Format d'email invalide (ex: nom@domaine.com)"
        }
    )
    
    # ----------------------------------------------------------
    # password : mot de passe
    # ----------------------------------------------------------
    # validate=validate_password_strength : validation personnalisée
    # load_only=True : ce champ n'est JAMAIS renvoyé dans la réponse
    #                  (sécurité : on ne renvoie pas le mot de passe)
    # ----------------------------------------------------------
    password = fields.Str(
        required=True,
        validate=validate_password_strength,
        load_only=True,  # ⚠️ Crucial : ne jamais exposer le mot de passe
        error_messages={"required": "Le mot de passe est obligatoire"}
    )


# ==============================================================
# SCHÉMA DE CONNEXION (LOGIN)
# ==============================================================
# Ce schéma valide les données envoyées à l'endpoint POST /login
# ==============================================================

class LoginSchema(Schema):
    """
    Schéma de validation pour la connexion.
    
    CHAMPS OBLIGATOIRES :
        - email_ou_pseudo : email OU pseudo (l'utilisateur peut entrer l'un ou l'autre)
        - password : mot de passe
    
    NOTE : La validation du format email/pseudo se fait au niveau de la route,
           car on ne sait pas à l'avance si c'est un email ou un pseudo.
    """
    
    # ----------------------------------------------------------
    # email_ou_pseudo : peut être un email ou un pseudo
    # ----------------------------------------------------------
    # On ne met pas de validation Email() ici car ce peut être un pseudo
    # La validation sera faite dans la route (on essaye les deux)
    # ----------------------------------------------------------
    email_ou_pseudo = fields.Str(
        required=True,
        error_messages={"required": "L'email ou le pseudo est obligatoire"}
    )
    
    # ----------------------------------------------------------
    # password : mot de passe (non validé ici, juste présent)
    # ----------------------------------------------------------
    # load_only=True : ne jamais renvoyer dans la réponse
    # ----------------------------------------------------------
    password = fields.Str(
        required=True,
        load_only=True,
        error_messages={"required": "Le mot de passe est obligatoire"}
    )


# ==============================================================
# SCHÉMA DE MISE À JOUR DU PROFIL
# ==============================================================
# Ce schéma valide les données envoyées à l'endpoint PUT /profile
# Tous les champs sont optionnels (on ne met à jour que ce qui est fourni)
# ==============================================================

class ProfileUpdateSchema(Schema):
    """
    Schéma de validation pour la mise à jour du profil utilisateur.
    
    Tous les champs sont optionnels (partial=True)
    """
    
    last_name = fields.Str(
        validate=validate.Length(min=1, max=50),
        required=False
    )
    
    first_name = fields.Str(
        validate=validate.Length(min=1, max=50),
        required=False
    )
    
    pseudo = fields.Str(
        validate=validate_pseudo,
        required=False
    )
    
    email = fields.Email(
        required=False
    )
    
    # ----------------------------------------------------------
    # current_password : requis pour changer le mot de passe
    # ----------------------------------------------------------
    current_password = fields.Str(
        load_only=True,
        required=False
    )
    
    # ----------------------------------------------------------
    # new_password : nouveau mot de passe (avec validation de robustesse)
    # ----------------------------------------------------------
    new_password = fields.Str(
        validate=validate_password_strength,
        load_only=True,
        required=False
    )
    
    class Meta:
        # Permet de ne valider que les champs présents dans la requête
        partial = True


# ==============================================================
# SCHÉMA DE RÉPONSE (pour les retours API)
# ==============================================================
# Ce schéma définit ce qui est renvoyé au frontend.
# ⚠️ On n'inclut JAMAIS le mot de passe hashé ⚠️
# ==============================================================

class UserResponseSchema(Schema):
    """
    Schéma de réponse pour les données utilisateur.
    Utilisé pour les endpoints /me et /register (succès).
    """
    
    user_id = fields.Str()
    pseudo = fields.Str()
    first_name = fields.Str()
    last_name = fields.Str()
    email = fields.Email()
    created_at = fields.DateTime()
    last_login = fields.DateTime(allow_none=True)
    is_active = fields.Boolean()

# ===================================================================
# FIN DE schemas/user_schema.py
# ===================================================================