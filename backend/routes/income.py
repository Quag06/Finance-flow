# ===================================================================
# routes/income.py
# AUTEUR : Quick Agur
# DATE : 2026-05-26
# VERSION : 2.0 (CORRIGÉ - Ajout de category_id dans PUT)
# ===================================================================
# BUT : Gérer les revenus des utilisateurs (CRUD complet)
#       Routes : /api/income (GET, POST)
#                /api/income/<id> (GET, PUT, DELETE)
# ===================================================================
#
# EXPLICATION  :
#   CRUD = Create (créer), Read (lire), Update (modifier), Delete (supprimer)
#
#   Les revenus sont les entrées d'argent :
#     - Salaire
#     - Freelance / missions
#     - Cadeaux
#     - Remboursements
#     - Investissements (dividendes)
#
#   TOUTES CES ROUTES SONT PROTÉGÉES (nécessitent un token JWT valide)
# ===================================================================
# CORRECTION DANS CETTE VERSION :
#   ⭐ Ajout du champ 'category_id' dans la fonction update_income
#   ⭐ Permet au frontend de modifier la catégorie d'un revenu existant
# ===================================================================

from flask import Blueprint, request, jsonify, g
from sqlalchemy import text , desc
from core.database import db
from models.income import Income
from schemas.income_schema import IncomeCreateSchema, IncomeUpdateSchema
from middleware.auth import token_required

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
income_bp = Blueprint('income', __name__, url_prefix='/api')


# ==============================================================
# ROUTE 1 : AJOUTER UN REVENU (POST /api/income)
# ==============================================================

