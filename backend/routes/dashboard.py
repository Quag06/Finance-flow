
# ===================================================================
# routes/dashboard.py
# AUTEUR : [mon nom]
# DATE : 2026-05-16
# ===================================================================
# BUT : Fournir les données pour le tableau de bord utilisateur.
#       Utilise les vues MySQL déjà créées dans la base.
# ===================================================================
#
# EXPLICATION POUR DÉBUTANT :
#   Une VUE MySQL est une "table virtuelle" qui contient le résultat
#   d'une requête pré-définie. On l'interroge comme une table normale.
#
#   Les vues que nous utilisons :
#     - user_dashboard_view      : KPI principaux (dépenses mois, épargne, etc.)
#     - cashflow_view            : Entrées/sorties par mois
#     - expense_vs_budget_view   : Dépenses par catégorie avec budget conseillé
#     - savings_progress_view    : Progression des objectifs d'épargne
#
#   Pourquoi utiliser des vues ?
#     1. Performance : Les calculs sont faits par MySQL, plus rapide
#     2. Centralisation : La logique métier est en base, pas dans le code Python
#     3. Simplicité : On fait un simple SELECT au lieu de calculs complexes
#
#   ⚠️ Problème de collation résolu :
#      Dans savings_progress_view, le tri par CASE status provoquait une erreur
#      "Illegal mix of collations". Solution : on trie dans Python, pas dans SQL.
# ===================================================================

# --------------------------------------------------------------
# IMPORTS NÉCESSAIRES
# --------------------------------------------------------------
from flask import Blueprint, request, jsonify, g      # Framework web
from sqlalchemy import text                           # Pour exécuter du SQL brut
from core.database import db                          # Connexion à MySQL
from middleware.auth import token_required            # 🔒 Protection des routes

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
# Un Blueprint est une "mini-application" Flask.
# url_prefix='/api/dashboard' : toutes les routes commencent par /api/dashboard
# ==============================================================
dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')


# ==============================================================
# ROUTE 1 : KPI PRINCIPAUX (GET /api/dashboard)
# ==============================================================
# Cette route utilise la vue MySQL 'user_dashboard_view'
# La vue contient déjà toutes les colonnes calculées :
#   - current_month_expenses : total des dépenses du mois en cours
#   - total_savings : somme de tous les objectifs d'épargne
#   - total_invested : total investi
#   - avg_goal_progress_percent : progression moyenne des objectifs
#   - goals_achieved : nombre d'objectifs atteints
# ==============================================================

