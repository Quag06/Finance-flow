# ===================================================================
# routes/expenses.py - Gestion des dépenses (CRUD complet)
# AUTEUR : Quick Agur
# DATE : 2026-05-29
# VERSION : 3.0 (AJOUT DES ALERTES BUDGET)
# ===================================================================
# BUT : Gérer les dépenses des utilisateurs (CRUD complet)
#       AVEC création automatique d'alertes en cas de dépassement de budget
#
# ROUTES DISPONIBLES :
#   POST   /api/expenses           - Ajouter une dépense + alerte budget
#   GET    /api/expenses           - Lister les dépenses
#   GET    /api/expenses/<id>      - Détail d'une dépense
#   PUT    /api/expenses/<id>      - Modifier une dépense
#   DELETE /api/expenses/<id>      - Supprimer une dépense
# ===================================================================
# EXPLICATION POUR DÉBUTANT (dans 2 ans) :
#
#   CE QUI A ÉTÉ AJOUTÉ DANS CETTE VERSION :
#     1. Vérification du budget après chaque ajout de dépense
#     2. Création automatique d'une alerte si le budget est dépassé
#     3. L'alerte est stockée dans la table 'alerts'
#     4. L'utilisateur verra l'alerte dans son tableau de bord
#
#   COMMENT ÇA MARCHE POUR L'ALERTE BUDGET ?
#     1. On récupère la règle budgétaire pour la catégorie
#     2. On calcule le total des dépenses du mois
#     3. Si le total dépasse le budget → création d'une alerte
#
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Toutes les routes sont protégées par @token_required
#   2. Validation des données avec Marshmallow
#   3. Requêtes SQL paramétrées (anti-injection)
#   4. Gestion des erreurs avec rollback
# ===================================================================

from flask import Blueprint, request, jsonify, g
from sqlalchemy import text, desc
from core.database import db
from models.expense import Expense
from schemas.expense_schema import ExpenseCreateSchema, ExpenseUpdateSchema
from middleware.auth import token_required
from services.notification_service import create_alert, format_budget_warning_message
from datetime import date

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
expenses_bp = Blueprint('expenses', __name__, url_prefix='/api')


# ==============================================================
# FONCTION UTILITAIRE : RÉCUPÉRER LA DEVISE DE L'UTILISATEUR
# ==============================================================
def get_user_currency(user_id):
    """Récupère la devise préférée de l'utilisateur (EUR par défaut)"""
    result = db.session.execute(
        text("SELECT currency FROM user_preferences WHERE user_id = :user_id"),
        {'user_id': user_id}
    ).fetchone()
    return result[0] if result else 'EUR'


# ==============================================================
# FONCTION UTILITAIRE : VÉRIFIER LE BUDGET ET CRÉER UNE ALERTE
# ==============================================================
def check_budget_and_alert(user_id, category_id, amount, expense_id, expense_date=None):
    """
    Vérifie si le budget de la catégorie est dépassé et crée une alerte si nécessaire.
    
    PARAMÈTRES :
        user_id     : ID de l'utilisateur
        category_id : ID de la catégorie
        amount      : Montant de la nouvelle dépense
        expense_id  : ID de la dépense (pour référence dans l'alerte)
        expense_date: Date de la dépense (défaut: aujourd'hui)
    
    RETOURNE : True si une alerte a été créée, False sinon
    """
    
    if expense_date is None:
        expense_date = date.today()
    
    try:
        # ----------------------------------------------------------
        # ÉTAPE 1 : Récupérer la règle budgétaire
        # ----------------------------------------------------------
        budget_rule = db.session.execute(
            text("""
                SELECT max_amount, period
                FROM budget_rules
                WHERE user_id = :user_id 
                AND category_id = :category_id
                AND is_active = TRUE
            """),
            {'user_id': user_id, 'category_id': category_id}
        ).fetchone()
        
        # Si pas de règle budgétaire, pas d'alerte
        if not budget_rule:
            return False
        
        # ----------------------------------------------------------
        # ÉTAPE 2 : Définir la période (mois en cours par défaut)
        # ----------------------------------------------------------
        period_start = f"{expense_date.year}-{expense_date.month:02d}-01"
        
        # ----------------------------------------------------------
        # ÉTAPE 3 : Calculer le total déjà dépensé ce mois-ci
        # ----------------------------------------------------------
        total_spent = db.session.execute(
            text("""
                SELECT COALESCE(SUM(amount), 0)
                FROM expenses
                WHERE user_id = :user_id
                AND category_id = :category_id
                AND expense_date >= :period_start
                AND expense_id != :expense_id
            """),
            {
                'user_id': user_id,
                'category_id': category_id,
                'period_start': period_start,
                'expense_id': expense_id
            }
        ).fetchone()[0]
        
        # ----------------------------------------------------------
        # ÉTAPE 4 : Vérifier si le budget est dépassé
        # ----------------------------------------------------------
        new_total = total_spent + amount
        max_amount = float(budget_rule.max_amount)
        
        if new_total > max_amount:
            # Récupérer le nom de la catégorie
            category = db.session.execute(
                text("SELECT category_name FROM categories WHERE category_id = :category_id"),
                {'category_id': category_id}
            ).fetchone()
            category_name = category[0] if category else "Catégorie"
            
            # Récupérer la devise
            currency = get_user_currency(user_id)
            
            # Formater le message d'alerte
            message = format_budget_warning_message(
                category_name=category_name,
                max_amount=max_amount,
                spent_amount=total_spent,
                new_amount=amount,
                currency=currency
            )
            
            # Créer l'alerte
            create_alert(
                user_id=user_id,
                alert_type='budget_warning',
                message=message,
                reference_id=expense_id
            )
            
            print(f"📢 Alerte budget créée pour {user_id} - {category_name}")
            return True
        
        return False
        
    except Exception as e:
        # Ne pas bloquer l'application si l'alerte échoue
        print(f"⚠️ Erreur lors de la vérification budget: {e}")
        return False


