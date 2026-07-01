# ===================================================================
# routes/investments.py - Routes API pour les investissements
# AUTEUR : [mon nom]
# DATE : 2026-05-29
# VERSION : 3.0 (AJOUT DES ALERTES ÉCHÉANCE)
# ===================================================================
# BUT : Fournir les endpoints API pour gérer les investissements :
#       - CRUD des investissements
#       - CRUD des transactions
#       - Simulations
#       - Statistiques de diversification
#       - Alertes d'échéance (via événement MySQL)
# ===================================================================
# EXPLICATION POUR DÉBUTANT (dans 2 ans) :
#
#   CE QUI A ÉTÉ AJOUTÉ DANS CETTE VERSION :
#     1. Événement MySQL quotidien qui vérifie les échéances
#     2. Création automatique d'alertes quand un investissement arrive
#        à échéance (30 jours, 7 jours, 3, 2, 1 jour, aujourd'hui)
#     3. L'utilisateur reçoit une notification dans son dashboard
#
#   COMMENT ÇA MARCHE POUR LES ALERTES D'ÉCHÉANCE ?
#     1. L'événement MySQL s'exécute tous les jours à 1h du matin
#     2. Il calcule pour chaque investissement la date de maturité
#     3. Si la différence est 30, 7, 3, 2, 1 ou 0 jours → alerte
#     4. L'alerte est stockée dans la table 'alerts'
#
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Toutes les routes sont protégées par @token_required
#   2. Validation des données avec Marshmallow
#   3. Requêtes SQL paramétrées (anti-injection)
#   4. Gestion des erreurs avec rollback
#   5. Événement MySQL sécurisé
# ===================================================================

from flask import Blueprint, request, jsonify, g
from sqlalchemy import text, desc
from core.database import db
from models.investment import Investment, InvestmentTransaction
from schemas.investment_schema import (
    InvestmentCreateSchema, InvestmentUpdateSchema,
    InvestmentTransactionCreateSchema, InvestmentSimulationSchema,
    InvestmentResponseSchema, InvestmentTransactionResponseSchema
)
from services.investment_service import (
    calculate_compound_interest,
    simulate_investment_scenario,
    calculate_investment_performance,
    get_portfolio_diversification,
    force_update_investment_value
)
from middleware.auth import token_required
from datetime import datetime, date

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
investments_bp = Blueprint('investments', __name__, url_prefix='/api/investments')


# ==============================================================
# ROUTE 1 : LISTER LES INVESTISSEMENTS (GET /api/investments)
# ==============================================================
@investments_bp.route('', methods=['GET'])
@token_required
def get_investments():
    """LISTER TOUS LES INVESTISSEMENTS DE L'UTILISATEUR"""
    
    user_id = g.user_id
    
    investment_type = request.args.get('type')
    risk_level = request.args.get('risk')
    sort_by = request.args.get('sort', 'start_date')
    order = request.args.get('order', 'desc')
    
    query = Investment.query.filter_by(user_id=user_id)
    
    if investment_type:
        query = query.filter(Investment.investment_type == investment_type)
    if risk_level:
        query = query.filter(Investment.risk_level == risk_level)
    
    if order == 'desc':
        query = query.order_by(desc(getattr(Investment, sort_by)))
    else:
        query = query.order_by(getattr(Investment, sort_by))
    
    investments = query.all()
    
    result = []
    for inv in investments:
        inv_dict = inv.to_dict()
        inv_dict['maturity_date'] = inv.get_maturity_date().isoformat()
        inv_dict['months_elapsed'] = inv.get_months_elapsed()
        inv_dict['progress_percent'] = inv.get_progress_percent()
        result.append(inv_dict)
    
    return jsonify(result), 200


# ==============================================================
# ROUTE 2 : DÉTAIL D'UN INVESTISSEMENT (GET /api/investments/<id>)
# ==============================================================
@investments_bp.route('/<int:investment_id>', methods=['GET'])
@token_required
def get_investment(investment_id):
    """DÉTAIL D'UN INVESTISSEMENT SPÉCIFIQUE"""
    
    user_id = g.user_id
    
    investment = Investment.query.filter_by(
        user_id=user_id,
        investment_id=investment_id
    ).first()
    
    if not investment:
        return jsonify({
            'error': 'Investissement non trouvé',
            'message': 'Cet investissement n\'existe pas ou ne vous appartient pas'
        }), 404
    
    result = investment.to_dict()
    result['maturity_date'] = investment.get_maturity_date().isoformat()
    result['months_elapsed'] = investment.get_months_elapsed()
    result['progress_percent'] = investment.get_progress_percent()
    result['performance'] = calculate_investment_performance(investment)
    result['transactions_count'] = investment.transactions.count()
    
    return jsonify(result), 200


