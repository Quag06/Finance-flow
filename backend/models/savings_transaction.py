# ===================================================================
# models/savings_transaction.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Définir le modèle SQLAlchemy pour la table 'savings_transactions'.
#       Chaque ligne représente un versement vers un objectif d'épargne.
# ===================================================================
# EXPLICATION :
#   Quand vous épargnez de l'argent pour un objectif (ex: 500€ pour un voyage),
#   on enregistre cette transaction ici.
#
#   Un trigger MySQL mettra automatiquement à jour le champ current_amount
#   de l'objectif correspondant dans la table savings_goals.
# ===================================================================

from core.database import db

class SavingsTransaction(db.Model):
    """
    Modèle représentant un versement d'épargne.
    Correspond à la table MySQL 'savings_transactions'.
    """
    
    __tablename__ = 'savings_transactions'
    
    # ----------------------------------------------------------
    # DÉFINITION DES COLONNES
    # ----------------------------------------------------------
    
    # Identifiant unique (auto-incrémenté)
    saving_id = db.Column(db.Integer, primary_key=True)
    
    # Objectif d'épargne concerné (clé étrangère vers savings_goals)
    goal_id = db.Column(db.Integer, nullable=False)
    
    # Utilisateur (redondance pour sécurité)
    user_id = db.Column(db.String(7), nullable=False)
    
    # Montant versé (ex: 500.00)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    
    # Date du versement
    transaction_date = db.Column(db.Date, nullable=False)
    
    # Note optionnelle (ex: "Virement mensuel mai 2026")
    notes = db.Column(db.Text, nullable=True)
    
    # Date d'enregistrement dans le système
    created_at = db.Column(db.TIMESTAMP, server_default=db.func.current_timestamp())
    
    # ----------------------------------------------------------
    # MÉTHODES UTILITAIRES
    # ----------------------------------------------------------
    
    def to_dict(self):
        """
        Convertit l'objet SavingsTransaction en dictionnaire.
        """
        return {
            'saving_id': self.saving_id,
            'goal_id': self.goal_id,
            'amount': float(self.amount),
            'transaction_date': self.transaction_date.isoformat() if self.transaction_date else None,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

# ===================================================================
# FIN DE models/savings_transaction.py
# ===================================================================