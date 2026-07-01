# ===================================================================
# routes/imports.py - Import CSV (dépenses et revenus)
# AUTEUR : Quick Agur 
# DATE : 2026-05-20
# ===================================================================
# BUT : Permettre à l'utilisateur d'importer un fichier CSV contenant
#       des transactions (dépenses ou revenus) pour les ajouter
#       automatiquement à la base de données.
# ===================================================================
# EXPLICATION  :
#
#   QU'EST-CE QU'UN FICHIER CSV ?
#     CSV = Comma-Separated Values (valeurs séparées par des virgules)
#     C'est un format de fichier très utilisé par les banques et Excel.
#     Exemple d'une ligne :
#       "2026-05-20","Alimentation",-45.90,"Courses Carrefour","Carrefour","card"
#
#   COMMENT ÇA MARCHE ?
#     1. L'utilisateur télécharge un fichier CSV
#     2. Le backend lit le fichier ligne par ligne
#     3. Pour chaque ligne, on crée une dépense ou un revenu
#     4. On ignore les lignes avec erreurs (avec un rapport)
#
#   FORMAT ATTENDU :
#     date,category,amount,description,location,payment_method,type
#     Exemple :
#       date,category,amount,description,location,payment_method,type
#       2026-05-20,Alimentation,-45.90,Courses Carrefour,Carrefour,card,expense
#       2026-05-25,Salaire,2500.00,Salaire mai,Société X,transfer,income
#
#     Pour une DÉPENSE : amount négatif, type="expense"
#     Pour un REVENU : amount positif, type="income"
# ===================================================================

from flask import Blueprint, request, jsonify, g
from sqlalchemy import text
from core.database import db
from middleware.auth import token_required
import csv
import io
from datetime import datetime

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
imports_bp = Blueprint('imports', __name__, url_prefix='/api')

# ==============================================================
# CONSTANTES (limites de sécurité)
# ==============================================================
# Taille maximale du fichier CSV (5 Mo)
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 242 880 octets

# Types MIME autorisés pour les fichiers CSV
ALLOWED_MIME_TYPES = ['text/csv', 'application/vnd.ms-excel', 'text/plain']

# Mapping des noms de colonnes (supporte plusieurs formats)
COLUMN_MAPPING = {
    'date': ['date', 'transaction_date', 'date_operation'],
    'category': ['category', 'categorie', 'catégorie', 'category_name'],
    'amount': ['amount', 'montant', 'prix', 'value'],
    'description': ['description', 'libelle', 'libellé', 'note', 'notes'],
    'location': ['location', 'lieu', 'place', 'magasin', 'store'],
    'payment_method': ['payment_method', 'payment', 'paiement', 'moyen', 'method'],
    'type': ['type', 'transaction_type', 'sens']
}

# Moyens de paiement autorisés
VALID_PAYMENT_METHODS = ['cash', 'card', 'transfer', 'other']

# Types de transactions autorisés
VALID_TYPES = ['expense', 'income']


# ==============================================================
# FONCTIONS UTILITAIRES (validation)
# ==============================================================

def validate_date(date_string):
    """
    Valide et convertit une date au format YYYY-MM-DD.
    
    PARAMÈTRE : date_string - chaîne de caractères (ex: "2026-05-20")
    RETOURNE : objet date ou None si invalide
    """
    try:
        return datetime.strptime(date_string, '%Y-%m-%d').date()
    except (ValueError, TypeError):
        return None


def validate_amount(amount_string):
    """
    Valide et convertit un montant.
    
    PARAMÈTRE : amount_string - chaîne (ex: "-45.90" ou "45,90")
    RETOURNE : float ou None si invalide
    """
    try:
        # Remplacer la virgule par un point (format français)
        cleaned = amount_string.replace(',', '.')
        amount = float(cleaned)
        return amount
    except (ValueError, TypeError):
        return None


def detect_headers(headers):
    """
    Détecte automatiquement les colonnes du CSV en fonction des noms.
    
    PARAMÈTRE : headers - liste des noms de colonnes
    RETOURNE : dictionnaire de correspondance {colonne_standard: index}
    """
    mapping = {}
    
    # Parcourir chaque colonne standard
    for standard, possible_names in COLUMN_MAPPING.items():
        for idx, header in enumerate(headers):
            # Nettoyer le header (minuscules, sans accents simple)
            clean_header = header.lower().strip().replace('é', 'e').replace('è', 'e')
            if clean_header in possible_names:
                mapping[standard] = idx
                break
    
    return mapping