@income_bp.route('/income', methods=['POST'])
@token_required
def create_income():
    """
    AJOUTER UN REVENU
    
    ATTENDU (JSON dans le body) :
        {
            "category_name": "Salaire",        # Nom de la catégorie
            "amount": 2500.00,                 # Montant (positif)
            "source": "Société X",             # Optionnel
            "description": "Mai 2026",         # Optionnel
            "income_date": "2026-05-25",       # Format YYYY-MM-DD
            "is_recurring": true               # Optionnel (défaut: false)
        }
    
    RETOURNE (201 Created) :
        {
            "income_id": 1,
            "message": "Revenu ajouté avec succès"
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
    schema = IncomeCreateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    # ----------------------------------------------------------
    # Récupérer l'ID de la catégorie
    # ----------------------------------------------------------
    # On interroge la table categories pour trouver l'ID correspondant
    # au nom fourni et au type 'income'
    # ----------------------------------------------------------
    category = db.session.execute(
        text("SELECT category_id FROM categories WHERE category_name = :name AND category_type = 'income'"),
        {'name': data['category_name']}
    ).fetchone()
    
    if not category:
        return jsonify({
            'error': 'Catégorie invalide',
            'message': f"La catégorie '{data['category_name']}' n'existe pas pour les revenus"
        }), 400
    
    # ----------------------------------------------------------
    # Créer le revenu
    # ----------------------------------------------------------
    new_income = Income(
        user_id=user_id,
        category_id=category.category_id,
        amount=data['amount'],
        source=data.get('source'),
        description=data.get('description'),
        income_date=data['income_date'],
        is_recurring=data.get('is_recurring', False)
    )
    
    db.session.add(new_income)
    db.session.commit()
    
    # ----------------------------------------------------------
    # Note : Le trigger AFTER INSERT sur la table income
    #        insère automatiquement une ligne dans transactions_central
    # ----------------------------------------------------------
    
    return jsonify({
        'income_id': new_income.income_id,
        'message': 'Revenu ajouté avec succès'
    }), 201


# ==============================================================
# ROUTE 2 : LISTER LES REVENUS (GET /api/income)
# ==============================================================

@income_bp.route('/income', methods=['GET'])
@token_required
def get_incomes():
    """
    LISTER LES REVENUS
    
    PARAMÈTRES (query string) :
        page        : numéro de page (défaut: 1)
        per_page    : éléments par page (défaut: 20, max: 50)
        start_date  : date de début (YYYY-MM-DD)
        end_date    : date de fin (YYYY-MM-DD)
        category_id : ID de la catégorie
        sort_by     : champ de tri (income_date, amount, created_at)
        order       : asc ou desc
    
    RETOURNE :
        {
            "incomes": [ ... ],
            "total": 42,
            "page": 1,
            "per_page": 20,
            "pages": 3
        }
    """
    
    user_id = g.user_id
    
    # Récupérer les paramètres de l'URL
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    category_id = request.args.get('category_id', type=int)
    sort_by = request.args.get('sort_by', 'income_date')
    order = request.args.get('order', 'desc')
    
    # Sécurité : limiter le nombre d'éléments par page
    if per_page > 50:
        per_page = 50
    
    # Construire la requête
    query = Income.query.filter_by(user_id=user_id)
    
    # Filtres
    if start_date:
        query = query.filter(Income.income_date >= start_date)
    
    if end_date:
        query = query.filter(Income.income_date <= end_date)
    
    if category_id:
        query = query.filter(Income.category_id == category_id)
    
    # Tri
    if order == 'desc':
        query = query.order_by(desc(getattr(Income, sort_by)))
    else:
        query = query.order_by(getattr(Income, sort_by))
    
    # Pagination
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    
    # Formatage des résultats
    incomes = [income.to_dict() for income in pagination.items]
    
    return jsonify({
        'incomes': incomes,
        'total': pagination.total,
        'page': page,
        'per_page': per_page,
        'pages': pagination.pages
    }), 200


# ==============================================================
# ROUTE 3 : DÉTAIL D'UN REVENU (GET /api/income/<id>)
# ==============================================================

@income_bp.route('/income/<int:income_id>', methods=['GET'])
@token_required
def get_income(income_id):
    """
    DÉTAIL D'UN REVENU
    
    RETOURNE le revenu correspondant à l'ID
    """
    
    user_id = g.user_id
    
    income = Income.query.filter_by(
        user_id=user_id,
        income_id=income_id
    ).first()
    
    if not income:
        return jsonify({
            'error': 'Revenu non trouvé',
            'message': 'Ce revenu n\'existe pas ou ne vous appartient pas'
        }), 404
    
    return jsonify(income.to_dict()), 200


# ==============================================================
# ROUTE 4 : MODIFIER UN REVENU (PUT /api/income/<id>)
# ==============================================================
# ⭐⭐⭐ CORRECTION IMPORTANTE ⭐⭐⭐
#   Ajout du champ 'category_id' pour permettre la modification de la catégorie

@income_bp.route('/income/<int:income_id>', methods=['PUT'])
@token_required
def update_income(income_id):
    """
    MODIFIER UN REVENU
    
    ATTENDU (JSON) - tous les champs sont optionnels :
        {
            "category_id": 14,               # ID de la catégorie (NOUVEAU)
            "amount": 2600.00,
            "source": "Nouvel employeur",
            "description": "Juin 2026",
            "income_date": "2026-06-25",
            "is_recurring": true
        }
    """
    
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Vérifier que le revenu existe
    # ----------------------------------------------------------
    income = Income.query.filter_by(
        user_id=user_id,
        income_id=income_id
    ).first()
    
    if not income:
        return jsonify({
            'error': 'Revenu non trouvé',
            'message': 'Ce revenu n\'existe pas ou ne vous appartient pas'
        }), 404
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Lire le JSON envoyé par le client
    # ----------------------------------------------------------
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Valider les données avec Marshmallow
    # ----------------------------------------------------------
    schema = IncomeUpdateSchema()
    errors = schema.validate(data)
    
    if errors:
        return jsonify({
            'error': 'Données invalides',
            'message': errors
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Mettre à jour les champs un par un
    # ----------------------------------------------------------
    
    # ⭐⭐⭐ CORRECTION : AJOUT DU CHAMP category_id ⭐⭐⭐
    # Permet au frontend de modifier la catégorie d'un revenu
    if 'category_id' in data:
        # Vérifier que la catégorie existe (optionnel mais recommandé)
        # On pourrait ajouter une vérification ici
        income.category_id = data['category_id']
        print(f"🔧 Modification de la catégorie du revenu vers ID: {data['category_id']}")
    
    if 'amount' in data:
        income.amount = data['amount']
    
    if 'source' in data:
        income.source = data['source']
    
    if 'description' in data:
        income.description = data['description']
    
    if 'income_date' in data:
        income.income_date = data['income_date']
    
    if 'is_recurring' in data:
        income.is_recurring = data['is_recurring']
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Sauvegarder les modifications
    # ----------------------------------------------------------
    db.session.commit()
    
    # ----------------------------------------------------------
    # ÉTAPE 6 : Retourner le revenu mis à jour
    # ----------------------------------------------------------
    return jsonify({
        **income.to_dict(),
        'message': 'Revenu modifié avec succès'
    }), 200


# ==============================================================
# ROUTE 5 : SUPPRIMER UN REVENU (DELETE /api/income/<id>)
# ==============================================================

@income_bp.route('/income/<int:income_id>', methods=['DELETE'])
@token_required
def delete_income(income_id):
    """
    SUPPRIMER UN REVENU
    
    RETOURNE un message de confirmation
    """
    
    user_id = g.user_id
    
    income = Income.query.filter_by(
        user_id=user_id,
        income_id=income_id
    ).first()
    
    if not income:
        return jsonify({
            'error': 'Revenu non trouvé',
            'message': 'Ce revenu n\'existe pas ou ne vous appartient pas'
        }), 404
    
    db.session.delete(income)
    db.session.commit()
    
    return jsonify({
        'message': 'Revenu supprimé avec succès'
    }), 200

# ===================================================================
# NOTEs : Les triggers MySQL (after_insert_income_central) mettent
#        automatiquement à jour la table transactions_central.
#        On n'a pas besoin de le faire manuellement.
# ===================================================================
# NOTEs POUR LE DÉVELOPPEUR :
#   Pour que cette correction fonctionne, vous devez également modifier
#   le fichier schemas/income_schema.py pour ajouter 'category_id' au
#   schéma IncomeUpdateSchema.
# ===================================================================

# ===================================================================
# FIN DE routes/income.py
# ===================================================================