# ==============================================================
# ROUTE 3 : CRÉER UN INVESTISSEMENT (POST /api/investments)
# ==============================================================
@investments_bp.route('', methods=['POST'])
@token_required
def create_investment():
    """CRÉER UN NOUVEL INVESTISSEMENT"""
    
    user_id = g.user_id
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = InvestmentCreateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    try:
        new_investment = Investment(
            user_id=user_id,
            investment_type=data['investment_type'],
            amount_invested=data['amount_invested'],
            estimated_return_rate=data['estimated_return_rate'],
            start_date=data['start_date'],
            duration_months=data['duration_months'],
            risk_level=data['risk_level'],
            notes=data.get('notes')
        )
        
        db.session.add(new_investment)
        db.session.commit()
        
        force_update_investment_value(new_investment.investment_id)
        
        return jsonify({
            'investment_id': new_investment.investment_id,
            'message': 'Investissement créé avec succès'
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'error': 'Erreur serveur',
            'message': str(e)
        }), 500


# ==============================================================
# ROUTE 4 : MODIFIER UN INVESTISSEMENT (PUT /api/investments/<id>)
# ==============================================================
@investments_bp.route('/<int:investment_id>', methods=['PUT'])
@token_required
def update_investment(investment_id):
    """MODIFIER UN INVESTISSEMENT EXISTANT"""
    
    user_id = g.user_id
    
    investment = Investment.query.filter_by(
        user_id=user_id,
        investment_id=investment_id
    ).first()
    
    if not investment:
        return jsonify({
            'error': 'Investissement non trouvé',
            'message': 'Cet investissement n\'existe pas ou ne vous appartient pas'
        }), 404
    
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = InvestmentUpdateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    if 'investment_type' in data:
        investment.investment_type = data['investment_type']
    if 'amount_invested' in data:
        investment.amount_invested = data['amount_invested']
    if 'estimated_return_rate' in data:
        investment.estimated_return_rate = data['estimated_return_rate']
    if 'start_date' in data:
        investment.start_date = data['start_date']
    if 'duration_months' in data:
        investment.duration_months = data['duration_months']
    if 'risk_level' in data:
        investment.risk_level = data['risk_level']
    if 'notes' in data:
        investment.notes = data['notes']
    
    db.session.commit()
    force_update_investment_value(investment_id)
    
    result = investment.to_dict()
    result['maturity_date'] = investment.get_maturity_date().isoformat()
    result['months_elapsed'] = investment.get_months_elapsed()
    result['progress_percent'] = investment.get_progress_percent()
    
    return jsonify(result), 200


# ==============================================================
# ROUTE 5 : SUPPRIMER UN INVESTISSEMENT (DELETE /api/investments/<id>)
# ==============================================================
@investments_bp.route('/<int:investment_id>', methods=['DELETE'])
@token_required
def delete_investment(investment_id):
    """SUPPRIMER UN INVESTISSEMENT"""
    
    user_id = g.user_id
    
    investment = Investment.query.filter_by(
        user_id=user_id,
        investment_id=investment_id
    ).first()
    
    if not investment:
        return jsonify({
            'error': 'Investissement non trouvé',
            'message': 'Cet investissement n\'existe pas ou ne vous appartient pas'
        }), 404
    
    db.session.delete(investment)
    db.session.commit()
    
    return jsonify({
        'message': 'Investissement supprimé avec succès'
    }), 200


# ==============================================================
# ROUTE 6 : LISTER LES TRANSACTIONS D'UN INVESTISSEMENT
# ==============================================================
@investments_bp.route('/<int:investment_id>/transactions', methods=['GET'])
@token_required
def get_transactions(investment_id):
    """LISTER TOUTES LES TRANSACTIONS D'UN INVESTISSEMENT"""
    
    user_id = g.user_id
    
    investment = Investment.query.filter_by(
        user_id=user_id,
        investment_id=investment_id
    ).first()
    
    if not investment:
        return jsonify({
            'error': 'Investissement non trouvé',
            'message': 'Cet investissement n\'existe pas ou ne vous appartient pas'
        }), 404
    
    transactions = InvestmentTransaction.query.filter_by(
        investment_id=investment_id
    ).order_by(desc(InvestmentTransaction.transaction_date)).all()
    
    result = []
    for trans in transactions:
        trans_dict = trans.to_dict()
        trans_dict['signed_amount'] = trans.get_signed_amount()
        result.append(trans_dict)
    
    return jsonify(result), 200