# ==============================================================
# ROUTE : IMPORT CSV (POST /api/imports/csv)
# ==============================================================

@imports_bp.route('/imports/csv', methods=['POST'])
@token_required
def import_csv():
    """
    IMPORTE UN FICHIER CSV POUR CRÉER DES DÉPENSES ET REVENUS
    
    ATTENDU (multipart/form-data) :
        file : le fichier CSV à importer
    
    RETOURNE (200 OK) :
        {
            "message": "Import terminé",
            "processed": 10,
            "success": 8,
            "errors": 2,
            "details": [
                {"line": 2, "error": "Montant invalide"},
                {"line": 5, "error": "Catégorie inexistante"}
            ]
        }
    
    ERREURS POSSIBLES :
        - 400 : Aucun fichier fourni
        - 400 : Type de fichier non autorisé
        - 400 : Fichier trop volumineux (>5 Mo)
        - 401 : Token invalide ou expiré
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'ID de l'utilisateur
    # ----------------------------------------------------------
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Vérifier qu'un fichier a été envoyé
    # ----------------------------------------------------------
    if 'file' not in request.files:
        return jsonify({
            'error': 'Aucun fichier',
            'message': 'Veuillez fournir un fichier CSV dans le champ "file"'
        }), 400
    
    file = request.files['file']
    
    # Vérifier que le fichier a un nom
    if file.filename == '':
        return jsonify({
            'error': 'Fichier sans nom',
            'message': 'Le fichier doit avoir un nom'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Vérifier le type de fichier
    # ----------------------------------------------------------
    # Sécurité : on vérifie à la fois l'extension et le MIME type
    if not file.filename.lower().endswith('.csv'):
        return jsonify({
            'error': 'Type de fichier invalide',
            'message': 'Le fichier doit avoir l\'extension .csv'
        }), 400
    
    # Vérifier le MIME type
    mime_type = file.mimetype
    if mime_type not in ALLOWED_MIME_TYPES:
        return jsonify({
            'error': 'Type MIME invalide',
            'message': f'Type MIME non autorisé : {mime_type}. Attendu : text/csv'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Vérifier la taille du fichier
    # ----------------------------------------------------------
    file.seek(0, 2)  # Se déplacer à la fin du fichier
    file_size = file.tell()
    file.seek(0)  # Revenir au début
    
    if file_size > MAX_FILE_SIZE:
        return jsonify({
            'error': 'Fichier trop volumineux',
            'message': f'Le fichier dépasse la taille maximale de {MAX_FILE_SIZE // (1024*1024)} Mo'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Lire et parser le CSV
    # ----------------------------------------------------------
    try:
        # Lire le contenu du fichier en mémoire
        content = file.read().decode('utf-8')
        
        # Utiliser io.StringIO pour simuler un fichier
        csv_file = io.StringIO(content)
        
        # Détecter le délimiteur (virgule ou point-virgule)
        sample = csv_file.read(1024)
        csv_file.seek(0)
        delimiter = ';' if ';' in sample else ','
        
        # Lire le CSV
        reader = csv.reader(csv_file, delimiter=delimiter)
        rows = list(reader)
        
        if len(rows) < 2:
            return jsonify({
                'error': 'Fichier vide',
                'message': 'Le fichier CSV ne contient pas assez de lignes'
            }), 400
        
    except UnicodeDecodeError:
        return jsonify({
            'error': 'Encodage invalide',
            'message': 'Le fichier doit être encodé en UTF-8'
        }), 400
    except Exception as e:
        return jsonify({
            'error': 'Erreur de lecture',
            'message': f'Impossible de lire le fichier CSV : {str(e)}'
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 6 : Détecter les en-têtes (headers)
    # ----------------------------------------------------------
    headers = rows[0]
    column_mapping = detect_headers(headers)
    
    # Vérifier que les colonnes essentielles sont présentes
    required_columns = ['date', 'category', 'amount', 'type']
    missing_columns = [col for col in required_columns if col not in column_mapping]
    
    if missing_columns:
        return jsonify({
            'error': 'Format CSV invalide',
            'message': f'Colonnes manquantes : {", ".join(missing_columns)}',
            'headers_trouves': headers,
            'mapping_detecte': column_mapping
        }), 400
    
    # ----------------------------------------------------------
    # ÉTAPE 7 : Traiter chaque ligne
    # ----------------------------------------------------------
    success_count = 0
    error_count = 0
    errors_details = []
    
    for line_num, row in enumerate(rows[1:], start=2):  # Commencer à la ligne 2 (après les en-têtes)
        try:
            # --------------------------------------------------
            # Extraire les valeurs
            # --------------------------------------------------
            date_str = row[column_mapping['date']].strip()
            category_name = row[column_mapping['category']].strip()
            amount_str = row[column_mapping['amount']].strip()
            transaction_type = row[column_mapping['type']].strip().lower()
            
            # Options (avec valeurs par défaut)
            description = row[column_mapping.get('description', -1)].strip() if column_mapping.get('description', -1) >= 0 and len(row) > column_mapping.get('description', -1) else ''
            location = row[column_mapping.get('location', -1)].strip() if column_mapping.get('location', -1) >= 0 and len(row) > column_mapping.get('location', -1) else ''
            payment_method = row[column_mapping.get('payment_method', -1)].strip().lower() if column_mapping.get('payment_method', -1) >= 0 and len(row) > column_mapping.get('payment_method', -1) else 'card'
            
            # --------------------------------------------------
            # VALIDATION
            # --------------------------------------------------
            
            # Valider la date
            expense_date = validate_date(date_str)
            if not expense_date:
                errors_details.append({'line': line_num, 'error': f'Date invalide : {date_str}'})
                error_count += 1
                continue
            
            # Valider le type de transaction
            if transaction_type not in VALID_TYPES:
                errors_details.append({'line': line_num, 'error': f'Type invalide : {transaction_type}. Attendu : expense ou income'})
                error_count += 1
                continue
            
            # Valider le montant
            amount = validate_amount(amount_str)
            if amount is None or amount == 0:
                errors_details.append({'line': line_num, 'error': f'Montant invalide : {amount_str}'})
                error_count += 1
                continue
            
            # Pour une dépense, le montant doit être positif (on prend la valeur absolue)
            if transaction_type == 'expense':
                amount = abs(amount)
            else:
                amount = abs(amount)  # Pour un revenu aussi, positif
            
            # Valider le moyen de paiement
            if payment_method not in VALID_PAYMENT_METHODS:
                payment_method = 'card'  # Valeur par défaut
            
            # --------------------------------------------------
            # INSÉRER DANS LA BASE DE DONNÉES
            # --------------------------------------------------
            
            if transaction_type == 'expense':
                # Appeler la procédure stockée pour ajouter une dépense
                db.session.execute(
                    text("""
                        CALL AddExpenseWithTransaction(
                            :user_id, :category_name, :amount, :description,
                            :expense_date, :location, :payment_method,
                            @expense_id, @status, @message
                        )
                    """),
                    {
                        'user_id': user_id,
                        'category_name': category_name,
                        'amount': amount,
                        'description': description,
                        'expense_date': expense_date,
                        'location': location,
                        'payment_method': payment_method
                    }
                )
                
                # Récupérer le résultat de la procédure
                output = db.session.execute(
                    text("SELECT @status AS status, @message AS message")
                ).fetchone()
                
                if output.status == 'ERROR':
                    errors_details.append({'line': line_num, 'error': output.message})
                    error_count += 1
                    continue
                
            else:  # income
                # Récupérer l'ID de la catégorie
                category = db.session.execute(
                    text("SELECT category_id FROM categories WHERE category_name = :name AND category_type = 'income'"),
                    {'name': category_name}
                ).fetchone()
                
                if not category:
                    errors_details.append({'line': line_num, 'error': f'Catégorie "{category_name}" non trouvée pour les revenus'})
                    error_count += 1
                    continue
                
                # Insérer le revenu
                db.session.execute(
                    text("""
                        INSERT INTO income (user_id, category_id, amount, description, income_date, source, is_recurring)
                        VALUES (:user_id, :category_id, :amount, :description, :income_date, :source, FALSE)
                    """),
                    {
                        'user_id': user_id,
                        'category_id': category.category_id,
                        'amount': amount,
                        'description': description,
                        'income_date': expense_date,
                        'source': location or 'Import CSV'
                    }
                )
            
            db.session.commit()
            success_count += 1
            
        except Exception as e:
            errors_details.append({'line': line_num, 'error': f'Erreur inattendue : {str(e)}'})
            error_count += 1
            db.session.rollback()
    
    # ----------------------------------------------------------
    # ÉTAPE 8 : Retourner le rapport
    # ----------------------------------------------------------
    return jsonify({
        'message': 'Import terminé',
        'processed': success_count + error_count,
        'success': success_count,
        'errors': error_count,
        'details': errors_details[:20]  # Limiter à 20 erreurs pour ne pas surcharger la réponse
    }), 200

# ===================================================================
# FIN DE routes/imports.py
# ===================================================================