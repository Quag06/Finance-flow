# ===================================================================
# core/security.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Gérer toutes les fonctions de sécurité de l'application :
#       - Hachage des mots de passe (bcrypt)
#       - Génération d'ID utilisateur unique
#       - Création et validation des tokens JWT
# ===================================================================
# EXPLICATION  :
#   La sécurité d'une application web repose sur plusieurs piliers :
#     1. Ne JAMAIS stocker les mots de passe en clair
#     2. Utiliser des tokens pour l'authentification (pas de session)
#     3. Générer des identifiants non devinables
#
#   Ce fichier centralise toutes ces fonctions critiques.
# ===================================================================

import secrets
import random
import string
import bcrypt
import jwt
from datetime import datetime, timedelta
from flask import current_app

# ==============================================================
# 1. CONSTANTES DE GÉNÉRATION D'ID UTILISATEUR
# ==============================================================
# Format : 3 chiffres + 4 lettres majuscules
# Exemple : 123ABCD
# ==============================================================

# Nombre de chiffres dans l'ID (partie numérique)
NB_DIGITS = 3

# Nombre de lettres dans l'ID (partie alphabétique)
NB_LETTERS = 4

# Tous les chiffres possibles (0-9)
DIGITS = string.digits          # '0123456789'

# Toutes les lettres majuscules possibles (A-Z)
LETTERS = string.ascii_uppercase  # 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

# Nombre total de combinaisons : 10^3 × 26^4 = 456 976 000
# => risque de collision infime, mais géré par la boucle while


def generate_user_id():
    """
    Génère un identifiant utilisateur au format '3chiffres + 4lettresMAJ'
    
    ALGORITHME :
        1. Choisir NB_DIGITS chiffres aléatoires dans DIGITS
        2. Choisir NB_LETTERS lettres aléatoires dans LETTERS
        3. Concaténer chiffres + lettres
    
    RETOURNE : string du type '123ABCD'
    
    NOTE : Cette fonction ne vérifie PAS l'unicité.
           Pour l'unicité, utiliser generate_unique_user_id().
    """
    # ----------------------------------------------------------
    # Générer la partie chiffres (ex: '1','2','3' → '123')
    # ----------------------------------------------------------
    # random.choices(population, k=n) : retourne une liste de n éléments
    # ''.join(...) : transforme la liste en string
    # ----------------------------------------------------------
    numbers = ''.join(random.choices(DIGITS, k=NB_DIGITS))
    
    # ----------------------------------------------------------
    # Générer la partie lettres (ex: 'A','B','C','D' → 'ABCD')
    # ----------------------------------------------------------
    letters = ''.join(random.choices(LETTERS, k=NB_LETTERS))
    
    # ----------------------------------------------------------
    # Concaténer et retourner
    # ----------------------------------------------------------
    return f"{numbers}{letters}"


def generate_unique_user_id(db_session):
    """
    Génère un ID utilisateur UNIQUE qui n'existe pas encore dans la base.
    
    ALGORITHME :
        Boucle infinie (while True) :
            1. Générer un ID aléatoire avec generate_user_id()
            2. Vérifier s'il existe déjà dans la table 'users'
            3. Si oui → recommencer (collision, très rare)
            4. Si non → retourner l'ID
    
    PARAMÈTRE :
        db_session : session SQLAlchemy (pour interroger la base)
    
    RETOURNE : ID unique (string)
    
    SÉCURITÉ :
        - Les IDs sont non séquentiels (impossible de deviner le suivant)
        - 456 millions de combinaisons → bruteforce impossible
    """
    from models.user import User  # Import différé pour éviter l'import circulaire
    
    while True:
        # Générer un ID aléatoire
        new_id = generate_user_id()
        
        # Vérifier si cet ID existe déjà
        # .get() retourne None si non trouvé
        existing_user = User.query.get(new_id)
        
        if not existing_user:
            return new_id
        # Si collision (très rare), on recommence la boucle


# ==============================================================
# 2. HACHAGE DES MOTS DE PASSE (bcrypt)
# ==============================================================
# bcrypt est un algorithme de hachage spécifiquement conçu pour les mots de passe.
# Caractéristiques :
#   - Ajoute un "sel" aléatoire (même mot de passe → hash différent)
#   - Paramètre "coût" (plus le coût est élevé, plus le hachage est lent)
#   - Résistant aux attaques par dictionnaire et par force brute
# ==============================================================

