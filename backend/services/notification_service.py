# ===================================================================
# services/notification_service.py - Gestion des notifications
# AUTEUR :  Quick Agur
# DATE : 2026-05-29
# VERSION : 1.0
# ===================================================================
# BUT : Gérer les notifications/alertes dans l'application
#       (budget, objectifs d'épargne, investissements, rappels)
# ===================================================================
# EXPLICATION POUR DÉBUTANT (dans 2 ans) :
#
#   QU'EST-CE QUE CE FICHIER ?
#     C'est le "cerveau" des notifications. Il contient toutes les
#     fonctions pour créer, lire, marquer et supprimer des alertes.
#
#   COMMENT ÇA MARCHE ?
#     1. Une action (ex: dépense > budget) déclenche une alerte
#     2. On appelle create_alert() qui insère une ligne dans la table 'alerts'
#     3. L'utilisateur voit ses alertes dans le dashboard
#     4. Il peut les marquer comme lues ou les supprimer
#
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Validation des entrées avant insertion
#   2. Utilisation de requêtes paramétrées (anti-injection SQL)
#   3. Vérification que l'utilisateur existe avant de créer une alerte
#   4. Limitation du nombre d'alertes récupérées (pagination)
# ===================================================================

from sqlalchemy import text
from core.database import db
from datetime import datetime

# ==============================================================
# 1. CRÉER UNE ALERTE
# ==============================================================

def create_alert(user_id, alert_type, message, reference_id=None):
    """
    Crée une nouvelle alerte dans la table 'alerts'.
    
    PARAMÈTRES :
        user_id      : ID de l'utilisateur (ex: '123ABCD')
        alert_type   : type d'alerte (budget_warning, goal_achieved, etc.)
        message      : contenu textuel de l'alerte
        reference_id : ID optionnel de l'élément qui a déclenché l'alerte
                       (ex: expense_id, goal_id, investment_id)
    
    RETOURNE : alert_id (identifiant de l'alerte créée)
    
    EXEMPLE :
        create_alert('123ABCD', 'budget_warning', 
                     'Budget Loisirs dépassé (200€/250€)', 45)
    """
    
    # ----------------------------------------------------------
    # Vérifier que l'utilisateur existe
    # ----------------------------------------------------------
    user_exists = db.session.execute(
        text("SELECT 1 FROM users WHERE user_id = :user_id AND is_active = TRUE"),
        {'user_id': user_id}
    ).fetchone()
    
    if not user_exists:
        print(f"❌ Impossible de créer une alerte: utilisateur {user_id} inexistant ou inactif")
        return None
    
    # ----------------------------------------------------------
    # Vérifier que le type d'alerte est valide (liste blanche)
    # ----------------------------------------------------------
    valid_types = ['budget_warning', 'anomaly', 'goal_reminder', 
                   'goal_achieved', 'investment_maturity', 'savings_reminder', 'system']
    
    if alert_type not in valid_types:
        print(f"❌ Type d'alerte invalide: {alert_type}")
        return None
    
    # ----------------------------------------------------------
    # Insérer l'alerte dans la base de données
    # ----------------------------------------------------------
    result = db.session.execute(
        text("""
            INSERT INTO alerts (user_id, alert_type, message, reference_id, is_read, is_deleted)
            VALUES (:user_id, :alert_type, :message, :reference_id, FALSE, FALSE)
        """),
        {
            'user_id': user_id,
            'alert_type': alert_type,
            'message': message,
            'reference_id': reference_id
        }
    )
    db.session.commit()
    
    alert_id = result.lastrowid
    print(f"📢 Alerte créée pour {user_id}: {alert_type}")
    
    return alert_id


# ==============================================================
# 2. RÉCUPÉRER LES ALERTES D'UN UTILISATEUR
# ==============================================================

