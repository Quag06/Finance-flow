# ===================================================================
# schemas/investment_schema.py - Validation des données investissement
# AUTEUR : Quick Agur
# DATE : 2026-05-24
# VERSION : 1.0
# ===================================================================
# BUT : Valider les données entrantes pour les investissements et transactions
#       avant de les envoyer au backend ou à la base de données.
# ===================================================================
# EXPLICATION POUR DÉBUTANT (dans 2 ans) :
#
#   QU'EST-CE QUE MARSHMALLOW ?
#     Marshmallow est une bibliothèque Python qui valide et formate les données.
#     Elle vérifie que :
#       - Les champs obligatoires sont présents
#       - Les types sont corrects (nombre, date, etc.)
#       - Les valeurs sont dans les limites autorisées
#
#   POURQUOI VALIDER LES DONNÉES ?
#     1. SÉCURITÉ : empêche les injections malveillantes
#     2. INTÉGRITÉ : garantit que les données sont cohérentes
#     3. EXPÉRIENCE UTILISATEUR : messages d'erreur clairs
#
#   EXEMPLE DE VALIDATION :
#     Si l'utilisateur envoie {"amount": -500} (montant négatif)
#     Marshmallow rejette avec le message : "Le montant doit être supérieur à zéro"
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Validation stricte des types (String, Decimal, Date, etc.)
#   2. Liste blanche pour investment_type (seules les valeurs autorisées)
#   3. Liste blanche pour risk_level (low, medium, high)
#   4. Vérification que les montants sont > 0
#   5. Vérification que les dates ne sont pas trop anciennes/futures
#   6. Longueurs maximales pour éviter les attaques par buffer overflow
# ===================================================================

from marshmallow import Schema, fields, validate, ValidationError, validates_schema
from datetime import date, datetime

# ==============================================================
# 1. LISTES BLANCHES (valeurs autorisées)
# ==============================================================
# Ces listes servent à limiter les valeurs acceptées.
# Si l'utilisateur envoie une valeur qui n'est pas dans la liste,
# la requête est rejetée (principe de sécurité).
# ==============================================================

# Types d'investissement autorisés (doivent correspondre à l'ENUM MySQL)
VALID_INVESTMENT_TYPES = ['actions', 'obligations', 'fonds communs', 'immobilier', 'cryptomonnaies','etf','metaux_precieux','private_equity','crowdfunding','assurance_vie']

# Niveaux de risque autorisés
VALID_RISK_LEVELS = ['low', 'medium', 'high']

# Types de transaction autorisés
VALID_TRANSACTION_TYPES = ['deposit', 'withdrawal', 'dividend']

# ==============================================================
# 2. VALIDATIONS PERSONNALISÉES
# ==============================================================

def validate_positive_amount(value):
    """
    Vérifie que le montant est strictement positif.
    
    PARAMÈTRE : value (nombre)
    LÈVE : ValidationError si value <= 0
    """
    if value <= 0:
        raise ValidationError("Le montant doit être supérieur à zéro")


def validate_future_date(value):
    """
    Vérifie que la date n'est pas dans le futur.
    Une transaction ne peut pas avoir lieu après aujourd'hui.
    
    PARAMÈTRE : value (date)
    LÈVE : ValidationError si value > aujourd'hui
    """
    if value > date.today():
        raise ValidationError("La date ne peut pas être dans le futur")


def validate_not_too_old(value):
    """
    Vérifie que la date n'est pas trop ancienne (maximum 10 ans).
    Évite les erreurs de saisie (ex: 1900-01-01).
    
    PARAMÈTRE : value (date)
    LÈVE : ValidationError si value < aujourd'hui - 10 ans
    """
    from dateutil.relativedelta import relativedelta
    ten_years_ago = date.today() - relativedelta(years=10)
    if value < ten_years_ago:
        raise ValidationError("La date ne peut pas être antérieure à 10 ans")


def validate_investment_type(value):
    """
    Vérifie que le type d'investissement est dans la liste blanche.
    
    PARAMÈTRE : value (string)
    LÈVE : ValidationError si value n'est pas dans VALID_INVESTMENT_TYPES
    """
    if value not in VALID_INVESTMENT_TYPES:
        raise ValidationError(f"Type d'investissement invalide. Valeurs autorisées : {', '.join(VALID_INVESTMENT_TYPES)}")


def validate_risk_level(value):
    """
    Vérifie que le niveau de risque est dans la liste blanche.
    """
    if value not in VALID_RISK_LEVELS:
        raise ValidationError(f"Niveau de risque invalide. Valeurs autorisées : {', '.join(VALID_RISK_LEVELS)}")