# Nombre de tours de hachage (coût computationnel)
# 12 est un bon compromis sécurité/performance (environ 0.1-0.2 secondes par hash)
BCRYPT_ROUNDS = 12


def hash_password(password: str) -> str:
    """
    Hache un mot de passe en clair avec bcrypt.
    
    ALGORITHME :
        1. Convertir le mot de passe en bytes (UTF-8)
        2. Générer un sel aléatoire (gensalt)
        3. Appliquer l'algorithme de hachage (hashpw)
        4. Retourner le hash sous forme de string
    
    PARAMÈTRE :
        password : mot de passe en clair
    
    RETOURNE : hash bcrypt (string de 60 caractères environ)
    
    EXEMPLE :
        >>> hash_password('MonSuperMotDePasse123!')
        '$2b$12$abcdefghijklmnopqrstuvwxyz1234567890'
    
    SÉCURITÉ :
        - Le hash n'est pas réversible (impossible de retrouver le mot de passe)
        - Même mot de passe → hash différent (grâce au sel)
    """
    # Convertir le string en bytes (bcrypt travaille sur des bytes)
    password_bytes = password.encode('utf-8')
    
    # Générer un sel aléatoire avec le coût défini
    # gensalt() produit un sel différent à chaque appel
    salt = bcrypt.gensalt(BCRYPT_ROUNDS)
    
    # Hacher le mot de passe avec le sel
    hashed = bcrypt.hashpw(password_bytes, salt)
    
    # Retourner le hash sous forme de string décodée
    return hashed.decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    """
    Vérifie si un mot de passe en clair correspond à un hash bcrypt.
    
    ALGORITHME :
        1. Convertir le mot de passe saisi en bytes
        2. Convertir le hash stocké en bytes
        3. Demander à bcrypt de comparer (il extrait automatiquement le sel du hash)
    
    PARAMÈTRES :
        password : mot de passe saisi par l'utilisateur
        hashed   : hash stocké dans la base de données
    
    RETOURNE :
        True  si le mot de passe correspond
        False sinon
    
    NOTE : On ne peut PAS déchiffrer le hash pour obtenir le mot de passe original.
           On se contente de comparer le mot de passe saisi avec le hash.
    """
    # Convertir en bytes
    password_bytes = password.encode('utf-8')
    hashed_bytes = hashed.encode('utf-8')
    
    # bcrypt.checkpw extrait le sel du hash et refait le hachage
    # Retourne True si identique, False sinon
    return bcrypt.checkpw(password_bytes, hashed_bytes)


# ==============================================================
# 3. GESTION DES TOKENS JWT (JSON Web Tokens)
# ==============================================================
# JWT est un standard pour transmettre des informations de manière sécurisée.
# Structure : header.payload.signature
#   - header : algorithme utilisé (HS256)
#   - payload : les données (user_id, expiration, etc.)
#   - signature : preuve que le token n'a pas été modifié
# ==============================================================

def create_access_token(user_id: str) -> str:
    """
    Crée un token JWT pour un utilisateur authentifié.
    
    ALGORITHME :
        1. Définir la date d'expiration (maintenant + durée configurée)
        2. Construire le payload (user_id, expiration, dates)
        3. Signer le token avec la clé secrète
    
    PARAMÈTRE :
        user_id : identifiant de l'utilisateur (ex: '123ABCD')
    
    RETOURNE : token JWT (string)
    
    SÉCURITÉ :
        - Le token expire automatiquement (1h par défaut)
        - La signature garantit qu'il n'a pas été modifié
        - La clé secrète est stockée dans .env, pas dans le code
    """
    # ----------------------------------------------------------
    # Définir la date d'expiration
    # ----------------------------------------------------------
    # datetime.utcnow() : date/heure UTC actuelle
    # timedelta(seconds=...) : ajoute une durée
    # ----------------------------------------------------------
    expiration = datetime.utcnow() + timedelta(
        seconds=current_app.config['JWT_EXPIRATION_SECONDS']
    )
    
    # ----------------------------------------------------------
    # Construire le payload (les données du token)
    # ----------------------------------------------------------
    payload = {
        'sub': user_id,                      # 'sub' = subject (identifiant utilisateur)
        'exp': expiration,                   # 'exp' = expiration (obligatoire)
        'iat': datetime.utcnow(),            # 'iat' = issued at (date de création)
        'type': 'access'                     # Type de token (pour distinguer des refresh)
    }
    
    # ----------------------------------------------------------
    # Signer et encoder le token
    # ----------------------------------------------------------
    # jwt.encode() prend le payload, la clé secrète et l'algorithme
    # Retourne un token string (ex: 'eyJhbGciOiJIUzI1NiIs...')
    # ----------------------------------------------------------
    token = jwt.encode(
        payload,
        current_app.config['JWT_SECRET_KEY'],
        algorithm=current_app.config['JWT_ALGORITHM']
    )
    
    return token


