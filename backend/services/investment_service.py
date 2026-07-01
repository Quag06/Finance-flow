# ===================================================================
# services/investment_service.py - Logique métier des investissements
# AUTEUR : Quick Agur
# DATE : 2026-05-24
# VERSION : 1.0
# ===================================================================
# BUT : Centraliser les calculs complexes pour les investissements :
#       - Intérêts composés
#       - Simulations de scénarios
#       - Calculs de performance
#       - Diversification du portefeuille
# ===================================================================
# EXPLICATION POUR DÉBUTANT (dans 2 ans) :
#
#   POURQUOI UN SERVICE SÉPARÉ ?
#     Les routes doivent être simples et lisibles.
#     La logique métier complexe (calculs, simulations) est déportée dans
#     des services. Cela rend le code :
#       - Plus facile à tester (tests unitaires)
#       - Plus facile à modifier (changer la formule des intérêts composés
#         se fait à un seul endroit)
#       - Plus facile à réutiliser (plusieurs routes peuvent appeler le même service)
#
#   QU'EST-CE QUE LES INTÉRÊTS COMPOSÉS ?
#     C'est la formule mathématique qui calcule la valeur future d'un
#     investissement :
#       VF = Principal × (1 + taux_mensuel)^nombre_mois
#
#     Exemple : 1000€ à 12% par an pendant 5 ans
#       taux_mensuel = 12% / 12 = 1% = 0.01
#       nb_mois = 5 × 12 = 60
#       VF = 1000 × (1.01)^60 ≈ 1816.70€
# ===================================================================

from sqlalchemy import text
from core.database import db
from models.investment import Investment, InvestmentTransaction
from datetime import date, datetime
from dateutil.relativedelta import relativedelta
import math

# ==============================================================
# 1. CALCUL DES INTÉRÊTS COMPOSÉS
# ==============================================================

def calculate_compound_interest(principal, annual_rate_percent, months):
    """
    Calcule la valeur future avec intérêts composés.
    
    PARAMÈTRES :
        principal : montant initial (float ou Decimal)
        annual_rate_percent : taux annuel en pourcentage (ex: 7.5 pour 7.5%)
        months : nombre de mois (int)
    
    RETOURNE : float - valeur future arrondie à 2 décimales
    
    FORMULE : VF = Principal × (1 + taux_mensuel)^nb_mois
    """
    # Étape 1 : Convertir le taux annuel en taux mensuel
    # Exemple : 7.5% annuel = 0.625% mensuel
    monthly_rate = (annual_rate_percent / 100) / 12
    
    # Étape 2 : Appliquer la formule des intérêts composés
    future_value = principal * ((1 + monthly_rate) ** months)
    
    # Étape 3 : Arrondir à 2 décimales (pour les euros)
    return round(future_value, 2)


def calculate_compound_interest_from_db(principal, annual_rate_percent, months):
    """
    Version utilisant la fonction MySQL calculate_future_value.
    Utile pour être cohérent avec les triggers et événements MySQL.
    
    PARAMÈTRES : identiques à calculate_compound_interest
    
    RETOURNE : float - valeur future
    """
    # Appeler la fonction MySQL stockée
    # La fonction a été créée dans votre base de données
    result = db.session.execute(
        text("SELECT calculate_future_value(:principal, :rate, :months)"),
        {
            'principal': float(principal),
            'rate': float(annual_rate_percent),
            'months': months
        }
    ).scalar()
    
    return float(result) if result else 0


# ==============================================================
# 2. SIMULATIONS DE SCÉNARIOS
# ==============================================================

