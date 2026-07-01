# ===================================================================
# routes/savings.py - Gestion de l'épargne (objectifs + versements)
# AUTEUR : [mon nom]
# DATE : 2026-05-29
# VERSION : 3.0 (AJOUT DES ALERTES OBJECTIF ATTEINT)
# ===================================================================
# BUT : Gérer les objectifs d'épargne et les versements associés.
#       AVEC création automatique d'alertes quand un objectif est atteint.
#
# ROUTES DISPONIBLES :
#   POST   /api/savings/goals                 - Créer un objectif
#   GET    /api/savings/goals                 - Lister les objectifs
#   GET    /api/savings/goals/<id>            - Détail d'un objectif
#   PUT    /api/savings/goals/<id>            - Modifier un objectif
#   DELETE /api/savings/goals/<id>            - Supprimer un objectif
#   POST   /api/savings/transactions          - Ajouter un versement + alerte
#   GET    /api/savings/goals/<id>/transactions- Lister les versements
#   DELETE /api/savings/transactions/<id>     - Supprimer un versement
# ===================================================================
# EXPLICATION POUR DÉBUTANT (dans 2 ans) :
#
#   CE QUI A ÉTÉ AJOUTÉ DANS CETTE VERSION :
#     1. Vérification si l'objectif est atteint après chaque versement
#     2. Création automatique d'une alerte de félicitations
#     3. L'alerte est stockée dans la table 'alerts'
#     4. L'utilisateur verra une notification "Objectif atteint ! 🎉"
#
#   COMMENT ÇA MARCHE POUR L'ALERTE ?
#     1. On ajoute un versement
#     2. On calcule le nouveau montant total
#     3. Si total >= objectif ET qu'aucune alerte n'existe déjà
#     4. On crée une alerte "Félicitations !"
#
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Toutes les routes sont protégées par @token_required
#   2. Validation des données avec Marshmallow
#   3. Requêtes SQL paramétrées (anti-injection)
#   4. Gestion des erreurs avec rollback
#   5. Vérification des doublons d'alertes
# ===================================================================

from flask import Blueprint, request, jsonify, g
from sqlalchemy import desc
from sqlalchemy.sql import text
from core.database import db
from models.savings_goal import SavingsGoal
from models.savings_transaction import SavingsTransaction
from schemas.savings_schema import (
    SavingsGoalCreateSchema, SavingsGoalUpdateSchema, SavingsTransactionSchema
)
from middleware.auth import token_required
from services.notification_service import create_alert, format_goal_achieved_message
from datetime import date

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
savings_bp = Blueprint('savings', __name__, url_prefix='/api/savings')


# ==============================================================
# FONCTION UTILITAIRE : VÉRIFIER SI OBJECTIF ATTEINT ET CRÉER ALERTE
# ==============================================================
def check_goal_achieved_and_alert(user_id, goal_id, goal_name, target_amount, current_amount):
    """
    Vérifie si un objectif vient d'être atteint et crée une alerte de félicitations.
    
    PARAMÈTRES :
        user_id       : ID de l'utilisateur
        goal_id       : ID de l'objectif
        goal_name     : Nom de l'objectif
        target_amount : Montant cible
        current_amount: Montant actuel (après le versement)
    
    RETOURNE : True si une alerte a été créée, False sinon
    """
    
    # Vérifier si l'objectif est atteint
    if current_amount < target_amount:
        return False
    
    try:
        # ----------------------------------------------------------
        # Vérifier si une alerte existe déjà pour cet objectif
        # (Évite les doublons si plusieurs versements en une fois)
        # ----------------------------------------------------------
        existing_alert = db.session.execute(
            text("""
                SELECT 1 FROM alerts
                WHERE user_id = :user_id
                AND alert_type = 'goal_achieved'
                AND reference_id = :goal_id
                AND is_deleted = FALSE
            """),
            {'user_id': user_id, 'goal_id': goal_id}
        ).fetchone()
        
        if existing_alert:
            return False  # Alerte déjà créée
        
        # ----------------------------------------------------------
        # Formater le message de félicitations
        # ----------------------------------------------------------
        message = format_goal_achieved_message(
            goal_name=goal_name,
            target_amount=float(target_amount)
        )
        
        # ----------------------------------------------------------
        # Créer l'alerte
        # ----------------------------------------------------------
        create_alert(
            user_id=user_id,
            alert_type='goal_achieved',
            message=message,
            reference_id=goal_id
        )
        
        print(f"🎉 Alerte objectif atteint créée pour {user_id} - {goal_name}")
        return True
        
    except Exception as e:
        print(f"⚠️ Erreur lors de la création de l'alerte objectif: {e}")
        return False


# ==============================================================
# SECTION 1 : OBJECTIFS D'ÉPARGNE (CRUD)
# ==============================================================

