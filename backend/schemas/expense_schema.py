# ===================================================================
# schemas/expense_schema.py
# AUTEUR : Quick Agur
# DATE : 2026-05-26
# VERSION : 2.0 (CORRIGÉ - Ajout de category_id dans UpdateSchema)
# ===================================================================
# BUT : Valider les données des dépenses (création et modification)
# ===================================================================
# EXPLICATION  :
#   Marshmallow est une bibliothèque de validation de données.
#   Elle vérifie que les données envoyées par le client sont correctes
#   avant de les traiter.
#
#   CORRECTION DANS CETTE VERSION :
#     - Ajout du champ 'category_id' dans ExpenseUpdateSchema
#     - Permet au client de modifier la catégorie d'une dépense existante
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Validation des dates (pas dans le futur)
#   2. Validation des montants (positifs)
#   3. Validation des moyens de paiement (liste blanche)
#   4. Validation des longueurs de chaînes (max 500, 255, etc.)
#   5. Validation de l'ID de catégorie (min 1)
# ===================================================================

from marshmallow import Schema, fields, validate, ValidationError
from datetime import date

# ==============================================================
# VALIDATIONS PERSONNALISÉES
# ==============================================================

def validate_future_date(value):
    """
    Empêche une date dans le futur.
    
    Pourquoi ? Une dépense ne peut pas avoir lieu après aujourd'hui.
    Si l'utilisateur essaie de saisir une dépense pour demain,
    on bloque (sauf si c'est une dépense planifiée).
    
    Paramètre : value (objet date)
    Lève : ValidationError si la date est dans le futur
    """
    if value > date.today():
        raise ValidationError("La date de dépense ne peut pas être dans le futur")


def validate_positive_amount(value):
    """
    Empêche un montant négatif ou nul.
    
    Pourquoi ? Une dépense est toujours un montant positif.
    Un montant négatif serait un revenu, pas une dépense.
    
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
# SCHÉMA DE CRÉATION D'UNE DÉPENSE (POST)
# ==============================================================

class ExpenseCreateSchema(Schema):
    """
    Schéma pour la création d'une dépense (tous les champs requis).
    
    Utilisé par la route POST /api/expenses.
    À la création, on utilise le NOM de la catégorie (category_name)
    car le backend appelle une procédure stockée qui attend le nom.
    """
    
    # ----------------------------------------------------------
    # category_name : nom de la catégorie (string)
    # Exemple : "Alimentation", "Transport", "Logement"
    # ----------------------------------------------------------
    category_name = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=50),
        error_messages={"required": "La catégorie est obligatoire"}
    )
    
    # ----------------------------------------------------------
    # amount : montant de la dépense (nombre décimal)
    # Exemple : 45.90
    # ----------------------------------------------------------
    amount = fields.Decimal(
        required=True,
        validate=validate_positive_amount,
        error_messages={"required": "Le montant est obligatoire"}
    )
    
    # ----------------------------------------------------------
    # description : description libre (optionnel)
    # Exemple : "Courses Carrefour"
    # ----------------------------------------------------------
    description = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )
    
    # ----------------------------------------------------------
    # expense_date : date de la dépense (format YYYY-MM-DD)
    # ----------------------------------------------------------
    expense_date = fields.Date(
        required=True,
        validate=validate_future_date,
        error_messages={"required": "La date est obligatoire"}
    )
    
    # ----------------------------------------------------------
    # location : lieu de la dépense (optionnel)
    # Exemple : "Carrefour Bercy"
    # ----------------------------------------------------------
    location = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=255)
    )
    
    # ----------------------------------------------------------
    # payment_method : moyen de paiement (liste fermée)
    # Valeurs possibles : cash, card, transfer, other
    # ----------------------------------------------------------
    payment_method = fields.Str(
        required=False,
        validate=validate.OneOf(['cash', 'card', 'transfer', 'other']),
        error_messages={
            'invalid': "Le moyen de paiement doit être: cash, card, transfer, other"
        }
    )


# ==============================================================
# SCHÉMA DE MISE À JOUR D'UNE DÉPENSE (PUT)
# ==============================================================

class ExpenseUpdateSchema(Schema):
    """
    Schéma pour la modification d'une dépense (tous les champs optionnels).
    
    Utilisé par la route PUT /api/expenses/<id>.
    
    ⭐⭐⭐ CORRECTION IMPORTANTE ⭐⭐⭐
    Avant cette correction, le champ 'category_id' était absent.
    Le client ne pouvait donc PAS modifier la catégorie d'une dépense.
    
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
    # Exemple : 2 pour "Alimentation", 3 pour "Transport"
    # ----------------------------------------------------------
    category_id = fields.Int(
        required=False,
        validate=validate_category_id,
        error_messages={
            'invalid': "L'ID de la catégorie doit être un nombre entier positif"
        }
    )
    
    # ----------------------------------------------------------
    # amount : montant de la dépense (optionnel)
    # ----------------------------------------------------------
    amount = fields.Decimal(
        required=False,
        validate=validate_positive_amount
    )
    
    # ----------------------------------------------------------
    # description : description libre (optionnel)
    # ----------------------------------------------------------
    description = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )
    
    # ----------------------------------------------------------
    # expense_date : date de la dépense (optionnel)
    # ----------------------------------------------------------
    expense_date = fields.Date(
        required=False,
        validate=validate_future_date
    )
    
    # ----------------------------------------------------------
    # location : lieu de la dépense (optionnel)
    # ----------------------------------------------------------
    location = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=255)
    )
    
    # ----------------------------------------------------------
    # payment_method : moyen de paiement (optionnel)
    # ----------------------------------------------------------
    payment_method = fields.Str(
        required=False,
        validate=validate.OneOf(['cash', 'card', 'transfer', 'other'])
    )
    
    class Meta:
        # Tous les champs sont optionnels (on ne modifie que ce qui est envoyé)
        partial = True


# ==============================================================
# NOTE POUR LE DÉVELOPPEUR
# ==============================================================
#
# Pourquoi deux schémas différents (Create et Update) ?
#
#   1. CREATE (ExpenseCreateSchema) :
#      - Utilise 'category_name' (string) car la procédure stockée
#        AddExpenseWithTransaction attend un nom de catégorie
#      - Tous les champs sont obligatoires sauf description et location
#
#   2. UPDATE (ExpenseUpdateSchema) :
#      - Utilise 'category_id' (int) car on modifie directement la base
#      - Tous les champs sont optionnels (partial=True)
#      - On ne peut modifier que ce qui est envoyé
#
# ===================================================================
# FIN DE expense_schema.py
# ===================================================================