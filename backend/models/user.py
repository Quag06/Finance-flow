# ===================================================================
# models/user.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Définir le modèle SQLAlchemy pour la table 'users'.
#       Ce modèle permet d'interroger la table users avec du Python
#       au lieu d'écrire du SQL brut.
# ===================================================================
# EXPLICATION  :
#   Un modèle SQLAlchemy est une classe Python qui représente une table.
#   Chaque attribut de la classe représente une colonne.
#   Chaque instance de la classe représente une ligne.
#
#   Exemple d'utilisation :
#       user = User.query.get('123ABCD')  # Récupère un utilisateur
#       print(user.pseudo)                # Affiche son pseudo
#       user.last_login = datetime.now()  # Modifie une colonne
#       db.session.commit()               # Sauvegarde en base
# ===================================================================

from core.database import db
from datetime import datetime

# ==============================================================
# MODÈLE USER
# ==============================================================
# Cette classe correspond à la table 'users' dans MySQL.
# Le nom de la table est défini par __tablename__.
# ==============================================================

class User(db.Model):
    """
    Modèle représentant un utilisateur de l'application.
    
    Correspond à la table MySQL 'users' créée précédemment.
    """
    
    # ----------------------------------------------------------
    # Nom de la table dans MySQL (doit correspondre EXACTEMENT)
    # ----------------------------------------------------------
    __tablename__ = 'users'
    
    # ==========================================================
    # DÉFINITION DES COLONNES
    # ==========================================================
    # Chaque colonne est un attribut de la classe.
    # Le type SQL (VARCHAR, INT, TIMESTAMP) est traduit par SQLAlchemy.
    # ==========================================================
    
    # ----------------------------------------------------------
    # user_id : clé primaire, format '3chiffres+4lettres'
    # ----------------------------------------------------------
    # db.String(7) : VARCHAR(7) en SQL
    # primary_key=True : cette colonne est la clé primaire
    # ----------------------------------------------------------
    user_id = db.Column(db.String(7), primary_key=True)
    
    # ----------------------------------------------------------
    # last_name : nom de famille (obligatoire)
    # ----------------------------------------------------------
    # nullable=False : colonne NOT NULL en SQL
    # ----------------------------------------------------------
    last_name = db.Column(db.String(50), nullable=False)
    
    # ----------------------------------------------------------
    # first_name : prénom (obligatoire)
    # ----------------------------------------------------------
    first_name = db.Column(db.String(50), nullable=False)
    
    # ----------------------------------------------------------
    # pseudo : pseudonyme unique (utilisé pour l'affichage et la connexion)
    # ----------------------------------------------------------
    # unique=True : contrainte UNIQUE en SQL
    # ----------------------------------------------------------
    pseudo = db.Column(db.String(50), nullable=False, unique=True)
    
    # ----------------------------------------------------------
    # email : adresse email unique (utilisée pour la connexion)
    # ----------------------------------------------------------
    email = db.Column(db.String(100), nullable=False, unique=True)
    
    # ----------------------------------------------------------
    # password_hash : hash du mot de passe (bcrypt)
    # ----------------------------------------------------------
    # ⚠️ On ne stocke JAMAIS le mot de passe en clair ⚠️
    # ----------------------------------------------------------
    password_hash = db.Column(db.String(255), nullable=False)
    
    # ----------------------------------------------------------
    # google_id : identifiant Google OAuth (NULL si compte local)
    # ----------------------------------------------------------
    # nullable=True : peut être NULL
    # ----------------------------------------------------------
    google_id = db.Column(db.String(255), nullable=True, unique=True)
    
    # ----------------------------------------------------------
    # created_at : date d'inscription (auto-remplie par MySQL)
    # ----------------------------------------------------------
    # server_default : valeur par défaut côté serveur MySQL
    # db.func.current_timestamp() : fonction SQL CURRENT_TIMESTAMP
    # ----------------------------------------------------------
    created_at = db.Column(
        db.TIMESTAMP, 
        server_default=db.func.current_timestamp()
    )
    
    # ----------------------------------------------------------
    # last_login : dernière connexion (mise à jour par l'application)
    # ----------------------------------------------------------
    # nullable=True : peut être NULL (jamais connecté)
    # onupdate : mis à jour automatiquement lors de la modification
    # ----------------------------------------------------------
    last_login = db.Column(
        db.TIMESTAMP, 
        nullable=True, 
        onupdate=db.func.current_timestamp()
    )
    
    # ----------------------------------------------------------
    # is_active : compte actif ou désactivé (soft delete)
    # ----------------------------------------------------------
    # default=True : valeur par défaut
    # ----------------------------------------------------------
    is_active = db.Column(db.Boolean, default=True)
    
    # ==========================================================
    # MÉTHODES UTILITAIRES
    # ==========================================================
    
    @classmethod
    def find_by_email(cls, email: str):
        """
        Trouve un utilisateur par son email.
        
        PARAMÈTRE :
            email : adresse email à rechercher
        
        RETOURNE :
            Instance de User ou None si non trouvé
        
        SQL généré :
            SELECT * FROM users WHERE email = %s LIMIT 1
        """
        return cls.query.filter_by(email=email).first()
    
    @classmethod
    def find_by_pseudo(cls, pseudo: str):
        """
        Trouve un utilisateur par son pseudo.
        
        PARAMÈTRE :
            pseudo : pseudo à rechercher
        
        RETOURNE :
            Instance de User ou None si non trouvé
        """
        return cls.query.filter_by(pseudo=pseudo).first()
    
    @classmethod
    def find_by_email_or_pseudo(cls, identifier: str):
        """
        Trouve un utilisateur par email OU par pseudo.
        Utile pour la connexion (l'utilisateur peut entrer l'un ou l'autre).
        
        PARAMÈTRE :
            identifier : email ou pseudo
        
        RETOURNE :
            Instance de User ou None si non trouvé
        """
        return cls.query.filter(
            (cls.email == identifier) | (cls.pseudo == identifier)
        ).first()
    
    @classmethod
    def find_by_google_id(cls, google_id: str):
        """
        Trouve un utilisateur par son identifiant Google OAuth.
        
        PARAMÈTRE :
            google_id : identifiant retourné par Google
        
        RETOURNE :
            Instance de User ou None si non trouvé
        """
        return cls.query.filter_by(google_id=google_id).first()
    
    def update_last_login(self):
        """
        Met à jour la date de dernière connexion.
        À appeler après chaque connexion réussie.
        """
        self.last_login = datetime.now()
        db.session.commit()
    
    def to_dict(self):
        """
        Convertit l'utilisateur en dictionnaire (pour les réponses API).
        
        ⚠️ N'inclut JAMAIS le mot de passe hashé (password_hash) ⚠️
        
        RETOURNE :
            Dictionnaire avec les champs publics de l'utilisateur
        """
        return {
            'user_id': self.user_id,
            'pseudo': self.pseudo,
            'first_name': self.first_name,
            'last_name': self.last_name,
            'email': self.email,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'last_login': self.last_login.isoformat() if self.last_login else None,
            'is_active': self.is_active
        }
    
    def __repr__(self):
        """
        Représentation string de l'objet (utile pour le débogage).
        
        Exemple : <User 123ABCD (john_doe)>
        """
        return f"<User {self.user_id} ({self.pseudo})>"

# ===================================================================
# NOTE SUR L'IMPORT CIRCULAIRE
# ===================================================================
# Ce fichier importe db depuis core.database.
# core.database a besoin de ce fichier pour les relations.
# 
# Pour éviter l'import circulaire, on n'importe PAS les modèles
# dans core.database. Les fonctions qui ont besoin des modèles
# font des imports locaux (à l'intérieur de la fonction).
# ===================================================================

# ===================================================================
# FIN DE models/user.py
# ===================================================================