# --------------------------------------------------------------
# ROUTE 1.1 : CRÉER UN OBJECTIF (POST /api/savings/goals)
# --------------------------------------------------------------
@savings_bp.route('/goals', methods=['POST'])
@token_required
def create_goal():
    """
    CRÉER UN OBJECTIF D'ÉPARGNE
    
    ATTENDU (JSON) :
        {
            "goal_name": "Voyage au Japon",
            "goal_type": "voyage",
            "target_amount": 3000.00,
            "deadline": "2027-06-01",
            "notes": "Prévoir vol + hôtel"
        }
    """
    
    user_id = g.user_id
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    # Valider les données
    schema = SavingsGoalCreateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    # Vérifier que la date limite est dans le futur
    if data['deadline'] <= str(date.today()):
        return jsonify({
            'error': 'Date invalide',
            'message': 'La date limite doit être dans le futur'
        }), 400
    
    try:
        new_goal = SavingsGoal(
            user_id=user_id,
            goal_name=data['goal_name'],
            goal_type=data['goal_type'],
            target_amount=data['target_amount'],
            current_amount=0.00,
            deadline=data['deadline'],
            notes=data.get('notes')
        )
        
        db.session.add(new_goal)
        db.session.commit()
        
        return jsonify({
            'goal_id': new_goal.goal_id,
            'message': 'Objectif créé avec succès'
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'error': 'Erreur serveur',
            'message': str(e)
        }), 500


# --------------------------------------------------------------
# ROUTE 1.2 : LISTER LES OBJECTIFS (GET /api/savings/goals)
# --------------------------------------------------------------
@savings_bp.route('/goals', methods=['GET'])
@token_required
def get_goals():
    """LISTER TOUS LES OBJECTIFS D'ÉPARGNE"""
    
    user_id = g.user_id
    goals = SavingsGoal.get_user_goals(user_id)
    
    return jsonify([goal.to_dict() for goal in goals]), 200


# --------------------------------------------------------------
# ROUTE 1.3 : DÉTAIL D'UN OBJECTIF (GET /api/savings/goals/<id>)
# --------------------------------------------------------------
@savings_bp.route('/goals/<int:goal_id>', methods=['GET'])
@token_required
def get_goal(goal_id):
    """DÉTAIL D'UN OBJECTIF SPÉCIFIQUE"""
    
    user_id = g.user_id
    
    goal = SavingsGoal.query.filter_by(
        user_id=user_id,
        goal_id=goal_id
    ).first()
    
    if not goal:
        return jsonify({
            'error': 'Objectif non trouvé',
            'message': 'Cet objectif n\'existe pas ou ne vous appartient pas'
        }), 404
    
    return jsonify(goal.to_dict()), 200


# --------------------------------------------------------------
# ROUTE 1.4 : MODIFIER UN OBJECTIF (PUT /api/savings/goals/<id>)
# --------------------------------------------------------------
@savings_bp.route('/goals/<int:goal_id>', methods=['PUT'])
@token_required
def update_goal(goal_id):
    """MODIFIER UN OBJECTIF D'ÉPARGNE"""
    
    user_id = g.user_id
    
    goal = SavingsGoal.query.filter_by(
        user_id=user_id,
        goal_id=goal_id
    ).first()
    
    if not goal:
        return jsonify({
            'error': 'Objectif non trouvé',
            'message': 'Cet objectif n\'existe pas ou ne vous appartient pas'
        }), 404
    
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = SavingsGoalUpdateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    if 'goal_name' in data:
        goal.goal_name = data['goal_name']
    if 'goal_type' in data:
        goal.goal_type = data['goal_type']
    if 'target_amount' in data:
        goal.target_amount = data['target_amount']
    if 'deadline' in data:
        if data['deadline'] <= str(date.today()):
            return jsonify({
                'error': 'Date invalide',
                'message': 'La date limite doit être dans le futur'
            }), 400
        goal.deadline = data['deadline']
    if 'notes' in data:
        goal.notes = data['notes']
    
    db.session.commit()
    
    return jsonify({
        **goal.to_dict(),
        'message': 'Objectif modifié avec succès'
    }), 200


# --------------------------------------------------------------
# ROUTE 1.5 : SUPPRIMER UN OBJECTIF (DELETE /api/savings/goals/<id>)
# --------------------------------------------------------------
@savings_bp.route('/goals/<int:goal_id>', methods=['DELETE'])
@token_required
def delete_goal(goal_id):
    """SUPPRIMER UN OBJECTIF D'ÉPARGNE"""
    
    user_id = g.user_id
    
    goal = SavingsGoal.query.filter_by(
        user_id=user_id,
        goal_id=goal_id
    ).first()
    
    if not goal:
        return jsonify({
            'error': 'Objectif non trouvé',
            'message': 'Cet objectif n\'existe pas ou ne vous appartient pas'
        }), 404
    
    db.session.delete(goal)
    db.session.commit()
    
    return jsonify({
        'message': 'Objectif supprimé avec succès'
    }), 200


# ==============================================================
# SECTION 2 : VERSEMENTS D'ÉPARGNE
# ==============================================================

