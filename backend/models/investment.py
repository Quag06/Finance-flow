# ===================================================================
# models/investment.py - Modèles pour le module Investissement
# AUTEUR : Quick Agur
# DATE : 2026-05-24
# VERSION : 1.0
# ===================================================================
# BUT : Définir les modèles SQLAlchemy pour les tables :
#       - investments : les investissements de l'utilisateur
#       - investment_transactions : les mouvements (versements, retraits, dividendes)
# ===================================================================
# EXPLICATION  (dans 2 ans) :
#
#   QU'EST-CE QU'UN MODÈLE SQLAlchemy ?
#     Un modèle est une classe Python qui représente une table MySQL.
#     Chaque attribut de la classe représente une colonne de la table.
#     Une instance de la classe représente une ligne.
#
#   POURQUOI AVOIR DEUX TABLES ?
#     1. investments : stocke les informations générales de l'investissement
#        (montant initial, taux, durée, etc.)
#     2. investment_transactions : stocke chaque mouvement (ajout, retrait, dividende)
#        Cela permet un historique complet et un calcul précis des performances.
#
#   RELATIONS ENTRE LES TABLES :
#     - investments (1) → investment_transactions (N)
#     - Un investissement peut avoir plusieurs transactions
#     - FOREIGN KEY investment_id dans investment_transactions
#     - ON DELETE CASCADE : si on supprime un investissement, ses transactions aussi
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Utilisation de SQLAlchemy (requêtes paramétrées, pas d'injection SQL)
#   2. Vérification des types (Enum pour les valeurs limitées)
#   3. Contraintes CHECK dans la base (amount > 0, etc.)
#   4. Pas de stockage de données sensibles
# ===================================================================

from core.database import db
from datetime import datetime
from sqlalchemy import Numeric, String, Integer, Date, TIMESTAMP, Boolean, Enum, Text, ForeignKey, CheckConstraint
from sqlalchemy.orm import relationship

# ==============================================================
# MODÈLE 1 : INVESTMENT (table investments)
# ==============================================================
# Cette classe représente un investissement.
# Exemples : 5000€ dans des actions, 10000€ dans de l'immobilier, etc.
# ==============================================================

class Investment(db.Model):
    """
    Modèle représentant un investissement.
    Correspond à la table MySQL 'investments' déjà créée dans votre base.
    """
    
    # Nom exact de la table dans MySQL
    __tablename__ = 'investments'
    
    # ----------------------------------------------------------
    # COLONNES D'IDENTIFICATION
    # ----------------------------------------------------------
    
    # investment_id : identifiant unique auto-incrémenté
    # C'est la clé primaire (PRIMARY KEY)
    investment_id = db.Column(Integer, primary_key=True, autoincrement=True)
    
    # user_id : l'utilisateur propriétaire de l'investissement
    # Clé étrangère vers users.user_id
    # VARCHAR(7) car user_id est au format "123ABCD"
    user_id = db.Column(String(7), nullable=False)
    
    # ----------------------------------------------------------
    # COLONNES D'INFORMATIONS SUR L'INVESTISSEMENT
    # ----------------------------------------------------------
    
    # investment_type : type d'investissement (liste fermée)
    # ENUM : MySQL vérifie automatiquement que la valeur est dans la liste
    # Valeurs possibles : actions, obligations, fonds communs, immobilier, cryptomonnaies
    investment_type = db.Column(
        Enum('actions', 'obligations', 'fonds communs', 'immobilier', 'cryptomonnaies', 'etf','metaux_precieux','private_equity','crowdfunding','assurance_vie',
             name='investment_type_enum'),
        nullable=False
    )
    
    # amount_invested : montant initial investi
    # DECIMAL(12,2) : 12 chiffres au total, 2 après la virgule
    # Exemple : 5000.00 pour 5000 euros
    amount_invested = db.Column(Numeric(12, 2), nullable=False)
    
    # estimated_return_rate : taux de rendement annuel estimé en pourcentage
    # DECIMAL(5,2) : de -100.00 à +100.00%
    # Exemple : 7.50 pour 7.5% par an
    estimated_return_rate = db.Column(Numeric(5, 2), nullable=False)
    
    # start_date : date de début de l'investissement
    # Format YYYY-MM-DD (sans l'heure)
    start_date = db.Column(Date, nullable=False)
    
    # duration_months : durée de l'investissement en mois
    # Exemple : 60 pour 5 ans, 120 pour 10 ans
    duration_months = db.Column(Integer, nullable=False)
    
    # ----------------------------------------------------------
    # COLONNES DE GESTION DU RISQUE
    # ----------------------------------------------------------
    
    # risk_level : niveau de risque (faible, moyen, élevé)
    # Utilisé pour les conseils de diversification
    risk_level = db.Column(
        Enum('low', 'medium', 'high', name='risk_level_enum'),
        default='medium',
        nullable=False
    )
    
    # ----------------------------------------------------------
    # COLONNES DE SUIVI (mises à jour automatiquement)
    # ----------------------------------------------------------
    
    # current_value : valeur actuelle de l'investissement
    # Mise à jour automatiquement par l'événement weekly_investment_update
    # Ou par la procédure UpdateAllInvestmentsValue()
    # DECIMAL(15,2) : plus grand pour les intérêts composés
    current_value = db.Column(Numeric(15, 2), default=None)
    
    # notes : notes libres sur l'investissement
    # Optionnel, peut contenir des informations complémentaires
    notes = db.Column(Text, nullable=True)
    
    # ----------------------------------------------------------
    # COLONNES DE DATES (auto-remplies)
    # ----------------------------------------------------------
    
    # created_at : date de création de l'enregistrement
    # DEFAULT CURRENT_TIMESTAMP : valeur automatique à l'insertion
    created_at = db.Column(TIMESTAMP, server_default=db.func.current_timestamp())
    
    # updated_at : date de dernière modification
    # ON UPDATE CURRENT_TIMESTAMP : mise à jour automatique
    updated_at = db.Column(TIMESTAMP, 
                           server_default=db.func.current_timestamp(),
                           onupdate=db.func.current_timestamp())
    
    # ----------------------------------------------------------
    # RELATIONS (avec d'autres modèles)
    # ----------------------------------------------------------
    
    # Relation avec investment_transactions (un investissement a plusieurs transactions)
    # backref='investment' : permet de faire transaction.investment pour accéder à l'investissement parent
    # cascade='all, delete-orphan' : supprime les transactions si l'investissement est supprimé
    # lazy='dynamic' : retourne un objet requête (utile pour filtrer)
    transactions = db.relationship(
        'InvestmentTransaction',
        backref='investment',
        cascade='all, delete-orphan',
        lazy='dynamic'
    )
    
    # ----------------------------------------------------------
    # MÉTHODES UTILITAIRES
    # ----------------------------------------------------------
    
    def to_dict(self):
        """
        Convertit l'objet Investment en dictionnaire pour les réponses JSON.
        Utile pour l'API REST.
        
        ⚠️ ATTENTION : les valeurs Decimal sont converties en float
        car JSON ne supporte pas Decimal.
        """
        return {
            'investment_id': self.investment_id,
            'user_id': self.user_id,
            'investment_type': self.investment_type,
            'amount_invested': float(self.amount_invested) if self.amount_invested else 0,
            'estimated_return_rate': float(self.estimated_return_rate) if self.estimated_return_rate else 0,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'duration_months': self.duration_months,
            'risk_level': self.risk_level,
            'current_value': float(self.current_value) if self.current_value else None,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
    
    def get_maturity_date(self):
        """
        Calcule la date de maturité de l'investissement.
        Formule : start_date + duration_months
        
        RETOURNE : datetime.date - la date à laquelle l'investissement arrive à échéance
        """
        from dateutil.relativedelta import relativedelta
        return self.start_date + relativedelta(months=self.duration_months)
    
    def get_months_elapsed(self):
        """
        Calcule le nombre de mois écoulés depuis le début de l'investissement.
        
        RETOURNE : int - nombre de mois (limité à duration_months)
        """
        from datetime import date
        months = (date.today().year - self.start_date.year) * 12 + (date.today().month - self.start_date.month)
        return min(months, self.duration_months) if months > 0 else 0
    
    def get_progress_percent(self):
        """
        Calcule le pourcentage d'avancement par rapport à la durée totale.
        Utile pour la barre de progression.
        
        RETOURNE : float - pourcentage (0 à 100)
        """
        if self.duration_months <= 0:
            return 0
        elapsed = self.get_months_elapsed()
        return round((elapsed / self.duration_months) * 100, 2)
    
    def __repr__(self):
        """Représentation string de l'objet (utile pour le débogage)"""
        return f"<Investment {self.investment_id} ({self.investment_type})>"


# ==============================================================
# MODÈLE 2 : INVESTMENT_TRANSACTION (table investment_transactions)
# ==============================================================
# Cette classe représente un mouvement sur un investissement :
#   - deposit : versement supplémentaire (ajoute du capital)
#   - withdrawal : retrait / rachat partiel (retire du capital)
#   - dividend : dividende ou intérêt versé (gain)
# ==============================================================

class InvestmentTransaction(db.Model):
    """
    Modèle représentant une transaction sur un investissement.
    Correspond à la table MySQL 'investment_transactions' déjà créée.
    """
    
    __tablename__ = 'investment_transactions'
    
    # ----------------------------------------------------------
    # COLONNES D'IDENTIFICATION
    # ----------------------------------------------------------
    
    # inv_trans_id : identifiant unique auto-incrémenté
    inv_trans_id = db.Column(Integer, primary_key=True, autoincrement=True)
    
    # investment_id : référence vers l'investissement parent
    # Clé étrangère vers investments.investment_id
    investment_id = db.Column(Integer, ForeignKey('investments.investment_id', ondelete='CASCADE'), nullable=False)
    
    # user_id : redondance pour sécurité (vérifier l'accès sans JOIN)
    user_id = db.Column(String(7), nullable=False)
    
    # ----------------------------------------------------------
    # COLONNES D'INFORMATIONS SUR LA TRANSACTION
    # ----------------------------------------------------------
    
    # transaction_type : type de mouvement
    # ENUM : deposit, withdrawal, dividend
    transaction_type = db.Column(
        Enum('deposit', 'withdrawal', 'dividend', name='transaction_type_enum'),
        nullable=False
    )
    
    # amount : montant de la transaction (toujours positif)
    # Le signe est donné par transaction_type, pas par le montant
    amount = db.Column(Numeric(12, 2), nullable=False)
    
    # transaction_date : date réelle de la transaction
    transaction_date = db.Column(Date, nullable=False)
    
    # notes : note optionnelle
    notes = db.Column(Text, nullable=True)
    
    # ----------------------------------------------------------
    # COLONNES DE DATE
    # ----------------------------------------------------------
    
    # created_at : date d'enregistrement dans le système
    created_at = db.Column(TIMESTAMP, server_default=db.func.current_timestamp())
    
    # ----------------------------------------------------------
    # MÉTHODES UTILITAIRES
    # ----------------------------------------------------------
    
    def to_dict(self):
        """
        Convertit l'objet InvestmentTransaction en dictionnaire.
        """
        return {
            'inv_trans_id': self.inv_trans_id,
            'investment_id': self.investment_id,
            'user_id': self.user_id,
            'transaction_type': self.transaction_type,
            'amount': float(self.amount) if self.amount else 0,
            'transaction_date': self.transaction_date.isoformat() if self.transaction_date else None,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    def get_signed_amount(self):
        """
        Retourne le montant avec le bon signe pour l'affichage.
        deposit → +amount
        withdrawal → -amount
        dividend → +amount
        
        RETOURNE : float (positif ou négatif)
        """
        amount = float(self.amount) if self.amount else 0
        if self.transaction_type == 'withdrawal':
            return -amount
        return amount
    
    def __repr__(self):
        return f"<InvestmentTransaction {self.inv_trans_id} ({self.transaction_type})>"


# ==============================================================
# NOTEs IMPORTANTE SUR LES TRIGGERS ET ÉVÉNEMENTS EXISTANTS
# ==============================================================
# Votre base de données contient déjà :
#
# 1. FONCTION calculate_future_value(principal, annual_rate, months)
#    Calcule la valeur future avec intérêts composés.
#    Formule : VF = Principal × (1 + taux_mensuel)^nb_mois
#
# 2. ÉVÉNEMENT weekly_investment_update
#    Met à jour current_value pour tous les investissements tous les dimanches.
#
# 3. VUE investment_future_value_view
#    Projette la valeur future à maturité.
#
# 4. VUE investment_diversification_view
#    Agrège les investissements par type et par risque.
#
# Ces objets sont déjà dans votre base, pas besoin de les recréer !
# ===================================================================

# ===================================================================
# FIN DE models/investment.py
# ===================================================================