def get_user_alerts(user_id, include_read=False, include_deleted=False, limit=50, offset=0):
    """
    Récupère les alertes d'un utilisateur.
    
    PARAMÈTRES :
        user_id          : ID de l'utilisateur
        include_read     : inclure les alertes déjà lues ? (défaut: False)
        include_deleted  : inclure les alertes supprimées ? (défaut: False)
        limit            : nombre maximum d'alertes (défaut: 50)
        offset           : décalage pour la pagination (défaut: 0)
    
    RETOURNE : liste des alertes (dictionnaires)
    """
    
    # Construire la requête SQL
    query = """
        SELECT 
            alert_id,
            alert_type,
            message,
            reference_id,
            is_read,
            is_deleted,
            created_at,
            read_at
        FROM alerts
        WHERE user_id = :user_id
    """
    params = {'user_id': user_id, 'limit': limit, 'offset': offset}
    
    if not include_read:
        query += " AND is_read = FALSE"
    
    if not include_deleted:
        query += " AND is_deleted = FALSE"
    
    query += " ORDER BY created_at DESC LIMIT :limit OFFSET :offset"
    
    results = db.session.execute(text(query), params).fetchall()
    
    # Formater les résultats
    alerts = []
    for row in results:
        alerts.append({
            'alert_id': row.alert_id,
            'alert_type': row.alert_type,
            'message': row.message,
            'reference_id': row.reference_id,
            'is_read': row.is_read,
            'is_deleted': row.is_deleted,
            'created_at': row.created_at.isoformat() if row.created_at else None,
            'read_at': row.read_at.isoformat() if row.read_at else None,
            'age_minutes': _get_age_minutes(row.created_at)
        })
    
    return alerts


# ==============================================================
# 3. COMPTER LES ALERTES NON LUES
# ==============================================================

def get_unread_count(user_id):
    """
    Compte le nombre d'alertes non lues pour un utilisateur.
    
    PARAMÈTRE :
        user_id : ID de l'utilisateur
    
    RETOURNE : nombre d'alertes non lues
    """
    
    result = db.session.execute(
        text("""
            SELECT COUNT(*) as count
            FROM alerts
            WHERE user_id = :user_id
            AND is_read = FALSE
            AND is_deleted = FALSE
        """),
        {'user_id': user_id}
    ).fetchone()
    
    return result.count if result else 0


# ==============================================================
# 4. M ARQUER UNE ALERTE COMME LUE
# ==============================================================

def mark_alert_as_read(alert_id, user_id):
    """
    Marque une alerte spécifique comme lue.
    
    PARAMÈTRES :
        alert_id : ID de l'alerte
        user_id  : ID de l'utilisateur (vérification sécurité)
    
    RETOURNE : True si succès, False sinon
    """
    
    result = db.session.execute(
        text("""
            UPDATE alerts
            SET is_read = TRUE, read_at = :read_at
            WHERE alert_id = :alert_id AND user_id = :user_id
        """),
        {
            'alert_id': alert_id,
            'user_id': user_id,
            'read_at': datetime.now()
        }
    )
    db.session.commit()
    
    return result.rowcount > 0


# ==============================================================
# 5. MARQUER TOUTES LES ALERTES COMME LUES
# ==============================================================

def mark_all_alerts_as_read(user_id):
    """
    Marque toutes les alertes d'un utilisateur comme lues.
    
    PARAMÈTRE :
        user_id : ID de l'utilisateur
    
    RETOURNE : nombre d'alertes marquées
    """
    
    result = db.session.execute(
        text("""
            UPDATE alerts
            SET is_read = TRUE, read_at = :read_at
            WHERE user_id = :user_id AND is_read = FALSE AND is_deleted = FALSE
        """),
        {
            'user_id': user_id,
            'read_at': datetime.now()
        }
    )
    db.session.commit()
    
    return result.rowcount


# ==============================================================
# 6. SUPPRIMER UNE ALERTE (SOFT DELETE)
# ==============================================================

