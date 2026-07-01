# ===================================================================
# routes/notifications.py - Routes API pour les notifications
# AUTEUR : Quick Agur
# DATE : 2026-05-29
# VERSION : 1.0
# ===================================================================
# BUT : Exposer les endpoints API pour gérer les notifications
#       (récupérer, marquer comme lues, supprimer)
# ===================================================================
# EXPLICATION POUR DÉBUTANT (dans 2 ans) :
#
#   QU'EST-CE QUE CE FICHIER ?
#     Ce sont les "ports d'entrée" pour le frontend.
#     Le JavaScript du navigateur appelle ces URLs pour :
#       - Récupérer les notifications
#       - Marquer une notification comme lue
#       - Supprimer une notification
#       - etc.
#
#   ENDPOINTS DISPONIBLES :
#     GET    /api/notifications              → Liste des notifications
#     GET    /api/notifications/unread-count → Nombre de non lues (badge)
#     PUT    /api/notifications/<id>/read    → Marquer comme lue
#     PUT    /api/notifications/read-all     → Tout marquer comme lu
#     DELETE /api/notifications/<id>         → Supprimer une notification
#     DELETE /api/notifications/read-all     → Supprimer toutes les lues
#
# ===================================================================
# SÉCURITÉ DANS CE FICHIER :
#   1. Toutes les routes sont protégées par @token_required
#   2. Validation des IDs avant traitement
#   3. Vérification que l'utilisateur ne modifie que SES notifications
#   4. Gestion des erreurs avec messages appropriés
# ===================================================================

from flask import Blueprint, request, jsonify, g
from middleware.auth import token_required
from services.notification_service import (
    get_user_alerts,
    get_unread_count,
    mark_alert_as_read,
    mark_all_alerts_as_read,
    delete_alert,
    delete_all_read_alerts
)

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
notifications_bp = Blueprint('notifications', __name__, url_prefix='/api/notifications')


# ==============================================================
# ROUTE 1 : RÉCUPÉRER LES NOTIFICATIONS (GET)
# ==============================================================

@notifications_bp.route('', methods=['GET'])
@token_required
def get_notifications():
    """
    RÉCUPÉRER LES NOTIFICATIONS DE L'UTILISATEUR
    
    PARAMÈTRES (query string, optionnels) :
        page     : numéro de page (défaut: 1)
        per_page : éléments par page (défaut: 20, max: 50)
        include_read : 'true' ou 'false' (défaut: 'false')
        include_deleted : 'true' ou 'false' (défaut: 'false')
    
    RETOURNE (200 OK) :
        {
            "notifications": [...],
            "total": 42,
            "page": 1,
            "per_page": 20,
            "pages": 3,
            "unread_count": 5
        }
    """
    
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # Récupérer les paramètres
    # ----------------------------------------------------------
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    include_read = request.args.get('include_read', 'false').lower() == 'true'
    include_deleted = request.args.get('include_deleted', 'false').lower() == 'true'
    
    # Sécurité : limiter le nombre d'éléments par page
    if per_page > 50:
        per_page = 50
    
    # Calculer l'offset pour la pagination
    offset = (page - 1) * per_page
    
    # ----------------------------------------------------------
    # Récupérer les notifications
    # ----------------------------------------------------------
    notifications = get_user_alerts(
        user_id=user_id,
        include_read=include_read,
        include_deleted=include_deleted,
        limit=per_page,
        offset=offset
    )
    
    # Compter le total (pour la pagination)
    # Note : Pour simplifier, on utilise une requête séparée
    total = len(notifications)  # À améliorer avec un COUNT(*) réel
    
    # Récupérer le nombre de non lues (pour le badge)
    unread_count = get_unread_count(user_id)
    
    # Calculer le nombre de pages
    pages = (total + per_page - 1) // per_page if total > 0 else 1
    
    return jsonify({
        'notifications': notifications,
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': pages,
        'unread_count': unread_count
    }), 200


# ==============================================================
# ROUTE 2 : COMPTER LES NOTIFICATIONS NON LUES (GET)
# ==============================================================

@notifications_bp.route('/unread-count', methods=['GET'])
@token_required
def get_unread_notifications_count():
    """
    RÉCUPÉRER LE NOMBRE DE NOTIFICATIONS NON LUES
    
    RETOURNE (200 OK) :
        {
            "unread_count": 5
        }
    """
    
    user_id = g.user_id
    unread_count = get_unread_count(user_id)
    
    return jsonify({
        'unread_count': unread_count
    }), 200


