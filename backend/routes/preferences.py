# ===================================================================
# routes/preferences.py - Gestion des préférences utilisateur
# AUTEUR :  [mon nom]
# DATE : 2026-05-20
# ===================================================================
# BUT : Permettre à l'utilisateur de consulter et modifier ses préférences
#       (langue, thème, seuils d'alerte, notifications, etc.)
# ===================================================================
# EXPLICATION  :
#
#   QU'EST-CE QU'UNE PRÉFÉRENCE ?
#     Une préférence est un paramètre personnel que l'utilisateur peut modifier
#     pour adapter l'application à ses goûts. Exemples :
#       - La langue (français, anglais, espagnol...)
#       - Le thème (clair, sombre, automatique)
#       - Le seuil d'alerte (être averti si une dépense dépasse 100€)
#
#   OÙ SONT STOCKÉES LES PRÉFÉRENCES ?
#     Dans la table 'user_preferences' de la base de données MySQL.
#     Chaque utilisateur a une et une seule ligne dans cette table.
#
#   COMMENT ÇA MARCHE ?
#     1. GET /api/preferences  → on lit la ligne dans la base
#     2. PUT /api/preferences  → on modifie la ligne dans la base
#
#   SÉCURITÉ :
#     - Toutes les routes sont protégées par @token_required (JWT)
#     - Les valeurs envoyées sont validées avant d'être stockées
#     - On utilise des paramètres nommés dans les requêtes SQL (anti-injection)
# ===================================================================

# --------------------------------------------------------------
# IMPORTS NÉCESSAIRES
# --------------------------------------------------------------
from flask import Blueprint, request, jsonify, g      # Framework web
from sqlalchemy import text                           # Pour exécuter du SQL brut
from core.database import db                          # Connexion à MySQL
from middleware.auth import token_required            # 🔒 Vérification du token JWT
import json                                           # Pour manipuler les JSON (notifications)

# ==============================================================
# LISTES BLANCHES (VALIDATION DES DONNÉES ENTRANTES)
# ==============================================================
# Une "liste blanche" est une liste des valeurs autorisées.
# Si l'utilisateur envoie une valeur qui n'est pas dans la liste,
# on refuse la requête (principe de sécurité).
# ==============================================================

# --------------------------------------------------------------
# Devises autorisées (codes ISO 4217)
# --------------------------------------------------------------
# EUR = Euro, USD = Dollar américain, GBP = Livre sterling,
# JPY = Yen japonais, CHF = Franc suisse, CAD = Dollar canadien,
# BIF = Franc burundais (votre devise locale)
# ================================================================
VALID_CURRENCIES = ['EUR', 'USD', 'GBP', 'JPY', 'CHF', 'CAD', 'BIF']

# --------------------------------------------------------------
# Thèmes autorisés
# --------------------------------------------------------------
# 'light'  : thème clair (fond blanc, texte noir)
# 'dark'   : thème sombre (fond noir, texte blanc)
# 'system' : suit les préférences du système d'exploitation
# ================================================================
VALID_THEMES = ['light', 'dark', 'system']

# --------------------------------------------------------------
# Langues autorisées (6 langues officielles de l'ONU)
# --------------------------------------------------------------
# 'fr' : Français, 'en' : Anglais, 'es' : Espagnol,
# 'ar' : Arabe (écriture de droite à gauche), 'zh' : Chinois, 'ru' : Russe
# ================================================================
VALID_LANGUAGES = ['fr', 'en', 'es', 'ar', 'zh', 'ru']

# --------------------------------------------------------------
# Tolérances au risque autorisées
# --------------------------------------------------------------
# 'low'    : risque faible (investissements sûrs, rendement modéré)
# 'medium' : risque moyen (équilibre sécurité/rendement)
# 'high'   : risque élevé (actions, cryptomonnaies)
# ================================================================
VALID_RISKS = ['low', 'medium', 'high']

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
# Un Blueprint est un regroupement de routes.
# url_prefix='/api' : toutes les routes de ce fichier commencent par /api
# Donc : /api/preferences, etc.
# ==============================================================
preferences_bp = Blueprint('preferences', __name__, url_prefix='/api')