# --------------------------------------------------------------
# ROUTE 2.1 : AJOUTER UN VERSEMENT (POST /api/savings/transactions)
# --------------------------------------------------------------
@savings_bp.route('/transactions', methods=['POST'])
@token_required
def add_transaction():
    """
    AJOUTER UN VERSEMENT D'ÉPARGNE
    AVEC CRÉATION D'ALERTE SI L'OBJECTIF EST ATTEINT
    
    ATTENDU (JSON) :
        {
            "goal_id": 1,
            "amount": 500.00,
            "transaction_date": "2026-05-16",
            "notes": "Virement mensuel"
        }
    """
    
    user_id = g.user_id
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = SavingsTransactionSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    # Vérifier que l'objectif existe et appartient à l'utilisateur
    goal = SavingsGoal.query.filter_by(
        user_id=user_id,
        goal_id=data['goal_id']
    ).first()
    
    if not goal:
        return jsonify({
            'error': 'Objectif non trouvé',
            'message': 'Cet objectif n\'existe pas ou ne vous appartient pas'
        }), 404
    
    # Vérifier que la date n'est pas dans le futur
    if data['transaction_date'] > str(date.today()):
        return jsonify({
            'error': 'Date invalide',
            'message': 'La date du versement ne peut pas être dans le futur'
        }), 400
    
    try:
        # ----------------------------------------------------------
        # Sauvegarder l'ancien montant (pour savoir si objectif atteint)
        # ----------------------------------------------------------
        old_current_amount = float(goal.current_amount)
        
        # ----------------------------------------------------------
        # Créer le versement
        # ----------------------------------------------------------
        transaction = SavingsTransaction(
            goal_id=data['goal_id'],
            user_id=user_id,
            amount=data['amount'],
            transaction_date=data['transaction_date'],
            notes=data.get('notes')
        )
        
        db.session.add(transaction)
        db.session.commit()
        
        # ----------------------------------------------------------
        # VÉRIFIER SI L'OBJECTIF EST ATTEINT ET CRÉER UNE ALERTE
        # ----------------------------------------------------------
        # Recharger l'objectif pour avoir la valeur actualisée
        db.session.refresh(goal)
        new_current_amount = float(goal.current_amount)
        target_amount = float(goal.target_amount)
        
        # Si l'objectif vient d'être atteint (ancien < target <= nouveau)
        if old_current_amount < target_amount <= new_current_amount:
            check_goal_achieved_and_alert(
                user_id=user_id,
                goal_id=goal.goal_id,
                goal_name=goal.goal_name,
                target_amount=target_amount,
                current_amount=new_current_amount
            )
        
        return jsonify({
            'saving_id': transaction.saving_id,
            'message': 'Versement ajouté avec succès'
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'error': 'Erreur serveur',
            'message': str(e)
        }), 500


# --------------------------------------------------------------
# ROUTE 2.2 : LISTER LES VERSEMENTS D'UN OBJECTIF
# --------------------------------------------------------------
@savings_bp.route('/goals/<int:goal_id>/transactions', methods=['GET'])
@token_required
def get_transactions(goal_id):
    """LISTER TOUS LES VERSEMENTS D'UN OBJECTIF SPÉCIFIQUE"""
    
    user_id = g.user_id
    
    # Vérifier que l'objectif existe et appartient à l'utilisateur
    goal = SavingsGoal.query.filter_by(
        user_id=user_id,
        goal_id=goal_id
    ).first()
    
    if not goal:
        return jsonify({
            'error': 'Objectif non trouvé',
            'message': 'Cet objectif n\'existe pas ou ne vous appartient pas'
        }), 404
    
    transactions = SavingsTransaction.query.filter_by(
        goal_id=goal_id
    ).order_by(desc(SavingsTransaction.transaction_date)).all()
    
    return jsonify([t.to_dict() for t in transactions]), 200


# --------------------------------------------------------------
# ROUTE 2.3 : SUPPRIMER UN VERSEMENT (DELETE /api/savings/transactions/<id>)
# --------------------------------------------------------------
@savings_bp.route('/transactions/<int:saving_id>', methods=['DELETE'])
@token_required
def delete_transaction(saving_id):
    """SUPPRIMER UN VERSEMENT D'ÉPARGNE"""
    
    user_id = g.user_id
    
    transaction = SavingsTransaction.query.filter_by(
        user_id=user_id,
        saving_id=saving_id
    ).first()
    
    if not transaction:
        return jsonify({
            'error': 'Versement non trouvé',
            'message': 'Ce versement n\'existe pas ou ne vous appartient pas'
        }), 404
    
    db.session.delete(transaction)
    db.session.commit()
    
    return jsonify({
        'message': 'Versement supprimé avec succès'
    }), 200

# ===================================================================
# NOTE SUR LES TRIGGERS MYSQL EXISTANTS :
#   - after_insert_savings_transaction : met à jour current_amount
#   - after_delete_savings_transaction : met à jour current_amount
#   Ces triggers sont déjà dans votre base de données.
# ===================================================================
# FIN DE routes/savings.py
# ===================================================================