def validate_transaction_type(value):
    """
    Vérifie que le type de transaction est dans la liste blanche.
    """
    if value not in VALID_TRANSACTION_TYPES:
        raise ValidationError(f"Type de transaction invalide. Valeurs autorisées : {', '.join(VALID_TRANSACTION_TYPES)}")


# ==============================================================
# 3. SCHÉMA DE CRÉATION D'UN INVESTISSEMENT
# ==============================================================
# Ce schéma valide les données envoyées pour créer un nouvel investissement.
# Tous les champs sont obligatoires sauf notes.
# ==============================================================

class InvestmentCreateSchema(Schema):
    """
    Schéma de validation pour la création d'un investissement.
    
    CHAMPS OBLIGATOIRES :
        - investment_type : type (actions, obligations, etc.)
        - amount_invested : montant initial
        - estimated_return_rate : taux de rendement estimé (%)
        - start_date : date de début
        - duration_months : durée en mois
        - risk_level : niveau de risque
    """
    
    # Type d'investissement (obligatoire)
    investment_type = fields.Str(
        required=True,
        validate=validate_investment_type,
        error_messages={"required": "Le type d'investissement est obligatoire"}
    )
    
    # Montant investi (obligatoire, > 0)
    amount_invested = fields.Decimal(
        required=True,
        validate=validate_positive_amount,
        error_messages={"required": "Le montant investi est obligatoire"}
    )
    
    # Taux de rendement estimé (obligatoire, peut être négatif)
    estimated_return_rate = fields.Decimal(
        required=True,
        validate=validate.Range(min=-100, max=100, 
                                error="Le taux de rendement doit être compris entre -100% et +100%"),
        error_messages={"required": "Le taux de rendement estimé est obligatoire"}
    )
    
    # Date de début (obligatoire, pas dans le futur, pas trop ancienne)
    start_date = fields.Date(
        required=True,
        validate=[validate_future_date, validate_not_too_old],
        error_messages={"required": "La date de début est obligatoire"}
    )
    
    # Durée en mois (obligatoire, entre 1 et 600 mois = 50 ans)
    duration_months = fields.Integer(
        required=True,
        validate=validate.Range(min=1, max=600, 
                                error="La durée doit être comprise entre 1 et 600 mois (1 mois à 50 ans)"),
        error_messages={"required": "La durée est obligatoire"}
    )
    
    # Niveau de risque (obligatoire)
    risk_level = fields.Str(
        required=True,
        validate=validate_risk_level,
        error_messages={"required": "Le niveau de risque est obligatoire"}
    )
    
    # Notes (optionnel)
    notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )


# ==============================================================
# 4. SCHÉMA DE MISE À JOUR D'UN INVESTISSEMENT
# ==============================================================
# Ce schéma valide les données pour modifier un investissement existant.
# Tous les champs sont optionnels (partial=True).
# ==============================================================

class InvestmentUpdateSchema(Schema):
    """
    Schéma de validation pour la modification d'un investissement.
    Tous les champs sont optionnels (on ne modifie que ce qui est fourni).
    """
    
    investment_type = fields.Str(validate=validate_investment_type, required=False)
    amount_invested = fields.Decimal(validate=validate_positive_amount, required=False)
    estimated_return_rate = fields.Decimal(
        validate=validate.Range(min=-100, max=100),
        required=False
    )
    start_date = fields.Date(
        validate=[validate_future_date, validate_not_too_old],
        required=False
    )
    duration_months = fields.Integer(
        validate=validate.Range(min=1, max=600),
        required=False
    )
    risk_level = fields.Str(validate=validate_risk_level, required=False)
    notes = fields.Str(validate=validate.Length(max=500), required=False)
    
    class Meta:
        partial = True  # Tous les champs sont optionnels


# ==============================================================
# 5. SCHÉMA DE CRÉATION D'UNE TRANSACTION
# ==============================================================
# Ce schéma valide les données pour ajouter une transaction à un investissement.
# ==============================================================