@dashboard_bp.route('', methods=['GET'])
@token_required
def get_dashboard_kpi():
    """
    RÉCUPÉRER LES INDICATEURS CLÉS (KPI)
    
    Ce que l'utilisateur reçoit :
        {
            "user_id": "720PTBQ",
            "pseudo": "smartin",
            "current_month_expenses": 45.90,
            "total_savings": 500.00,
            "total_invested": 0.00,
            "avg_goal_progress_percent": 16.67,
            "goals_achieved": 0,
            "last_login": "2026-05-16T14:18:33",
            "account_created_at": "2026-05-16T14:13:11"
        }
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'ID de l'utilisateur connecté
    # ----------------------------------------------------------
    # g.user_id est défini par le middleware @token_required
    # Il contient l'ID (ex: '720PTBQ') de l'utilisateur authentifié
    # ----------------------------------------------------------
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Interroger la vue MySQL 'user_dashboard_view'
    # ----------------------------------------------------------
    # text() : enveloppe le SQL brut (nécessaire pour SQLAlchemy)
    # :user_id : paramètre nommé (sécurisé contre les injections SQL)
    # .fetchone() : retourne une seule ligne (car user_id est unique)
    # ----------------------------------------------------------
    result = db.session.execute(
        text("""
            SELECT 
                user_id,
                pseudo,
                current_month_expenses,
                total_savings,
                total_invested,
                avg_goal_progress_percent,
                goals_achieved,
                last_login,
                account_created_at
            FROM user_dashboard_view
            WHERE user_id = :user_id
        """),
        {'user_id': user_id}
    ).fetchone()
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Vérifier que des données ont été trouvées
    # ----------------------------------------------------------
    if not result:
        return jsonify({
            'error': 'Données non trouvées',
            'message': 'Impossible de récupérer les données du tableau de bord'
        }), 404
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Formater et retourner la réponse
    # ----------------------------------------------------------
    # float() : convertit les Decimal SQL en nombre flottant (pour JSON)
    # .isoformat() : convertit la date en string ISO (YYYY-MM-DDTHH:MM:SS)
    # or 0 : remplace None par 0 (pour éviter les erreurs JSON)
    # ----------------------------------------------------------
    return jsonify({
        'user_id': result.user_id,
        'pseudo': result.pseudo,
        'current_month_expenses': float(result.current_month_expenses) if result.current_month_expenses else 0,
        'total_savings': float(result.total_savings) if result.total_savings else 0,
        'total_invested': float(result.total_invested) if result.total_invested else 0,
        'avg_goal_progress_percent': float(result.avg_goal_progress_percent) if result.avg_goal_progress_percent else 0,
        'goals_achieved': result.goals_achieved or 0,
        'last_login': result.last_login.isoformat() if result.last_login else None,
        'account_created_at': result.account_created_at.isoformat() if result.account_created_at else None
    }), 200


# ==============================================================
# ROUTE 2 : CASHFLOW (ENTRÉES/SORTIES) - GET /api/dashboard/cashflow
# ==============================================================
# Cette route utilise la vue MySQL 'cashflow_view'
# La vue calcule pour chaque mois :
#   - total_inflows   : somme des revenus
#   - total_outflows  : somme des dépenses
#   - net_cashflow    : inflows - outflows
#   - savings_rate_percent : (net_cashflow / inflows) * 100
# ==============================================================

@dashboard_bp.route('/cashflow', methods=['GET'])
@token_required
def get_cashflow():
    """
    RÉCUPÉRER LE FLUX DE TRÉSORERIE (12 derniers mois)
    
    PARAMÈTRE OPTIONNEL (dans l'URL) :
        months : nombre de mois à afficher (défaut: 12, max: 36)
        Exemple : /api/dashboard/cashflow?months=6
    
    Ce que l'utilisateur reçoit :
        [
            {
                "month": "2026-05",
                "total_inflows": 2500.00,
                "total_outflows": 500.00,
                "net_cashflow": 2000.00,
                "savings_rate_percent": 80.00
            },
            ...
        ]
    """
    
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer le nombre de mois (paramètre optionnel)
    # ----------------------------------------------------------
    # request.args.get('months', 12, type=int) :
    #   - 'months' : nom du paramètre dans l'URL
    #   - 12 : valeur par défaut si le paramètre est absent
    #   - type=int : convertit automatiquement en nombre entier
    # ----------------------------------------------------------
    months = request.args.get('months', 12, type=int)
    
    # ----------------------------------------------------------
    # Sécurité : limiter le nombre de mois (évite les abus)
    # Si un utilisateur demande 100 mois, on force 36 maximum
    # ----------------------------------------------------------
    if months > 36:
        months = 36
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Interroger la vue MySQL 'cashflow_view'
    # ----------------------------------------------------------
    # ⚠️ IMPORTANT : La vue doit avoir une colonne 'user_id'
    #    Si ce n'est pas le cas, exécutez d'abord le script SQL
    #    de recréation de la vue avec user_id.
    # ----------------------------------------------------------
    results = db.session.execute(
        text("""
            SELECT 
                month,
                total_inflows,
                total_outflows,
                net_cashflow,
                savings_rate_percent
            FROM cashflow_view
            WHERE user_id = :user_id
            ORDER BY month DESC
            LIMIT :months
        """),
        {'user_id': user_id, 'months': months}
    ).fetchall()
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Inverser l'ordre (du plus ancien au plus récent)
    # ----------------------------------------------------------
    # La requête SQL retourne du plus récent au plus ancien (DESC)
    # Pour un graphique, on veut du plus ancien au plus récent
    # list(reversed()) : inverse l'ordre de la liste
    # ----------------------------------------------------------
    results = list(reversed(results))
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Formater les résultats
    # ----------------------------------------------------------
    cashflow_data = []
    for row in results:
        cashflow_data.append({
            'month': row.month,
            'total_inflows': float(row.total_inflows) if row.total_inflows else 0,
            'total_outflows': float(row.total_outflows) if row.total_outflows else 0,
            'net_cashflow': float(row.net_cashflow) if row.net_cashflow else 0,
            'savings_rate_percent': float(row.savings_rate_percent) if row.savings_rate_percent else 0
        })
    
    return jsonify(cashflow_data), 200


# ==============================================================
# ROUTE 3 : DÉPENSES PAR CATÉGORIE (CAMEMBERT) - GET /api/dashboard/expenses-by-category
# ==============================================================
# Cette route utilise la vue MySQL 'expense_vs_budget_view'
# La vue compare les dépenses réelles au budget conseillé
# ==============================================================

@dashboard_bp.route('/expenses-by-category', methods=['GET'])
@token_required
def get_expenses_by_category():
    """
    RÉCUPÉRER LES DÉPENSES GROUPÉES PAR CATÉGORIE (pour camembert)
    
    Ce que l'utilisateur reçoit :
        [
            {
                "category_id": 2,
                "category_name": "Alimentation",
                "actually_spent": 45.90,
                "budget_recommended": 375.00,
                "budget_gap": -329.10,
                "status": "OK"
            },
            ...
        ]
    """
    
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # Interroger la vue 'expense_vs_budget_view'
    # ----------------------------------------------------------
    results = db.session.execute(
        text("""
            SELECT 
                category_id,
                category_name,
                actually_spent,
                budget_recommended,
                budget_gap,
                status
            FROM expense_vs_budget_view
            WHERE user_id = :user_id
            ORDER BY actually_spent DESC
        """),
        {'user_id': user_id}
    ).fetchall()
    
    # ----------------------------------------------------------
    # Formater les résultats
    # ----------------------------------------------------------
    categories_data = []
    for row in results:
        categories_data.append({
            'category_id': row.category_id,
            'category_name': row.category_name,
            'actually_spent': float(row.actually_spent) if row.actually_spent else 0,
            'budget_recommended': float(row.budget_recommended) if row.budget_recommended else 0,
            'budget_gap': float(row.budget_gap) if row.budget_gap else 0,
            'status': row.status
        })
    
    return jsonify(categories_data), 200


# ==============================================================
# ROUTE 4 : PROGRESSION DES OBJECTIFS D'ÉPARGNE - GET /api/dashboard/savings-progress
# ==============================================================
# Cette route utilise la vue MySQL 'savings_progress_view'
# La vue calcule pour chaque objectif :
#   - progress_percent : (current_amount / target_amount) * 100
#   - days_remaining : jours restants avant la deadline
#   - months_remaining : mois restants
#   - status : 'En cours', 'En retard', 'Atteint', 'Expiré'
#
# ⚠️ CORRECTION IMPORTANTE :
#    Le tri par CASE status dans SQL provoquait une erreur de collation
#    "Illegal mix of collations". Solution : on récupère toutes les données
#    et on les trie dans Python (pas dans SQL).
# ==============================================================

@dashboard_bp.route('/savings-progress', methods=['GET'])
@token_required
def get_savings_progress():
    """
    RÉCUPÉRER LA PROGRESSION DES OBJECTIFS D'ÉPARGNE
    
    Ce que l'utilisateur reçoit :
        [
            {
                "goal_id": 1,
                "goal_name": "Voyage au Japon",
                "goal_type": "voyage",
                "target_amount": 3000.00,
                "current_amount": 500.00,
                "progress_percent": 16.67,
                "remaining_amount": 2500.00,
                "days_remaining": 381,
                "months_remaining": 12,
                "monthly_recommended": 83.33,
                "status": "En cours",
                "deadline": "2027-06-01",
                "notes": "Prévoir vol + hôtel"
            },
            ...
        ]
    
    Le tri est fait dans l'ordre suivant :
        1. Objectifs atteints (priorité 1)
        2. Objectifs en cours (priorité 2)
        3. Objectifs en retard (priorité 3)
        4. Objectifs expirés (priorité 4)
        Puis par date limite croissante (les plus proches d'abord)
    """
    
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Interroger la vue (sans ORDER BY complexe)
    # ----------------------------------------------------------
    # On récupère TOUTES les données. Le tri sera fait en Python.
    # Cela évite l'erreur "Illegal mix of collations for operation 'case'"
    # ----------------------------------------------------------
    results = db.session.execute(
        text("""
            SELECT 
                goal_id,
                goal_name,
                goal_type,
                target_amount,
                current_amount,
                progress_percent,
                remaining_amount,
                days_remaining,
                months_remaining,
                monthly_recommended,
                status,
                deadline,
                notes
            FROM savings_progress_view
            WHERE user_id = :user_id
        """),
        {'user_id': user_id}
    ).fetchall()
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Définir l'ordre de tri pour les statuts
    # ----------------------------------------------------------
    # Chaque statut reçoit un numéro d'ordre (priority) :
    #   1 = Atteint (le plus important à afficher en premier)
    #   2 = En cours
    #   3 = En retard
    #   4 = Expiré
    #   5 = Autre (si jamais un nouveau statut apparaît)
    # ----------------------------------------------------------
    status_order = {
        'Atteint': 1,
        'En cours': 2,
        'En retard': 3,
        'Expiré': 4
    }
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Convertir les résultats en liste de dictionnaires
    # ----------------------------------------------------------
    goals_data = []
    for row in results:
        goals_data.append({
            'goal_id': row.goal_id,
            'goal_name': row.goal_name,
            'goal_type': row.goal_type,
            'target_amount': float(row.target_amount) if row.target_amount else 0,
            'current_amount': float(row.current_amount) if row.current_amount else 0,
            'progress_percent': float(row.progress_percent) if row.progress_percent else 0,
            'remaining_amount': float(row.remaining_amount) if row.remaining_amount else 0,
            'days_remaining': row.days_remaining or 0,
            'months_remaining': row.months_remaining or 0,
            'monthly_recommended': float(row.monthly_recommended) if row.monthly_recommended else 0,
            'status': row.status,
            # Ajouter une clé temporaire pour le tri (supprimée avant l'envoi)
            'status_order': status_order.get(row.status, 5),
            'deadline': row.deadline.isoformat() if row.deadline else None,
            'notes': row.notes
        })
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Trier dans Python (pas dans SQL)
    # ----------------------------------------------------------
    # La fonction sort() trie la liste sur place (modifie la liste originale)
    # key=lambda x: (x['status_order'], x['deadline']) signifie :
    #   - D'abord trier par status_order (1,2,3,4)
    #   - Ensuite, pour les mêmes status_order, trier par deadline
    # ----------------------------------------------------------
    goals_data.sort(key=lambda x: (x['status_order'], x['deadline']))
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Supprimer la clé temporaire 'status_order'
    # ----------------------------------------------------------
    # On ne veut pas envoyer cette clé au frontend (elle n'a pas de sens pour l'utilisateur)
    # ----------------------------------------------------------
    for goal in goals_data:
        del goal['status_order']
    
    return jsonify(goals_data), 200


# ==============================================================
# ROUTE 5 : DASHBOARD COMPLET (GET /api/dashboard/full)
# ==============================================================
# Cette route combine TOUTES les données du dashboard en un seul appel.
# Utile pour le chargement initial de la page (évite 4 requêtes séparées)
# ==============================================================

@dashboard_bp.route('/full', methods=['GET'])
@token_required
def get_full_dashboard():
    """
    RÉCUPÉRER TOUTES LES DONNÉES DU DASHBOARD EN UN SEUL APPEL
    
    Combine les endpoints :
        - KPI
        - Cashflow (12 mois)
        - Dépenses par catégorie
        - Progression épargne (avec tri dans Python)
    
    Retourne un objet JSON avec 4 sections : kpi, cashflow, expenses_by_category, savings_progress
    """
    
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # 1. Récupérer les KPI
    # ----------------------------------------------------------
    kpi = db.session.execute(
        text("SELECT * FROM user_dashboard_view WHERE user_id = :user_id"),
        {'user_id': user_id}
    ).fetchone()
    
    # ----------------------------------------------------------
    # 2. Récupérer le cashflow (12 derniers mois)
    # ----------------------------------------------------------
    cashflow = db.session.execute(
        text("""
            SELECT month, total_inflows, total_outflows, net_cashflow, savings_rate_percent
            FROM cashflow_view
            WHERE user_id = :user_id
            ORDER BY month DESC
            LIMIT 12
        """),
        {'user_id': user_id}
    ).fetchall()
    cashflow = list(reversed(cashflow))  # Ordre chronologique
    
    # ----------------------------------------------------------
    # 3. Récupérer les dépenses par catégorie
    # ----------------------------------------------------------
    categories = db.session.execute(
        text("""
            SELECT category_id, category_name, actually_spent, budget_recommended, budget_gap, status
            FROM expense_vs_budget_view
            WHERE user_id = :user_id
            ORDER BY actually_spent DESC
        """),
        {'user_id': user_id}
    ).fetchall()
    
    # ----------------------------------------------------------
    # 4. Récupérer la progression épargne (avec tri dans Python)
    # ----------------------------------------------------------
    savings_raw = db.session.execute(
        text("""
            SELECT goal_id, goal_name, goal_type, target_amount, current_amount,
                   progress_percent, remaining_amount, days_remaining, months_remaining,
                   monthly_recommended, status, deadline, notes
            FROM savings_progress_view
            WHERE user_id = :user_id
        """),
        {'user_id': user_id}
    ).fetchall()
    
    # Appliquer le même tri que dans get_savings_progress()
    status_order = {'Atteint': 1, 'En cours': 2, 'En retard': 3, 'Expiré': 4}
    savings_list = []
    for s in savings_raw:
        savings_list.append({
            'goal_id': s.goal_id,
            'goal_name': s.goal_name,
            'goal_type': s.goal_type,
            'target_amount': float(s.target_amount) if s.target_amount else 0,
            'current_amount': float(s.current_amount) if s.current_amount else 0,
            'progress_percent': float(s.progress_percent) if s.progress_percent else 0,
            'remaining_amount': float(s.remaining_amount) if s.remaining_amount else 0,
            'days_remaining': s.days_remaining or 0,
            'months_remaining': s.months_remaining or 0,
            'monthly_recommended': float(s.monthly_recommended) if s.monthly_recommended else 0,
            'status': s.status,
            'status_order': status_order.get(s.status, 5),
            'deadline': s.deadline.isoformat() if s.deadline else None,
            'notes': s.notes
        })
    savings_list.sort(key=lambda x: (x['status_order'], x['deadline']))
    for s in savings_list:
        del s['status_order']
    
    # ----------------------------------------------------------
    # 5. Construire et retourner la réponse complète
    # ----------------------------------------------------------
    return jsonify({
        'kpi': {
            'user_id': kpi.user_id if kpi else None,
            'pseudo': kpi.pseudo if kpi else None,
            'current_month_expenses': float(kpi.current_month_expenses) if kpi and kpi.current_month_expenses else 0,
            'total_savings': float(kpi.total_savings) if kpi and kpi.total_savings else 0,
            'total_invested': float(kpi.total_invested) if kpi and kpi.total_invested else 0,
            'avg_goal_progress_percent': float(kpi.avg_goal_progress_percent) if kpi and kpi.avg_goal_progress_percent else 0,
            'goals_achieved': kpi.goals_achieved if kpi else 0,
            'last_login': kpi.last_login.isoformat() if kpi and kpi.last_login else None,
            'account_created_at': kpi.account_created_at.isoformat() if kpi and kpi.account_created_at else None
        },
        'cashflow': [
            {
                'month': c.month,
                'total_inflows': float(c.total_inflows) if c.total_inflows else 0,
                'total_outflows': float(c.total_outflows) if c.total_outflows else 0,
                'net_cashflow': float(c.net_cashflow) if c.net_cashflow else 0,
                'savings_rate_percent': float(c.savings_rate_percent) if c.savings_rate_percent else 0
            } for c in cashflow
        ],
        'expenses_by_category': [
            {
                'category_id': cat.category_id,
                'category_name': cat.category_name,
                'actually_spent': float(cat.actually_spent) if cat.actually_spent else 0,
                'budget_recommended': float(cat.budget_recommended) if cat.budget_recommended else 0,
                'budget_gap': float(cat.budget_gap) if cat.budget_gap else 0,
                'status': cat.status
            } for cat in categories
        ],
        'savings_progress': [
            {
                'goal_id': s['goal_id'],
                'goal_name': s['goal_name'],
                'goal_type': s['goal_type'],
                'target_amount': s['target_amount'],
                'current_amount': s['current_amount'],
                'progress_percent': s['progress_percent'],
                'remaining_amount': s['remaining_amount'],
                'days_remaining': s['days_remaining'],
                'months_remaining': s['months_remaining'],
                'monthly_recommended': s['monthly_recommended'],
                'status': s['status'],
                'deadline': s['deadline'],
                'notes': s['notes']
            } for s in savings_list
        ]
    }), 200

# ===================================================================
# NOTES IMPORTANTES POUR DÉBUTANT
# ===================================================================
#
# 1. POURQUOI float() ?
#    MySQL retourne les montants en Decimal. Le JSON ne comprend pas Decimal.
#    float() convertit en nombre décimal standard que JSON accepte.
#
# 2. POURQUOI .isoformat() ?
#    Les dates MySQL sont des objets datetime. JSON ne comprend pas datetime.
#    .isoformat() convertit en string ISO (ex: "2026-05-16T14:13:11")
#
# 3. POURQUOI 'or 0' ?
#    Si une valeur est None (NULL en base), JSON ne peut pas le gérer.
#    On remplace None par 0 pour éviter les erreurs.
#
# 4. POURQUOI des VUES plutôt que du code Python ?
#    Performance : Les calculs sont faits par MySQL (plus rapide)
#    Centralisation : La logique métier est en base
#    Sécurité : Moins de code Python = moins de bugs potentiels
#
# 5. POURQUOI TRIER DANS PYTHON POUR savings_progress_view ?
#    À cause de l'erreur "Illegal mix of collations for operation 'case'"
#    MySQL ne peut pas comparer des strings avec des collations différentes.
#    Solution simple : récupérer toutes les données et les trier en Python.
#
# 6. SI UNE VUE N'EXISTE PAS :
#    L'erreur sera "Table doesn't exist"
#    Exécutez le script SQL de création des vues dans phpMyAdmin
# ===================================================================

# ===================================================================
# FIN DE routes/dashboard.py
# ===================================================================