# ==============================================================
# ROUTE 7 : AJOUTER UNE TRANSACTION (POST /api/investments/transactions)
# ==============================================================
@investments_bp.route('/transactions', methods=['POST'])
@token_required
def add_transaction():
    """AJOUTER UNE TRANSACTION À UN INVESTISSEMENT"""
    
    user_id = g.user_id
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = InvestmentTransactionCreateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    investment = Investment.query.filter_by(
        user_id=user_id,
        investment_id=data['investment_id']
    ).first()
    
    if not investment:
        return jsonify({
            'error': 'Investissement non trouvé',
            'message': 'Cet investissement n\'existe pas ou ne vous appartient pas'
        }), 404
    
    try:
        new_transaction = InvestmentTransaction(
            investment_id=data['investment_id'],
            user_id=user_id,
            transaction_type=data['transaction_type'],
            amount=data['amount'],
            transaction_date=data['transaction_date'],
            notes=data.get('notes')
        )
        
        db.session.add(new_transaction)
        db.session.commit()
        
        force_update_investment_value(data['investment_id'])
        
        return jsonify({
            'inv_trans_id': new_transaction.inv_trans_id,
            'message': 'Transaction ajoutée avec succès'
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'error': 'Erreur serveur',
            'message': str(e)
        }), 500


# ==============================================================
# ROUTE 8 : SUPPRIMER UNE TRANSACTION (DELETE /api/investments/transactions/<id>)
# ==============================================================
@investments_bp.route('/transactions/<int:trans_id>', methods=['DELETE'])
@token_required
def delete_transaction(trans_id):
    """SUPPRIMER UNE TRANSACTION"""
    
    user_id = g.user_id
    
    transaction = InvestmentTransaction.query.filter_by(
        user_id=user_id,
        inv_trans_id=trans_id
    ).first()
    
    if not transaction:
        return jsonify({
            'error': 'Transaction non trouvée',
            'message': 'Cette transaction n\'existe pas ou ne vous appartient pas'
        }), 404
    
    investment_id = transaction.investment_id
    
    db.session.delete(transaction)
    db.session.commit()
    
    force_update_investment_value(investment_id)
    
    return jsonify({
        'message': 'Transaction supprimée avec succès'
    }), 200


# ==============================================================
# ROUTE 9 : SIMULER UN INVESTISSEMENT (POST /api/investments/simulate)
# ==============================================================
@investments_bp.route('/simulate', methods=['POST'])
@token_required
def simulate_investment():
    """SIMULER LA VALEUR FUTURE D'UN INVESTISSEMENT"""
    
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = InvestmentSimulationSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    amount = float(data['amount_invested'])
    rate = float(data['estimated_return_rate'])
    months = data['duration_months']
    scenario = data.get('scenario', 'realistic')
    
    future_value = simulate_investment_scenario(amount, rate, months, scenario)
    
    return jsonify({
        'amount_invested': round(amount, 2),
        'future_value': round(future_value, 2),
        'total_return': round(future_value - amount, 2),
        'return_percent': round(((future_value - amount) / amount) * 100, 2),
        'monthly_contribution': 0,
        'scenario': scenario
    }), 200


# ==============================================================
# ROUTE 10 : SIMULER AVEC VERSEMENTS MENSUELS
# ==============================================================
@investments_bp.route('/simulate-monthly', methods=['POST'])
@token_required
def simulate_with_monthly_contributions():
    """SIMULER AVEC DES VERSEMENTS MENSUELS"""
    
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    amount = float(data.get('amount_invested', 0))
    monthly = float(data.get('monthly_contribution', 0))
    rate = float(data.get('estimated_return_rate', 0))
    months = data.get('duration_months', 0)
    
    if amount <= 0 and monthly <= 0:
        return jsonify({
            'error': 'Données invalides',
            'message': 'Au moins un montant initial ou un versement mensuel est requis'
        }), 400
    
    if months <= 0:
        return jsonify({
            'error': 'Données invalides',
            'message': 'La durée doit être positive'
        }), 400
    
    monthly_rate = (rate / 100) / 12
    principal_future = amount * ((1 + monthly_rate) ** months)
    
    if monthly_rate > 0:
        contributions_future = monthly * (((1 + monthly_rate) ** months - 1) / monthly_rate)
    else:
        contributions_future = monthly * months
    
    future_value = principal_future + contributions_future
    total_contributions = amount + (monthly * months)
    
    return jsonify({
        'amount_invested': round(amount, 2),
        'monthly_contribution': round(monthly, 2),
        'future_value': round(future_value, 2),
        'total_contributions': round(total_contributions, 2),
        'total_return': round(future_value - total_contributions, 2),
        'return_percent': round(((future_value - total_contributions) / total_contributions) * 100, 2) if total_contributions > 0 else 0,
        'duration_months': months
    }), 200


# ==============================================================
# ROUTE 11 : STATISTIQUES DE DIVERSIFICATION
# ==============================================================
@investments_bp.route('/diversification', methods=['GET'])
@token_required
def get_diversification():
    """ANALYSE LA DIVERSIFICATION DU PORTEFEUILLE"""
    
    user_id = g.user_id
    diversification = get_portfolio_diversification(user_id)
    
    return jsonify(diversification), 200


