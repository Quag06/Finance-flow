# ===================================================================
# models/expense.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Définir le modèle SQLAlchemy pour la table 'expenses'.
#       Ce modèle permet d'interroger les dépenses avec du Python.
# ===================================================================

from core.database import db

class Expense(db.Model):
    """
    Modèle représentant une dépense.
    Correspond à la table MySQL 'expenses'.
    """
    
    __tablename__ = 'expenses'
    
    # Colonnes
    expense_id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.String(7), nullable=False)
    category_id = db.Column(db.Integer, nullable=False)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    description = db.Column(db.Text, nullable=True)
    expense_date = db.Column(db.Date, nullable=False)
    location = db.Column(db.String(255), nullable=True)
    payment_method = db.Column(db.Enum('cash', 'card', 'transfer', 'other'), nullable=False)
    is_recurring = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.TIMESTAMP, server_default=db.func.current_timestamp())
    updated_at = db.Column(db.TIMESTAMP, server_default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    
    # Relation avec User (définie dans models/user.py si besoin)
    # user = db.relationship('User', backref='expenses')

# ===================================================================
# FIN DE models/expense.py
# ===================================================================