# ==============================================================
# ROUTE 1 : RÉCUPÉRER LES PRÉFÉRENCES (GET /api/preferences)
# ==============================================================
# Cette route est PROTÉGÉE (nécessite un token JWT valide)
# ==============================================================

@preferences_bp.route('/preferences', methods=['GET'])
@token_required
def get_preferences():
    """
    RÉCUPÉRER LES PRÉFÉRENCES DE L'UTILISATEUR CONNECTÉ
    
    RETOURNE (200 OK) :
        {
            "currency": "EUR",           // Devise d'affichage
            "theme": "light",            // Thème (clair, sombre, système)
            "language": "fr",            // Langue de l'interface
            "alert_threshold": 100.00,   // Seuil d'alerte (€)
            "monthly_budget_alert": true,// Alerter si budget dépassé ?
            "savings_reminder": true,    // Rappeler d'épargner ?
            "investment_risk_tolerance": "medium", // Tolérance au risque
            "email_notifications": true, // Recevoir des emails ?
            "push_notifications": false  // Recevoir des notifications push ?
        }
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'ID de l'utilisateur depuis le token
    # ----------------------------------------------------------
    # g.user_id est défini par le middleware @token_required
    # Il contient l'ID (ex: '123ABCD') de l'utilisateur authentifié
    # ----------------------------------------------------------
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : S'assurer que l'utilisateur a une ligne dans user_preferences
    # ----------------------------------------------------------
    # Si l'utilisateur n'a pas encore de préférences (cas d'un ancien compte),
    # on lui crée des préférences par défaut.
    #
    # Explication de la requête SQL :
    #   INSERT INTO ... SELECT ... WHERE NOT EXISTS
    #   Cela signifie : "insère seulement si la ligne n'existe pas déjà"
    #   C'est plus sûr que de faire un SELECT d'abord (une seule requête)
    # ----------------------------------------------------------
    db.session.execute(
        text("""
            INSERT INTO user_preferences (user_id, currency, theme, language)
            SELECT :user_id, 'EUR', 'system', 'fr'
            WHERE NOT EXISTS (SELECT 1 FROM user_preferences WHERE user_id = :user_id)
        """),
        {'user_id': user_id}
    )
    db.session.commit()  # Sauvegarder l'insertion (si elle a eu lieu)
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Récupérer les préférences depuis la base de données
    # ----------------------------------------------------------
    # text() : indique à SQLAlchemy que c'est du SQL brut (sécurisé)
    # :user_id : paramètre nommé (empêche les injections SQL)
    # .fetchone() : retourne une seule ligne (ou None si rien trouvé)
    # ----------------------------------------------------------
    result = db.session.execute(
        text("""
            SELECT 
                currency,
                theme,
                language,
                alert_threshold,
                monthly_budget_alert,
                savings_reminder,
                investment_risk_tolerance,
                notifications
            FROM user_preferences
            WHERE user_id = :user_id
        """),
        {'user_id': user_id}
    ).fetchone()
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Désérialiser les notifications (stockées en JSON)
    # ----------------------------------------------------------
    # La colonne 'notifications' contient un objet JSON comme :
    #   {"email": true, "push": false, "sms": false}
    # On doit le convertir en dictionnaire Python pour l'exploiter.
    # ----------------------------------------------------------
    notifications = {}
    if result and result.notifications:
        try:
            # json.loads() : convertit une chaîne JSON en dictionnaire Python
            notifications = json.loads(result.notifications)
        except (json.JSONDecodeError, TypeError):
            # Si le JSON est mal formé, on utilise un dictionnaire vide
            notifications = {}
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Construire et retourner la réponse JSON
    # ----------------------------------------------------------
    # On utilise .get() pour les dictionnaires (valeur par défaut si clé absente)
    # float() : convertit le Decimal SQL en nombre flottant (JSON)
    # bool() : garantit que c'est un booléen (pas None)
    # ----------------------------------------------------------
    return jsonify({
        'currency': result.currency if result and result.currency else 'EUR',
        'theme': result.theme if result and result.theme else 'system',
        'language': result.language if result and result.language else 'fr',
        'alert_threshold': float(result.alert_threshold) if result and result.alert_threshold else 100.00,
        'monthly_budget_alert': bool(result.monthly_budget_alert) if result and result.monthly_budget_alert is not None else True,
        'savings_reminder': bool(result.savings_reminder) if result and result.savings_reminder is not None else True,
        'investment_risk_tolerance': result.investment_risk_tolerance if result and result.investment_risk_tolerance else 'medium',
        'email_notifications': notifications.get('email', False),
        'push_notifications': notifications.get('push', False)
    }), 200  # 200 = OK


# ==============================================================
# ROUTE 2 : MODIFIER LES PRÉFÉRENCES (PUT /api/preferences)
# ==============================================================
# Cette route est PROTÉGÉE (nécessite un token JWT valide)
# PUT est la méthode HTTP pour MODIFIER complètement une ressource
# ==============================================================

@preferences_bp.route('/preferences', methods=['PUT'])
@token_required
def update_preferences():
    """
    MET À JOUR LES PRÉFÉRENCES DE L'UTILISATEUR CONNECTÉ
    
    ATTENDU (JSON) - tous les champs sont OPTIONNELS :
        {
            "currency": "USD",           // Devise (optionnel)
            "theme": "dark",             // Thème (optionnel)
            "language": "en",            // Langue (optionnel)
            "alert_threshold": 150.00,   // Seuil d'alerte (optionnel)
            "monthly_budget_alert": false,   // Désactiver alerte budget (optionnel)
            "savings_reminder": true,        // Activer rappel épargne (optionnel)
            "investment_risk_tolerance": "high", // Risque élevé (optionnel)
            "email_notifications": true,    // Activer emails (optionnel)
            "push_notifications": false     // Désactiver push (optionnel)
        }
    
    RETOURNE (200 OK) :
        {
            "message": "Préférences mises à jour avec succès"
        }
    
    ERREURS POSSIBLES :
        - 400 : Données invalides (devise inexistante, langue non autorisée, etc.)
        - 401 : Token manquant ou invalide
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'ID de l'utilisateur depuis le token
    # ----------------------------------------------------------
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Lire le JSON envoyé par le client
    # ----------------------------------------------------------
    # request.get_json() : lit le corps de la requête et le convertit en dictionnaire
    # Si le client n'a pas envoyé de JSON, cela retourne None
    # ----------------------------------------------------------
    data = request.get_json()
    
    if not data:
        return jsonify({
            'error': 'Données manquantes',
            'message': 'Le corps de la requête doit être du JSON'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : S'assurer que l'utilisateur a une ligne dans user_preferences
    # ----------------------------------------------------------
    # Même principe que dans GET : on crée les préférences par défaut si besoin
    # ----------------------------------------------------------
    db.session.execute(
        text("""
            INSERT INTO user_preferences (user_id, currency, theme, language)
            SELECT :user_id, 'EUR', 'system', 'fr'
            WHERE NOT EXISTS (SELECT 1 FROM user_preferences WHERE user_id = :user_id)
        """),
        {'user_id': user_id}
    )
    db.session.commit()
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Construction dynamique de la requête UPDATE
    # ----------------------------------------------------------
    # On va construire la requête SQL au fur et à mesure,
    # en fonction des champs que l'utilisateur a envoyés.
    # 
    # Exemple : si l'utilisateur envoie {"language": "en", "theme": "dark"}
    #   → updates = ["language = :language", "theme = :theme"]
    #   → query = "UPDATE user_preferences SET language = :language, theme = :theme ..."
    # ----------------------------------------------------------
    updates = []      # Liste des colonnes à mettre à jour (ex: ["language = :language"])
    params = {'user_id': user_id}  # Dictionnaire des paramètres (ex: {'user_id': '123', 'language': 'en'})
    
    # ----------------------------------------------------------
    # 4.1. Devise (currency)
    # ----------------------------------------------------------
    if 'currency' in data:
        # Vérifier que la devise est dans la liste blanche
        if data['currency'] not in VALID_CURRENCIES:
            return jsonify({
                'error': 'Devise invalide',
                'message': f'Devise autorisée : {", ".join(VALID_CURRENCIES)}'
            }), 400
        updates.append("currency = :currency")
        params['currency'] = data['currency']
    
    # ----------------------------------------------------------
    # 4.2. Thème (theme)
    # ----------------------------------------------------------
    if 'theme' in data:
        if data['theme'] not in VALID_THEMES:
            return jsonify({
                'error': 'Thème invalide',
                'message': f'Thème autorisé : {", ".join(VALID_THEMES)}'
            }), 400
        updates.append("theme = :theme")
        params['theme'] = data['theme']
    
    # ----------------------------------------------------------
    # 4.3. Langue (language)
    # ----------------------------------------------------------
    if 'language' in data:
        if data['language'] not in VALID_LANGUAGES:
            return jsonify({
                'error': 'Langue invalide',
                'message': f'Langue autorisée : {", ".join(VALID_LANGUAGES)}'
            }), 400
        updates.append("language = :language")
        params['language'] = data['language']
    
    # ----------------------------------------------------------
    # 4.4. Seuil d'alerte (alert_threshold)
    # ----------------------------------------------------------
    # Limite haute à 10 000€ pour éviter les abus (ex: 1 milliard)
    # ----------------------------------------------------------
    if 'alert_threshold' in data:
        try:
            threshold = float(data['alert_threshold'])
        except (ValueError, TypeError):
            return jsonify({
                'error': 'Seuil invalide',
                'message': 'Le seuil d\'alerte doit être un nombre'
            }), 400
        
        # Vérifier que le seuil est entre 0 et 10 000
        if threshold < 0 or threshold > 10000:
            return jsonify({
                'error': 'Seuil invalide',
                'message': 'Le seuil d\'alerte doit être entre 0 et 10 000'
            }), 400
        updates.append("alert_threshold = :alert_threshold")
        params['alert_threshold'] = threshold
    
    # ----------------------------------------------------------
    # 4.5. Alerte budget mensuel (monthly_budget_alert)
    # ----------------------------------------------------------
    # isinstance(variable, bool) : vérifie que la valeur est bien un booléen
    # ----------------------------------------------------------
    if 'monthly_budget_alert' in data:
        if not isinstance(data['monthly_budget_alert'], bool):
            return jsonify({
                'error': 'Valeur invalide',
                'message': 'monthly_budget_alert doit être un booléen (true/false)'
            }), 400
        updates.append("monthly_budget_alert = :monthly_budget_alert")
        params['monthly_budget_alert'] = data['monthly_budget_alert']
    
    # ----------------------------------------------------------
    # 4.6. Rappel épargne (savings_reminder)
    # ----------------------------------------------------------
    if 'savings_reminder' in data:
        if not isinstance(data['savings_reminder'], bool):
            return jsonify({
                'error': 'Valeur invalide',
                'message': 'savings_reminder doit être un booléen (true/false)'
            }), 400
        updates.append("savings_reminder = :savings_reminder")
        params['savings_reminder'] = data['savings_reminder']
    
    # ----------------------------------------------------------
    # 4.7. Tolérance au risque (investment_risk_tolerance)
    # ----------------------------------------------------------
    if 'investment_risk_tolerance' in data:
        if data['investment_risk_tolerance'] not in VALID_RISKS:
            return jsonify({
                'error': 'Tolérance au risque invalide',
                'message': f'Tolérance autorisée : {", ".join(VALID_RISKS)}'
            }), 400
        updates.append("investment_risk_tolerance = :investment_risk_tolerance")
        params['investment_risk_tolerance'] = data['investment_risk_tolerance']
    
    # ----------------------------------------------------------
    # 4.8. Notifications (email et push)
    # ----------------------------------------------------------
    # Les notifications sont stockées dans une colonne JSON.
    # On lit l'ancien JSON, on le modifie, et on le réécrit.
    # ----------------------------------------------------------
    if 'email_notifications' in data or 'push_notifications' in data:
        
        # Récupérer les notifications actuelles (sous forme de dictionnaire)
        current = db.session.execute(
            text("SELECT notifications FROM user_preferences WHERE user_id = :user_id"),
            {'user_id': user_id}
        ).fetchone()
        
        notifications = {}
        if current and current.notifications:
            try:
                notifications = json.loads(current.notifications)
            except (json.JSONDecodeError, TypeError):
                notifications = {}
        
        # Mettre à jour les champs demandés
        if 'email_notifications' in data:
            if not isinstance(data['email_notifications'], bool):
                return jsonify({
                    'error': 'Valeur invalide',
                    'message': 'email_notifications doit être un booléen'
                }), 400
            notifications['email'] = data['email_notifications']
        
        if 'push_notifications' in data:
            if not isinstance(data['push_notifications'], bool):
                return jsonify({
                    'error': 'Valeur invalide',
                    'message': 'push_notifications doit être un booléen'
                }), 400
            notifications['push'] = data['push_notifications']
        
        # Ajouter la mise à jour à la requête
        updates.append("notifications = :notifications")
        params['notifications'] = json.dumps(notifications)  # Convertir dict → JSON string
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Exécuter la mise à jour (si des champs ont changé)
    # ----------------------------------------------------------
    if updates:
        # Construire la requête SQL dynamique
        # Exemple : "UPDATE user_preferences SET language = :language, theme = :theme, updated_at = CURRENT_TIMESTAMP WHERE user_id = :user_id"
        query = f"""
            UPDATE user_preferences
            SET {', '.join(updates)}, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = :user_id
        """
        # Exécuter la requête avec les paramètres
        db.session.execute(text(query), params)
        db.session.commit()  # Sauvegarder les modifications
    
    # ----------------------------------------------------------
    # ÉTAPE 6 : Retourner un message de succès
    # ----------------------------------------------------------
    return jsonify({
        'message': 'Préférences mises à jour avec succès'
    }), 200

# ===================================================================
# NOTES IMPORTANTES POUR DÉBUTANT
# ===================================================================
#
# 1. POURQUOI DES LISTES BLANCHES ?
#    Les listes blanches (VALID_CURRENCIES, VALID_THEMES, etc.) empêchent
#    l'utilisateur d'envoyer n'importe quelle valeur. C'est une sécurité.
#    Exemple : si un hacker envoie {"currency": "HACKED"}, la requête est refusée.
#
# 2. POURQUOI UTILISER DES PARAMÈTRES NOMMÉS (:user_id, :language) ?
#    Pour éviter les injections SQL. Si on concaténait les chaînes, un hacker
#    pourrait injecter du SQL malveillant. Avec les paramètres nommés, c'est sûr.
#
# 3. POURQUOI float() ET bool() ?
#    MySQL retourne les nombres en Decimal (pas compatible JSON) et les booléens
#    sous forme de 0/1. On convertit pour que le JSON soit propre.
#
# 4. POURQUOI updated_at = CURRENT_TIMESTAMP ?
#    Pour savoir quand la ligne a été modifiée pour la dernière fois.
#    Utile pour le débogage et les audits.
#
# 5. POURQUOI INSERT ... WHERE NOT EXISTS ?
#    Pour les anciens comptes qui n'ont pas encore de préférences (créés avant la V2).
#    Cela évite une erreur "ligne non trouvée" lors du UPDATE.
# ===================================================================

# ===================================================================
# FIN DE routes/preferences.py
# ===================================================================