# ==============================================================
# ROUTE 12 : FORCER LA MISE À JOUR DE LA VALEUR ACTUELLE
# ==============================================================
@investments_bp.route('/update-all-values', methods=['POST'])
@token_required
def update_all_values():
    """FORCER LA MISE À JOUR DE TOUS LES INVESTISSEMENTS"""
    
    try:
        db.session.execute(text("CALL UpdateAllInvestmentsValue()"))
        db.session.commit()
        
        return jsonify({
            'message': 'Tous les investissements ont été mis à jour avec succès'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'error': 'Erreur lors de la mise à jour',
            'message': str(e)
        }), 500


# ==============================================================
# ROUTE 13 : RÉSUMÉ POUR LE DASHBOARD (GET /api/investments/summary)
# ==============================================================
@investments_bp.route('/summary', methods=['GET'])
@token_required
def get_investment_summary():
    """RÉSUMÉ DES INVESTISSEMENTS POUR LE DASHBOARD"""
    
    user_id = g.user_id
    investments = Investment.query.filter_by(user_id=user_id).all()
    
    total_invested = 0
    total_current_value = 0
    active_count = 0
    mature_count = 0
    
    for inv in investments:
        invested = float(inv.amount_invested)
        current = float(inv.current_value) if inv.current_value else invested
        
        total_invested += invested
        total_current_value += current
        
        if inv.get_maturity_date() > date.today():
            active_count += 1
        else:
            mature_count += 1
    
    total_return = total_current_value - total_invested
    return_percent = (total_return / total_invested * 100) if total_invested > 0 else 0
    
    return jsonify({
        'total_invested': round(total_invested, 2),
        'total_current_value': round(total_current_value, 2),
        'total_return': round(total_return, 2),
        'return_percent': round(return_percent, 2),
        'active_investments': active_count,
        'mature_investments': mature_count
    }), 200

# ===================================================================
# NOTE SUR L'ÉVÉNEMENT MYSQL POUR LES ALERTES D'ÉCHÉANCE
# ===================================================================
#
# Pour que les alertes d'échéance fonctionnent, vous DEVEZ exécuter
# le script SQL suivant dans phpMyAdmin :
#
# ===================================================================
# 
# DROP EVENT IF EXISTS daily_check_investment_maturity;
# 
# DELIMITER //
# 
# CREATE EVENT daily_check_investment_maturity
# ON SCHEDULE EVERY 1 DAY
# STARTS CURRENT_DATE + INTERVAL 1 HOUR
# COMMENT 'Vérifie les investissements proches de l échéance et crée des alertes'
# DO
# BEGIN
#     DECLARE v_investment_id INT;
#     DECLARE v_user_id VARCHAR(7);
#     DECLARE v_investment_type VARCHAR(50);
#     DECLARE v_maturity_date DATE;
#     DECLARE v_days_left INT;
#     DECLARE v_done BOOLEAN DEFAULT FALSE;
#     
#     DECLARE inv_cursor CURSOR FOR
#         SELECT 
#             investment_id,
#             user_id,
#             investment_type,
#             DATE_ADD(start_date, INTERVAL duration_months MONTH) AS maturity_date
#         FROM investments
#         WHERE duration_months > 0;
#     
#     DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
#     
#     OPEN inv_cursor;
#     
#     read_loop: LOOP
#         FETCH inv_cursor INTO v_investment_id, v_user_id, v_investment_type, v_maturity_date;
#         
#         IF v_done THEN
#             LEAVE read_loop;
#         END IF;
#         
#         SET v_days_left = DATEDIFF(v_maturity_date, CURDATE());
#         
#         IF v_days_left IN (30, 7, 3, 2, 1, 0) AND v_days_left >= 0 THEN
#             SET @alert_exists = 0;
#             
#             SELECT COUNT(*) INTO @alert_exists
#             FROM alerts
#             WHERE user_id = v_user_id
#             AND alert_type = 'investment_maturity'
#             AND reference_id = v_investment_id
#             AND DATE(created_at) = CURDATE();
#             
#             IF @alert_exists = 0 THEN
#                 INSERT INTO alerts (user_id, alert_type, message, reference_id, is_read)
#                 VALUES (
#                     v_user_id,
#                     'investment_maturity',
#                     CONCAT('📈 Votre investissement ', v_investment_type, ' arrive à échéance dans ', v_days_left, IF(v_days_left <= 1, ' jour', ' jours')),
#                     v_investment_id,
#                     FALSE
#                 );
#             END IF;
#         END IF;
#     END LOOP;
#     
#     CLOSE inv_cursor;
# END //
# 
# DELIMITER ;
# 
# SET GLOBAL event_scheduler = ON;
#
# ===================================================================

# ===================================================================
# FIN DE routes/investments.py
# ===================================================================