class InvestmentTransactionCreateSchema(Schema):
    """
    Schéma de validation pour l'ajout d'une transaction.
    
    CHAMPS OBLIGATOIRES :
        - investment_id : ID de l'investissement parent
        - transaction_type : type (deposit, withdrawal, dividend)
        - amount : montant
        - transaction_date : date de la transaction
    """
    
    investment_id = fields.Integer(
        required=True,
        validate=validate.Range(min=1),
        error_messages={"required": "L'ID de l'investissement est obligatoire"}
    )
    
    transaction_type = fields.Str(
        required=True,
        validate=validate_transaction_type,
        error_messages={"required": "Le type de transaction est obligatoire"}
    )
    
    amount = fields.Decimal(
        required=True,
        validate=validate_positive_amount,
        error_messages={"required": "Le montant est obligatoire"}
    )
    
    transaction_date = fields.Date(
        required=True,
        validate=[validate_future_date, validate_not_too_old],
        error_messages={"required": "La date de transaction est obligatoire"}
    )
    
    notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500)
    )


# ==============================================================
# 6. SCHÉMA DE SIMULATION (scénarios)
# ==============================================================
# Ce schéma valide les paramètres pour les simulations.
# ==============================================================

class InvestmentSimulationSchema(Schema):
    """
    Schéma de validation pour les simulations de rendement.
    
    PARAMÈTRES :
        - amount_invested : montant à simuler
        - estimated_return_rate : taux annuel (%)
        - duration_months : durée en mois
        - scenario : optimiste, realist, pessimiste (optionnel)
    """
    
    amount_invested = fields.Decimal(
        required=True,
        validate=validate_positive_amount,
        error_messages={"required": "Le montant à simuler est obligatoire"}
    )
    
    estimated_return_rate = fields.Decimal(
        required=True,
        error_messages={"required": "Le taux de rendement est obligatoire"}
    )
    
    duration_months = fields.Integer(
        required=True,
        validate=validate.Range(min=1, max=600),
        error_messages={"required": "La durée est obligatoire"}
    )
    
    scenario = fields.Str(
        required=False,
        validate=validate.OneOf(['optimistic', 'realistic', 'pessimistic']),
        missing='realistic'
    )


# ==============================================================
# 7. VALIDATION CROISÉE (entre plusieurs champs)
# ==============================================================
# Ces validateurs vérifient des relations entre champs.

class InvestmentWithDatesSchema(InvestmentCreateSchema):
    """
    Schéma avec validation croisée des dates.
    Vérifie que la date de fin (start_date + duration_months) n'est pas
    trop éloignée dans le futur.
    """
    
    @validates_schema
    def validate_end_date(self, data, **kwargs):
        """
        Vérifie que la date de fin (start_date + duration_months) n'est pas
        à plus de 50 ans dans le futur.
        """
        from dateutil.relativedelta import relativedelta
        
        start_date = data.get('start_date')
        duration_months = data.get('duration_months')
        
        if start_date and duration_months:
            from datetime import date
            end_date = start_date + relativedelta(months=duration_months)
            max_date = date.today() + relativedelta(years=50)
            
            if end_date > max_date:
                raise ValidationError(
                    "La date de fin de l'investissement ne peut pas dépasser 50 ans dans le futur",
                    field_name='duration_months'
                )


# ==============================================================
# 8. SCHÉMA DE RÉPONSE (pour l'API)
# ==============================================================
# Ce schéma définit ce qui est renvoyé au frontend.
# ==============================================================

class InvestmentResponseSchema(Schema):
    """
    Schéma de réponse pour les données d'investissement.
    Utilisé par les endpoints GET.
    """
    
    investment_id = fields.Integer()
    user_id = fields.Str()
    investment_type = fields.Str()
    amount_invested = fields.Decimal()
    estimated_return_rate = fields.Decimal()
    start_date = fields.Date()
    duration_months = fields.Integer()
    risk_level = fields.Str()
    current_value = fields.Decimal(allow_none=True)
    notes = fields.Str(allow_none=True)
    created_at = fields.DateTime()
    updated_at = fields.DateTime()
    
    # Champs calculés (non stockés en base)
    maturity_date = fields.Date(allow_none=True)
    months_elapsed = fields.Integer()
    progress_percent = fields.Float()
    
    class Meta:
        # Formatage des dates en ISO
        datetimeformat = '%Y-%m-%d %H:%M:%S'
        dateformat = '%Y-%m-%d'


class InvestmentTransactionResponseSchema(Schema):
    """
    Schéma de réponse pour les données de transaction.
    """
    
    inv_trans_id = fields.Integer()
    investment_id = fields.Integer()
    user_id = fields.Str()
    transaction_type = fields.Str()
    amount = fields.Decimal()
    transaction_date = fields.Date()
    notes = fields.Str(allow_none=True)
    created_at = fields.DateTime()
    signed_amount = fields.Float()  # Montant avec signe (+ pour dépôt, - pour retrait)

# ===================================================================
# FIN DE investment_schema.py
# ===================================================================