def decode_access_token(token: str) -> dict:
    """
    Vérifie et décode un token JWT.
    
    ALGORITHME :
        1. Vérifier la signature avec la clé secrète
        2. Vérifier que le token n'est pas expiré (exp)
        3. Retourner les données du payload
    
    PARAMÈTRE :
        token : token JWT à vérifier
    
    RETOURNE : payload (dictionnaire avec 'sub', 'exp', etc.)
    
    Lève une exception si :
        - Token invalide (signature erronée)
        - Token expiré
        - Format incorrect
    
    SÉCURITÉ :
        - La vérification de signature empêche la falsification
        - La vérification d'expiration empêche la réutilisation
    """
    # jwt.decode() vérifie automatiquement :
    #   - La signature (intégrité)
    #   - La date d'expiration (exp)
    # Si une vérification échoue, une exception jwt.InvalidTokenError est levée
    payload = jwt.decode(
        token,
        current_app.config['JWT_SECRET_KEY'],
        algorithms=[current_app.config['JWT_ALGORITHM']]
    )
    
    return payload


def get_user_id_from_token(token: str) -> str:
    """
    Extrait l'ID utilisateur d'un token JWT valide.
    
    PARAMÈTRE :
        token : token JWT
    
    RETOURNE : user_id (ex: '123ABCD')
    
    Lève une exception si le token est invalide ou expiré.
    
    C'est un raccourci pour decode_access_token(token)['sub']
    """
    payload = decode_access_token(token)
    return payload['sub']


# ==============================================================
# 4. FONCTIONS DE VALIDATION (sécurité supplémentaire)
# ==============================================================

def is_valid_password_strength(password: str) -> tuple:
    """
    Vérifie la robustesse d'un mot de passe.
    
    RÈGLES :
        - Minimum 8 caractères
        - Au moins une lettre majuscule
        - Au moins une lettre minuscule
        - Au moins un chiffre
        - Au moins un caractère spécial (!@#$%^&*())
    
    PARAMÈTRE :
        password : mot de passe à vérifier
    
    RETOURNE :
        (is_valid, message) où :
            is_valid : booléen (True si valide)
            message  : explication si invalide, chaîne vide si valide
    
    EXEMPLE :
        >>> is_valid_password_strength('abc')
        (False, 'Le mot de passe doit contenir au moins 8 caractères')
    """
    import re
    
    # Vérifier la longueur
    if len(password) < 8:
        return (False, "Le mot de passe doit contenir au moins 8 caractères")
    
    # Vérifier la présence d'une majuscule
    if not re.search(r'[A-Z]', password):
        return (False, "Le mot de passe doit contenir au moins une lettre majuscule")
    
    # Vérifier la présence d'une minuscule
    if not re.search(r'[a-z]', password):
        return (False, "Le mot de passe doit contenir au moins une lettre minuscule")
    
    # Vérifier la présence d'un chiffre
    if not re.search(r'[0-9]', password):
        return (False, "Le mot de passe doit contenir au moins un chiffre")
    
    # Vérifier la présence d'un caractère spécial
    if not re.search(r'[!@#$%^&*()]', password):
        return (False, "Le mot de passe doit contenir au moins un caractère spécial (!@#$%^&*())")
    
    # Toutes les vérifications sont passées
    return (True, "")


def is_valid_pseudo(pseudo: str) -> tuple:
    """
    Vérifie qu'un pseudo est valide.
    
    RÈGLES :
        - 3 à 50 caractères
        - Uniquement lettres, chiffres, underscore (_) et tiret (-)
        - Pas d'espaces
    
    RETOURNE :
        (is_valid, message)
    """
    import re
    
    if not re.match(r'^[a-zA-Z0-9_-]{3,50}$', pseudo):
        return (False, "Le pseudo doit contenir 3 à 50 caractères (lettres, chiffres, _, - uniquement)")
    
    return (True, "")

# ===================================================================
# FIN DE core/security.py
# ===================================================================