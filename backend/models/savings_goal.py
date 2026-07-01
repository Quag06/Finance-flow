# ===================================================================
# models/savings_goal.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Définir le modèle SQLAlchemy pour la table 'savings_goals'.
#       Permet de lire et manipuler les objectifs d'épargne.
# ===================================================================
# EXPLICATION  :
#   Un objectif d'épargne, c'est un projet financier :
#     - Achat immobilier (maison, appartement)
#     - Voyage
#     - Retraite
#     - Fonds d'urgence (précautions)
#     - Projet personnel (études, mariage)
#
#   Chaque objectif a :
#     - Un montant cible (ex: 10 000 €)
#     - Un montant déjà épargné (ex: 2 000 €)
#     - Une date limite (ex: 31/12/2027)
#     - Une épargne mensuelle recommandée (calculée automatiquement)
# ===================================================================

from core.database import db

class SavingsGoal(db.Model):
    """
    Modèle représentant un objectif d'épargne.
    Correspond à la table MySQL 'savings_goals'.
    """
    
    __tablename__ = 'savings_goals'
    
    # ----------------------------------------------------------
    # DÉFINITION DES COLONNES
    # ----------------------------------------------------------
    
    # Identifiant unique (auto-incrémenté)
    goal_id = db.Column(db.Integer, primary_key=True)
    
    # Utilisateur propriétaire de l'objectif
    user_id = db.Column(db.String(7), nullable=False)
    
    # Nom personnalisé de l'objectif (ex: "Voyage au Japon")
    goal_name = db.Column(db.String(100), nullable=False)
    
    # Type d'objectif (achat immobilier, voyage, etc.)
    goal_type = db.Column(db.Enum(
        'achat immobilier', 'retraite', 'voyage', 
        'précautions', 'projet', 'autre'
    ), nullable=False)
    
    # Montant cible à atteindre (ex: 10000.00)
    target_amount = db.Column(db.Numeric(12, 2), nullable=False)
    
    # Montant déjà épargné (mis à jour automatiquement par trigger)
    current_amount = db.Column(db.Numeric(12, 2), default=0.00)
    
    # Date limite pour atteindre l'objectif
    deadline = db.Column(db.Date, nullable=False)
    
    # Épargne mensuelle recommandée (calculée par trigger MySQL)
    monthly_recommended = db.Column(db.Numeric(12, 2), default=None)
    
    # Notes libres (optionnel)
    notes = db.Column(db.Text, nullable=True)
    
    # Date de création
    created_at = db.Column(db.TIMESTAMP, server_default=db.func.current_timestamp())
    
    # Date de dernière modification
    updated_at = db.Column(db.TIMESTAMP, 
                           server_default=db.func.current_timestamp(),
                           onupdate=db.func.current_timestamp())
    
    # ----------------------------------------------------------
    # MÉTHODES UTILITAIRES
    # ----------------------------------------------------------
    
    def to_dict(self):
        """
        Convertit l'objet SavingsGoal en dictionnaire pour les réponses JSON.
        """
        return {
            'goal_id': self.goal_id,
            'goal_name': self.goal_name,
            'goal_type': self.goal_type,
            'target_amount': float(self.target_amount),
            'current_amount': float(self.current_amount),
            'deadline': self.deadline.isoformat() if self.deadline else None,
            'monthly_recommended': float(self.monthly_recommended) if self.monthly_recommended else None,
            'progress_percent': round(float(self.current_amount) / float(self.target_amount) * 100, 2) if self.target_amount > 0 else 0,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
    
    @classmethod
    def get_user_goals(cls, user_id):
        """
        Récupère tous les objectifs d'un utilisateur, triés par date limite.
        """
        return cls.query.filter_by(user_id=user_id).order_by(cls.deadline).all()

# ===================================================================
# FIN DE models/savings_goal.py
# ===================================================================