# ==============================================================
# ROUTE 1 : AJOUTER UNE DÉPENSE (POST /api/expenses)
# ==============================================================

@expenses_bp.route('/expenses', methods=['POST'])
@token_required
def create_expense():
    """
    AJOUTER UNE DÉPENSE + ALERTE BUDGET SI NÉCESSAIRE
    
    ATTENDU (JSON dans le body) :
        {
            "category_name": "Alimentation",
            "amount": 45.90,
            "description": "Courses Carrefour",
            "expense_date": "2026-05-16",
            "location": "Carrefour Bercy",
            "payment_method": "card"
        }
    
    RETOURNE (201 Created) :
        {
            "expense_id": 1,
            "message": "Dépense ajoutée avec succès"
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
    schema = ExpenseCreateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    try:
        # ----------------------------------------------------------
        # Récupérer l'ID de la catégorie
        # ----------------------------------------------------------
        category = db.session.execute(
            text("SELECT category_id FROM categories WHERE category_name = :name AND category_type = 'expense'"),
            {'name': data['category_name']}
        ).fetchone()
        
        if not category:
            return jsonify({
                'error': 'Catégorie invalide',
                'message': f"La catégorie '{data['category_name']}' n'existe pas pour les dépenses"
            }), 400
        
        # ----------------------------------------------------------
        # Créer la dépense
        # ----------------------------------------------------------
        new_expense = Expense(
            user_id=user_id,
            category_id=category.category_id,
            amount=data['amount'],
            description=data.get('description'),
            expense_date=data['expense_date'],
            location=data.get('location'),
            payment_method=data.get('payment_method', 'card')
        )
        
        db.session.add(new_expense)
        db.session.commit()
        
        # ----------------------------------------------------------
        # VÉRIFIER LE BUDGET ET CRÉER UNE ALERTE SI NÉCESSAIRE
        # ----------------------------------------------------------
        check_budget_and_alert(
            user_id=user_id,
            category_id=category.category_id,
            amount=data['amount'],
            expense_id=new_expense.expense_id,
            expense_date=data['expense_date']
        )
        
        return jsonify({
            'expense_id': new_expense.expense_id,
            'message': 'Dépense ajoutée avec succès'
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'error': 'Erreur serveur',
            'message': str(e)
        }), 500


# ==============================================================
# ROUTE 2 : LISTER LES DÉPENSES (GET /api/expenses)
# ==============================================================

@expenses_bp.route('/expenses', methods=['GET'])
@token_required
def get_expenses():
    """
    LISTER LES DÉPENSES AVEC PAGINATION
    
    PARAMÈTRES (query string) :
        page        : numéro de page (défaut: 1)
        per_page    : éléments par page (défaut: 20, max: 100)
        start_date  : date de début (YYYY-MM-DD)
        end_date    : date de fin (YYYY-MM-DD)
        category_id : ID de la catégorie
        sort_by     : champ de tri (expense_date, amount, created_at)
        order       : asc ou desc
    """
    
    user_id = g.user_id
    
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    category_id = request.args.get('category_id', type=int)
    sort_by = request.args.get('sort_by', 'expense_date')
    order = request.args.get('order', 'desc')
    
    if per_page > 100:
        per_page = 100
    
    query = Expense.query.filter_by(user_id=user_id)
    
    if start_date:
        query = query.filter(Expense.expense_date >= start_date)
    if end_date:
        query = query.filter(Expense.expense_date <= end_date)
    if category_id:
        query = query.filter(Expense.category_id == category_id)
    
    if order == 'desc':
        query = query.order_by(desc(getattr(Expense, sort_by)))
    else:
        query = query.order_by(getattr(Expense, sort_by))
    
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    
    # Récupérer les noms des catégories
    expenses = []
    for expense in pagination.items:
        category = db.session.execute(
            text("SELECT category_name FROM categories WHERE category_id = :category_id"),
            {'category_id': expense.category_id}
        ).fetchone()
        
        expenses.append({
            'expense_id': expense.expense_id,
            'amount': float(expense.amount),
            'description': expense.description,
            'expense_date': expense.expense_date.isoformat(),
            'location': expense.location,
            'payment_method': expense.payment_method,
            'category_id': expense.category_id,
            'category_name': category[0] if category else 'N/A',
            'created_at': expense.created_at.isoformat() if expense.created_at else None
        })
    
    return jsonify({
        'expenses': expenses,
        'total': pagination.total,
        'page': page,
        'per_page': per_page,
        'pages': pagination.pages
    }), 200


# ==============================================================
# ROUTE 3 : DÉTAIL D'UNE DÉPENSE (GET /api/expenses/<id>)
# ==============================================================

@expenses_bp.route('/expenses/<int:expense_id>', methods=['GET'])
@token_required
def get_expense(expense_id):
    """DÉTAIL D'UNE DÉPENSE"""
    
    user_id = g.user_id
    
    expense = Expense.query.filter_by(
        user_id=user_id,
        expense_id=expense_id
    ).first()
    
    if not expense:
        return jsonify({
            'error': 'Dépense non trouvée',
            'message': 'Cette dépense n\'existe pas ou ne vous appartient pas'
        }), 404
    
    category = db.session.execute(
        text("SELECT category_name FROM categories WHERE category_id = :category_id"),
        {'category_id': expense.category_id}
    ).fetchone()
    
    return jsonify({
        'expense_id': expense.expense_id,
        'amount': float(expense.amount),
        'description': expense.description,
        'expense_date': expense.expense_date.isoformat(),
        'location': expense.location,
        'payment_method': expense.payment_method,
        'category_id': expense.category_id,
        'category_name': category[0] if category else 'N/A',
        'created_at': expense.created_at.isoformat() if expense.created_at else None,
        'updated_at': expense.updated_at.isoformat() if expense.updated_at else None
    }), 200


