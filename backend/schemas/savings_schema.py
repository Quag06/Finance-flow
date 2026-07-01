# ===================================================================
# schemas/savings_schema.py
# AUTEUR : Quick Agur
# DATE : 2026-05-16
# ===================================================================
# BUT : Valider les données des objectifs d'épargne et des versements
# ===================================================================
# EXPLICATION  :
#   Marshmallow vérifie que les données envoyées par le client sont correctes.
#
#   Pour un objectif d'épargne :
#     - Le montant cible doit être > 0
#     - La date limite doit être dans le futur
#     - Le type d'objectif doit être valide
#
#   Pour un versement :
#     - Le montant doit être > 0
#     - La date ne doit pas être dans le futur
# ===================================================================

from marshmallow import Schema, fields, validate, ValidationError
from datetime import date

# ==============================================================
# VALIDATIONS PERSONNALISÉES
# ==============================================================

def validate_future_date(value):
    """Empêche une date dans le futur"""
    if value > date.today():
        raise ValidationError("La date ne peut pas être dans le futur")

def validate_positive_amount(value):
    """Empêche un montant négatif ou nul"""
    if value <= 0:
        raise ValidationError("Le montant doit être supérieur à zéro")

def validate_deadline(value):
    """Empêche une date limite déjà passée"""
    if value <= date.today():
        raise ValidationError("La date limite doit être dans le futur")

# Types d'objectifs autorisés (correspondent à l'ENUM MySQL)
VALID_GOAL_TYPES = ['achat immobilier', 'retraite', 'voyage', 'précautions', 'projet', 'autre']

# ==============================================================
# SCHÉMA DE CRÉATION D'UN OBJECTIF D'ÉPARGNE
# ==============================================================

class SavingsGoalCreateSchema(Schema):
    """
    Schéma pour la création d'un objectif d'épargne.
    """
    
    goal_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=100),
        error_messages={"required": "Le nom de l'objectif est obligatoire"}
    )
    
    goal_type = fields.Str(
        required=True,
        validate=validate.OneOf(VALID_GOAL_TYPES),
        error_messages={
            "required": "Le type d'objectif est obligatoire",
            "invalid_choice": f"Le type doit être parmi : {', '.join(VALID_GOAL_TYPES)}"
        }
    )
    
    target_amount = fields.Decimal(
        required=True,
        validate=validate_positive_amount,
        error_messages={"required": "Le montant cible est obligatoire"}
    )
    
    deadline = fields.Date(
        required=True,
        validate=validate_deadline,
        error_messages={"required": "La date limite est obligatoire"}
    )
    
    notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )


# ==============================================================
# SCHÉMA DE MISE À JOUR D'UN OBJECTIF
# ==============================================================

class SavingsGoalUpdateSchema(Schema):
    """
    Schéma pour la modification d'un objectif d'épargne.
    Tous les champs sont optionnels.
    """
    
    goal_name = fields.Str(
        required=False,
        validate=validate.Length(min=1, max=100)
    )
    
    goal_type = fields.Str(
        required=False,
        validate=validate.OneOf(VALID_GOAL_TYPES)
    )
    
    target_amount = fields.Decimal(
        required=False,
        validate=validate_positive_amount
    )
    
    deadline = fields.Date(
        required=False,
        validate=validate_deadline
    )
    
    notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )
    
    class Meta:
        partial = True


# ==============================================================
# SCHÉMA DE VERSEMENT D'ÉPARGNE
# ==============================================================

class SavingsTransactionSchema(Schema):
    """
    Schéma pour l'ajout d'un versement d'épargne.
    """
    
    goal_id = fields.Integer(
        required=True,
        error_messages={"required": "L'ID de l'objectif est obligatoire"}
    )
    
    amount = fields.Decimal(
        required=True,
        validate=validate_positive_amount,
        error_messages={"required": "Le montant est obligatoire"}
    )
    
    transaction_date = fields.Date(
        required=True,
        validate=validate_future_date,
        error_messages={"required": "La date du versement est obligatoire"}
    )
    
    notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )

# ===================================================================
# FIN DE savings_schema.py
# ===================================================================