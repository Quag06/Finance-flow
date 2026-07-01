# ===================================================================
# models/income.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Définir le modèle SQLAlchemy pour la table 'income'.
#       Permet de lire et manipuler les revenus avec du Python.
# ===================================================================
# EXPLICATION  :
#   Un modèle SQLAlchemy est une classe Python qui représente une table MySQL.
#   Chaque attribut de la classe représente une colonne de la table.
#   Une instance de la classe représente une ligne.
#
#   La table 'income' stocke :
#     - Le montant du revenu (salaire, freelance, etc.)
#     - La catégorie (Salaire, Freelance, Cadeaux, etc.)
#     - La date de réception
#     - La source (nom de l'employeur, du client)
# ===================================================================

from core.database import db

class Income(db.Model):
    """
    Modèle représentant un revenu.
    Correspond à la table MySQL 'income'.
    """
    
    # Nom exact de la table dans MySQL
    __tablename__ = 'income'
    
    # ----------------------------------------------------------
    # DÉFINITION DES COLONNES
    # ----------------------------------------------------------
    
    # Identifiant unique (auto-incrémenté)
    income_id = db.Column(db.Integer, primary_key=True)
    
    # Utilisateur propriétaire du revenu (clé étrangère vers users.user_id)
    user_id = db.Column(db.String(7), nullable=False)
    
    # Catégorie du revenu (Salaire, Freelance, Cadeaux, etc.)
    # Référence la table categories
    category_id = db.Column(db.Integer, nullable=False)
    
    # Montant du revenu (ex: 2500.00)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    
    # Source du revenu (ex: "Société X", "Client Y", "Mère")
    source = db.Column(db.String(255), nullable=True)
    
    # Description libre (optionnelle)
    description = db.Column(db.Text, nullable=True)
    
    # Date réelle de réception de l'argent
    income_date = db.Column(db.Date, nullable=False)
    
    # Indique si le revenu est récurrent (ex: salaire mensuel)
    is_recurring = db.Column(db.Boolean, default=False)
    
    # Date d'enregistrement dans le système (auto-remplie)
    created_at = db.Column(db.TIMESTAMP, server_default=db.func.current_timestamp())
    
    # Date de dernière modification (auto-mise à jour)
    updated_at = db.Column(db.TIMESTAMP, 
                           server_default=db.func.current_timestamp(),
                           onupdate=db.func.current_timestamp())
    
    # ----------------------------------------------------------
    # MÉTHODES UTILITAIRES
    # ----------------------------------------------------------
    
    def to_dict(self):
        """
        Convertit l'objet Income en dictionnaire pour les réponses JSON.
        """
        return {
            'income_id': self.income_id,
            'amount': float(self.amount),
            'source': self.source,
            'description': self.description,
            'income_date': self.income_date.isoformat() if self.income_date else None,
            'is_recurring': self.is_recurring,
            'category_id': self.category_id,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }

# ===================================================================
# FIN DE models/income.py
# ===================================================================