def delete_alert(alert_id, user_id):
    """
    Supprime (soft delete) une alerte.
    
    PARAMÈTRES :
        alert_id : ID de l'alerte
        user_id  : ID de l'utilisateur (vérification sécurité)
    
    RETOURNE : True si succès, False sinon
    """
    
    result = db.session.execute(
        text("""
            UPDATE alerts
            SET is_deleted = TRUE
            WHERE alert_id = :alert_id AND user_id = :user_id
        """),
        {'alert_id': alert_id, 'user_id': user_id}
    )
    db.session.commit()
    
    return result.rowcount > 0


# ==============================================================
# 7. SUPPRIMER TOUTES LES ALERTES LUES
# ==============================================================

def delete_all_read_alerts(user_id):
    """
    Supprime toutes les alertes lues d'un utilisateur.
    
    PARAMÈTRE :
        user_id : ID de l'utilisateur
    
    RETOURNE : nombre d'alertes supprimées
    """
    
    result = db.session.execute(
        text("""
            UPDATE alerts
            SET is_deleted = TRUE
            WHERE user_id = :user_id AND is_read = TRUE AND is_deleted = FALSE
        """),
        {'user_id': user_id}
    )
    db.session.commit()
    
    return result.rowcount


# ==============================================================
# 8. FONCTION UTILITAIRE : ÂGE D'UNE ALERTE
# ==============================================================

def _get_age_minutes(created_at):
    """
    Calcule le nombre de minutes depuis la création de l'alerte.
    Pour l'affichage "il y a X minutes" dans le frontend.
    """
    if not created_at:
        return 0
    
    delta = datetime.now() - created_at
    minutes = int(delta.total_seconds() / 60)
    
    if minutes < 1:
        return 0
    return minutes


# ==============================================================
# 9. GÉNÉRER DES MESSAGES D'ALERTE (TEMPLATES)
# ==============================================================

def format_budget_warning_message(category_name, max_amount, spent_amount, new_amount, currency='€'):
    """
    Formate le message pour une alerte de dépassement de budget.
    
    PARAMÈTRES :
        category_name : nom de la catégorie
        max_amount    : budget maximum
        spent_amount  : déjà dépensé
        new_amount    : nouvelle dépense
        currency      : devise
    
    RETOURNE : message formaté
    """
    total_spent = spent_amount + new_amount
    overshoot = total_spent - max_amount
    
    return f"⚠️ Budget dépassé - {category_name} : {total_spent:.2f}{currency} / {max_amount:.2f}{currency} (dépassement de {overshoot:.2f}{currency})"


def format_goal_achieved_message(goal_name, target_amount, currency='€'):
    """
    Formate le message pour un objectif d'épargne atteint.
    """
    return f"🎉 Objectif atteint ! {goal_name} ({target_amount:.2f}{currency})"


def format_savings_reminder_message(goal_name, recommended_amount, remaining_amount, currency='€'):
    """
    Formate le message pour un rappel d'épargne mensuel.
    """
    return f"📅 Rappel épargne - {goal_name} : épargne recommandée {recommended_amount:.2f}{currency}/mois (reste {remaining_amount:.2f}{currency})"


def format_investment_maturity_message(investment_type, investment_id, days_left):
    """
    Formate le message pour un investissement arrivant à échéance.
    """
    if days_left == 0:
        return f"📈 Investissement {investment_type} arrivé à échéance aujourd'hui"
    elif days_left == 1:
        return f"📈 Investissement {investment_type} arrive à échéance demain"
    else:
        return f"📈 Investissement {investment_type} arrive à échéance dans {days_left} jours"


# ==============================================================
# 10. NOTEs POUR LE DÉVELOPPEUR
# ==============================================================
#
# 1. Pour créer une alerte dans votre code :
#
#    from services.notification_service import create_alert, format_budget_warning_message
#    
#    message = format_budget_warning_message('Loisirs', 200, 150, 50)
#    create_alert(user_id, 'budget_warning', message, expense_id)
#
# 2. Pour récupérer les alertes d'un utilisateur :
#
#    alerts = get_user_alerts(user_id)
#    unread_count = get_unread_count(user_id)
#
# ===================================================================
# FIN DE notification_service.py
# ===================================================================