def simulate_investment_scenario(principal, base_rate_percent, months, scenario_type='realistic'):
    """
    Simule la valeur future d'un investissement selon 3 scénarios.
    
    PARAMÈTRES :
        principal : montant initial
        base_rate_percent : taux de base (%)
        months : durée en mois
        scenario_type : 'optimistic', 'realistic', 'pessimistic'
    
    RETOURNE : float - valeur future simulée
    """
    # Ajuster le taux selon le scénario
    if scenario_type == 'optimistic':
        # Scénario optimiste : taux +25%
        adjusted_rate = base_rate_percent * 1.25
    elif scenario_type == 'pessimistic':
        # Scénario pessimiste : taux -25%
        adjusted_rate = base_rate_percent * 0.75
    else:
        # Scénario réaliste : taux inchangé
        adjusted_rate = base_rate_percent
    
    return calculate_compound_interest(principal, adjusted_rate, months)


def simulate_with_risk_adjustment(principal, base_rate_percent, months, risk_level):
    """
    Simule avec ajustement basé sur le niveau de risque.
    
    PARAMÈTRES :
        principal : montant initial
        base_rate_percent : taux de base
        months : durée en mois
        risk_level : 'low', 'medium', 'high'
    
    RETOURNE : dict avec optimistic, realistic, pessimistic
    """
    # Ajustement selon le risque pour les scénarios extrêmes
    if risk_level == 'high':
        # Risque élevé : grande volatilité
        optimistic_factor = 1.5   # +50%
        pessimistic_factor = 0.4  # -60%
    elif risk_level == 'medium':
        # Risque moyen : volatilité modérée
        optimistic_factor = 1.3   # +30%
        pessimistic_factor = 0.7  # -30%
    else:  # low
        # Risque faible : faible volatilité
        optimistic_factor = 1.2   # +20%
        pessimistic_factor = 0.8  # -20%
    
    return {
        'optimistic': calculate_compound_interest(principal, base_rate_percent * optimistic_factor, months),
        'realistic': calculate_compound_interest(principal, base_rate_percent, months),
        'pessimistic': calculate_compound_interest(principal, base_rate_percent * pessimistic_factor, months)
    }


# ==============================================================
# 3. CALCULS DE PERFORMANCE
# ==============================================================

def calculate_investment_performance(investment):
    """
    Calcule les performances d'un investissement.
    
    PARAMÈTRE :
        investment : objet Investment (SQLAlchemy)
    
    RETOURNE : dict avec les métriques de performance
    """
    # Montant investi total (initial + dépôts - retraits)
    # Récupérer les transactions depuis la relation
    total_deposits = 0
    total_withdrawals = 0
    total_dividends = 0
    
    for transaction in investment.transactions:
        if transaction.transaction_type == 'deposit':
            total_deposits += float(transaction.amount)
        elif transaction.transaction_type == 'withdrawal':
            total_withdrawals += float(transaction.amount)
        elif transaction.transaction_type == 'dividend':
            total_dividends += float(transaction.amount)
    
    total_invested = float(investment.amount_invested) + total_deposits - total_withdrawals
    
    # Valeur actuelle (si None, utiliser la valeur initiale)
    current_value = float(investment.current_value) if investment.current_value else float(investment.amount_invested)
    
    # Plus-value / Moins-value
    gain_loss = current_value - total_invested
    
    # Rendement en pourcentage
    if total_invested > 0:
        return_percent = (gain_loss / total_invested) * 100
    else:
        return_percent = 0
    
    return {
        'total_invested': round(total_invested, 2),
        'current_value': round(current_value, 2),
        'gain_loss': round(gain_loss, 2),
        'return_percent': round(return_percent, 2),
        'total_deposits': round(total_deposits, 2),
        'total_withdrawals': round(total_withdrawals, 2),
        'total_dividends': round(total_dividends, 2)
    }


# ==============================================================
# 4. ANALYSE DE DIVERSIFICATION
# ==============================================================