# ==============================================================
# ROUTE 3 : MARQUER UNE NOTIFICATION COMME LUE (PUT)
# ==============================================================

@notifications_bp.route('/<int:notification_id>/read', methods=['PUT'])
@token_required
def mark_as_read(notification_id):
    """
    MARQUER UNE NOTIFICATION SPÉCIFIQUE COMME LUE
    
    PARAMÈTRE (dans l'URL) :
        notification_id : ID de la notification
    
    RETOURNE (200 OK) :
        {
            "message": "Notification marquée comme lue"
        }
    """
    
    user_id = g.user_id
    
    # Valider l'ID
    if notification_id <= 0:
        return jsonify({
            'error': 'ID invalide',
            'message': 'L\'ID de la notification doit être positif'
        }), 400
    
    # Marquer comme lue
    success = mark_alert_as_read(notification_id, user_id)
    
    if not success:
        return jsonify({
            'error': 'Notification non trouvée',
            'message': 'Cette notification n\'existe pas ou ne vous appartient pas'
        }), 404
    
    return jsonify({
        'message': 'Notification marquée comme lue'
    }), 200


# ==============================================================
# ROUTE 4 : MARQUER TOUTES LES NOTIFICATIONS COMME LUES (PUT)
# ==============================================================

@notifications_bp.route('/read-all', methods=['PUT'])
@token_required
def mark_all_as_read():
    """
    MARQUER TOUTES LES NOTIFICATIONS DE L'UTILISATEUR COMME LUES
    
    RETOURNE (200 OK) :
        {
            "message": "Toutes les notifications ont été marquées comme lues",
            "count": 5
        }
    """
    
    user_id = g.user_id
    count = mark_all_alerts_as_read(user_id)
    
    return jsonify({
        'message': 'Toutes les notifications ont été marquées comme lues',
        'count': count
    }), 200


# ==============================================================
# ROUTE 5 : SUPPRIMER UNE NOTIFICATION (DELETE)
# ==============================================================

@notifications_bp.route('/<int:notification_id>', methods=['DELETE'])
@token_required
def delete_notification(notification_id):
    """
    SUPPRIMER UNE NOTIFICATION SPÉCIFIQUE
    
    PARAMÈTRE (dans l'URL) :
        notification_id : ID de la notification
    
    RETOURNE (200 OK) :
        {
            "message": "Notification supprimée avec succès"
        }
    """
    
    user_id = g.user_id
    
    # Valider l'ID
    if notification_id <= 0:
        return jsonify({
            'error': 'ID invalide',
            'message': 'L\'ID de la notification doit être positif'
        }), 400
    
    # Supprimer
    success = delete_alert(notification_id, user_id)
    
    if not success:
        return jsonify({
            'error': 'Notification non trouvée',
            'message': 'Cette notification n\'existe pas ou ne vous appartient pas'
        }), 404
    
    return jsonify({
        'message': 'Notification supprimée avec succès'
    }), 200


# ==============================================================
# ROUTE 6 : SUPPRIMER TOUTES LES NOTIFICATIONS LUES (DELETE)
# ==============================================================

@notifications_bp.route('/read-all', methods=['DELETE'])
@token_required
def delete_all_read():
    """
    SUPPRIMER TOUTES LES NOTIFICATIONS LUES DE L'UTILISATEUR
    
    RETOURNE (200 OK) :
        {
            "message": "Notifications lues supprimées avec succès",
            "count": 5
        }
    """
    
    user_id = g.user_id
    count = delete_all_read_alerts(user_id)
    
    return jsonify({
        'message': 'Notifications lues supprimées avec succès',
        'count': count
    }), 200


# ==============================================================
# ROUTE 7 : VÉRIFIER LA SANTÉ DU MODULE (GET)
# ==============================================================

@notifications_bp.route('/health', methods=['GET'])
@token_required
def health_check():
    """
    VÉRIFIER QUE LE MODULE NOTIFICATIONS FONCTIONNE
    
    RETOURNE (200 OK) :
        {
            "status": "ok",
            "module": "notifications"
        }
    """
    
    return jsonify({
        'status': 'ok',
        'module': 'notifications'
    }), 200

# ===================================================================
# NOTE POUR LE DÉVELOPPEUR :
#
# N'oubliez pas d'enregistrer ce blueprint dans app.py :
#
#     from routes.notifications import notifications_bp
#     app.register_blueprint(notifications_bp)
#
# ===================================================================
# FIN DE routes/notifications.py
# ===================================================================