# ==============================================================
# ROUTE 4 : MODIFIER UNE DÉPENSE (PUT /api/expenses/<id>)
# ==============================================================

@expenses_bp.route('/expenses/<int:expense_id>', methods=['PUT'])
@token_required
def update_expense(expense_id):
    """MODIFIER UNE DÉPENSE"""
    
    user_id = g.user_id
    
    expense = Expense.query.filter_by(
        user_id=user_id,
        expense_id=expense_id
    ).first()
    
    if not expense:
        return jsonify({
            'error': 'Dépense non trouvée',
            'message': 'Cette dépense n\'existe pas ou ne vous appartient pas'
        }), 404
    
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    schema = ExpenseUpdateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    if 'category_id' in data:
        expense.category_id = data['category_id']
    if 'amount' in data:
        expense.amount = data['amount']
    if 'description' in data:
        expense.description = data['description']
    if 'expense_date' in data:
        expense.expense_date = data['expense_date']
    if 'location' in data:
        expense.location = data['location']
    if 'payment_method' in data:
        expense.payment_method = data['payment_method']
    
    db.session.commit()
    
    return jsonify({
        'expense_id': expense.expense_id,
        'amount': float(expense.amount),
        'description': expense.description,
        'expense_date': expense.expense_date.isoformat(),
        'location': expense.location,
        'payment_method': expense.payment_method,
        'category_id': expense.category_id,
        'message': 'Dépense modifiée avec succès'
    }), 200


# ==============================================================
# ROUTE 5 : SUPPRIMER UNE DÉPENSE (DELETE /api/expenses/<id>)
# ==============================================================

@expenses_bp.route('/expenses/<int:expense_id>', methods=['DELETE'])
@token_required
def delete_expense(expense_id):
    """SUPPRIMER UNE DÉPENSE"""
    
    user_id = g.user_id
    
    expense = Expense.query.filter_by(
        user_id=user_id,
        expense_id=expense_id
    ).first()
    
    if not expense:
        return jsonify({
            'error': 'Dépense non trouvée',
            'message': 'Cette dépense n\'existe pas ou ne vous appartient pas'
        }), 404
    
    db.session.delete(expense)
    db.session.commit()
    
    return jsonify({
        'message': 'Dépense supprimée avec succès'
    }), 200

# ===================================================================
# FIN DE routes/expenses.py
# ===================================================================