def get_portfolio_diversification(user_id):
    """
    Analyse la diversification du portefeuille d'un utilisateur.
    
    PARAMÈTRE : user_id (string)
    
    RETOURNE : dict avec répartition par type et par risque
    """
    # Récupérer tous les investissements de l'utilisateur
    investments = Investment.query.filter_by(user_id=user_id).all()
    
    if not investments:
        return {
            'by_type': [],
            'by_risk': [],
            'total_value': 0,
            'diversification_score': 0,
            'recommendations': []
        }
    
    # Calculer la valeur totale (valeur actuelle ou montant investi)
    total_value = 0
    for inv in investments:
        value = float(inv.current_value) if inv.current_value else float(inv.amount_invested)
        total_value += value
    
    # Répartition par type
    by_type = {}
    # Répartition par risque
    by_risk = {'low': 0, 'medium': 0, 'high': 0}
    
    for inv in investments:
        value = float(inv.current_value) if inv.current_value else float(inv.amount_invested)
        inv_type = inv.investment_type
        
        if inv_type not in by_type:
            by_type[inv_type] = 0
        by_type[inv_type] += value
        
        by_risk[inv.risk_level] += value
    
    # Convertir en listes pour le frontend
    by_type_list = [
        {'type': t, 'value': round(v, 2), 'percent': round((v / total_value * 100) if total_value > 0 else 0, 2)}
        for t, v in by_type.items()
    ]
    
    by_risk_list = [
        {'risk': r, 'value': round(v, 2), 'percent': round((v / total_value * 100) if total_value > 0 else 0, 2)}
        for r, v in by_risk.items()
    ]
    
    # Calculer un score de diversification (0 à 100)
    # Plus il y a de types différents, meilleur est le score
    num_types = len(by_type)
    if num_types >= 4:
        diversification_score = 100
    elif num_types >= 3:
        diversification_score = 75
    elif num_types >= 2:
        diversification_score = 50
    else:
        diversification_score = 25
    
    # Générer des recommandations
    recommendations = []
    
    if num_types < 3:
        missing_types = set(['actions', 'obligations', 'immobilier']) - set(by_type.keys())
        if missing_types:
            recommendations.append(f"Envisagez d'ajouter : {', '.join(missing_types)}")
    
    # Vérifier l'exposition au risque
    high_risk_percent = (by_risk['high'] / total_value * 100) if total_value > 0 else 0
    if high_risk_percent > 50:
        recommendations.append("Votre portefeuille est très exposé aux risques élevés. Envisagez de diversifier avec des actifs plus sûrs.")
    
    return {
        'by_type': by_type_list,
        'by_risk': by_risk_list,
        'total_value': round(total_value, 2),
        'diversification_score': diversification_score,
        'recommendations': recommendations
    }


# ==============================================================
# 5. FORCER LA MISE À JOUR DE LA VALEUR ACTUELLE
# ==============================================================

def force_update_investment_value(investment_id):
    """
    Force la mise à jour de la valeur actuelle d'un investissement.
    Utile après un ajout de transaction ou une modification.
    
    PARAMÈTRE : investment_id (int)
    """
    # Récupérer l'investissement
    investment = Investment.query.get(investment_id)
    if not investment:
        return False
    
    # Calculer les mois écoulés
    months_elapsed = investment.get_months_elapsed()
    
    if months_elapsed <= 0:
        new_value = float(investment.amount_invested)
    else:
        # Utiliser la fonction MySQL (cohérente avec les événements)
        new_value = calculate_compound_interest_from_db(
            investment.amount_invested,
            float(investment.estimated_return_rate),
            months_elapsed
        )
    
    # Mettre à jour
    investment.current_value = new_value
    db.session.commit()
    
    return True


# ==============================================================
# 6. NOTE SUR LES FONCTIONS MySQL EXISTANTES
# ==============================================================
# Votre base de données contient déjà :
#
# 1. calculate_future_value(principal, rate, months)
#    - Appelable depuis Python avec db.session.execute(text("SELECT calculate_future_value(...)"))
#    - Utilisée par l'événement weekly_investment_update
#
# 2. UpdateAllInvestmentsValue()
#    - Procédure stockée qui met à jour current_value pour tous les investissements
#    - Appelable via db.session.execute(text("CALL UpdateAllInvestmentsValue()"))
#
# Ces fonctions sont déjà en place, pas besoin de les recréer !
# ===================================================================

# ===================================================================
# FIN DE investment_service.py
# ===================================================================