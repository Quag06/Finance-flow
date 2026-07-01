# ===================================================================
# schemas/income_schema.py
# AUTEUR : Quick Agur
# DATE : 2026-05-26
# VERSION : 2.0 (CORRIGÉ - Ajout de category_id dans UpdateSchema)
# ===================================================================
# BUT : Valider les données des revenus (création et modification)
# ===================================================================
# EXPLICATION  :
#   Marshmallow est une bibliothèque de validation.
#   Elle vérifie que les données envoyées par le client sont correctes :
#     - Le montant doit être positif
#     - La date ne doit pas être dans le futur
#     - La catégorie doit exister (vérifié côté base)
#
#   CORRECTION DANS CETTE VERSION :
#     ⭐ Ajout du champ 'category_id' dans IncomeUpdateSchema
#     ⭐ Permet au client de modifier la catégorie d'un revenu existant
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Validation des dates (pas dans le futur)
#   2. Validation des montants (positifs)
#   3. Validation des longueurs de chaînes
#   4. Validation de l'ID de catégorie (min 1)
# ===================================================================

from marshmallow import Schema, fields, validate, ValidationError
from datetime import date

# ==============================================================
# VALIDATIONS PERSONNALISÉES
# ==============================================================

def validate_future_date(value):
    """
    Empêche une date dans le futur.
    
    Pourquoi ? Un revenu ne peut pas avoir lieu après aujourd'hui.
    
    Paramètre : value (objet date)
    Lève : ValidationError si la date est dans le futur
    """
    if value > date.today():
        raise ValidationError("La date du revenu ne peut pas être dans le futur")


def validate_positive_amount(value):
    """
    Empêche un montant négatif ou nul.
    
    Pourquoi ? Un revenu est toujours un montant positif.
    
    Paramètre : value (nombre)
    Lève : ValidationError si le montant est <= 0
    """
    if value <= 0:
        raise ValidationError("Le montant doit être supérieur à zéro")


def validate_category_id(value):
    """
    Valide que l'ID de catégorie est valide.
    
    Pourquoi ? Une catégorie doit avoir un ID positif.
    L'ID 0 ou négatif n'existe pas dans la base.
    
    Paramètre : value (int)
    Lève : ValidationError si l'ID est < 1
    """
    if value < 1:
        raise ValidationError("L'ID de la catégorie doit être supérieur à zéro")


# ==============================================================
# SCHÉMA DE CRÉATION D'UN REVENU
# ==============================================================

class IncomeCreateSchema(Schema):
    """
    Schéma pour la création d'un revenu.
    Tous les champs marqués 'required' sont obligatoires.
    
    Utilisé par la route POST /api/income.
    À la création, on utilise le NOM de la catégorie (category_name)
    car on doit d'abord récupérer l'ID correspondant.
    """
    
    # Nom de la catégorie (ex: 'Salaire', 'Freelance')
    # La vérification d'existence sera faite par une requête SQL
    category_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=50),
        error_messages={"required": "La catégorie est obligatoire"}
    )
    
    # Montant du revenu (doit être > 0)
    amount = fields.Decimal(
        required=True,
        validate=validate_positive_amount,
        error_messages={"required": "Le montant est obligatoire"}
    )
    
    # Source du revenu (employeur, client, etc.) - optionnel
    source = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=255)
    )
    
    # Description libre - optionnel
    description = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )
    
    # Date de réception (format YYYY-MM-DD)
    income_date = fields.Date(
        required=True,
        validate=validate_future_date,
        error_messages={"required": "La date est obligatoire"}
    )
    
    # Indique si le revenu est récurrent (ex: salaire mensuel)
    is_recurring = fields.Boolean(
        required=False,
        missing=False  # False si non fourni
    )


# ==============================================================
# SCHÉMA DE MISE À JOUR D'UN REVENU
# ==============================================================
# ⭐⭐⭐ CORRECTION : AJOUT DU CHAMP category_id ⭐⭐⭐

class IncomeUpdateSchema(Schema):
    """
    Schéma pour la modification d'un revenu.
    Tous les champs sont optionnels (partial=True).
    
    Utilisé par la route PUT /api/income/<id>.
    
    ⭐⭐⭐ CORRECTION IMPORTANTE ⭐⭐⭐
    Avant cette correction, le champ 'category_id' était absent.
    Le client ne pouvait donc PAS modifier la catégorie d'un revenu.
    
    Maintenant, 'category_id' est accepté et validé.
    """
    
    # ----------------------------------------------------------
    # ⭐ NOUVEAU : category_id (ID de la catégorie)
    # ----------------------------------------------------------
    # Pourquoi un ID et pas un nom ?
    #   - Le backend stocke category_id (clé étrangère)
    #   - C'est plus efficace et plus fiable
    #   - Évite les problèmes de traduction
    #
    # Exemple : 14 pour "Salaire", 15 pour "Freelance"
    # ----------------------------------------------------------
    category_id = fields.Int(
        required=False,
        validate=validate_category_id,
        error_messages={
            'invalid': "L'ID de la catégorie doit être un nombre entier positif"
        }
    )
    
    amount = fields.Decimal(
        required=False,
        validate=validate_positive_amount
    )
    
    source = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=255)
    )
    
    description = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )
    
    income_date = fields.Date(
        required=False,
        validate=validate_future_date
    )
    
    is_recurring = fields.Boolean(required=False)
    
    class Meta:
        partial = True  # Tous les champs sont optionnels


# ==============================================================
# NOTE POUR LE DÉVELOPPEUR
# ==============================================================
#
# Pourquoi deux schémas différents (Create et Update) ?
#
#   1. CREATE (IncomeCreateSchema) :
#      - Utilise 'category_name' (string) car le backend doit d'abord
#        trouver l'ID de la catégorie dans la table 'categories'
#      - Tous les champs obligatoires sont marqués required=True
#
#   2. UPDATE (IncomeUpdateSchema) :
#      - Utilise 'category_id' (int) car on modifie directement la base
#      - Tous les champs sont optionnels (partial=True)
#      - On ne peut modifier que ce qui est envoyé
#
# ===================================================================
# FIN DE income_schema.py
# ===================================================================