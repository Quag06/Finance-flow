# ===================================================================
# routes/exports.py - Export CSV et PDF
# AUTEUR : Quick Agur
# DATE : 2026-05-20
# ===================================================================
# BUT : Permettre à l'utilisateur d'exporter ses données (dépenses,
#       revenus, objectifs d'épargne) au format CSV ou PDF.
# ===================================================================
# EXPLICATION  :
#
#   QU'EST-CE QU'UN EXPORT ?
#     L'export est l'action de sauvegarder les données de l'application
#     sur le disque dur de l'utilisateur, sous forme de fichier.
#
#   POURQUOI CSV ?
#     CSV = Comma-Separated Values (valeurs séparées par des virgules)
#     Ce format est lisible par Excel, Google Sheets, et tous les tableurs.
#
#   POURQUOI PDF ?
#     PDF = Portable Document Format
#     Ce format est idéal pour l'impression ou l'archivage (non modifiable).
#
#   COMMENT ÇA MARCHE ?
#     1. L'utilisateur choisit le type de données (dépenses/revenus/objectifs)
#     2. Il choisit le format (CSV ou PDF)
#     3. Le backend génère le fichier et le renvoie
#     4. L'export est enregistré dans la table export_logs (pour traçabilité)
# ===================================================================

from flask import Blueprint, request, jsonify, g, send_file
from sqlalchemy import text
from core.database import db
from middleware.auth import token_required
import csv
import io
from datetime import datetime
import os
import re

# ==============================================================
# CRÉATION DU BLUEPRINT
# ==============================================================
exports_bp = Blueprint('exports', __name__, url_prefix='/api')

# ==============================================================
# CONSTANTES
# ==============================================================
# Dossier où seront stockés les exports (à créer s'il n'existe pas)
EXPORT_DIR = 'exports'

# Nombre maximum de lignes à exporter (sécurité : évite les exports trop lourds)
MAX_EXPORT_ROWS = 10000


# ==============================================================
# FONCTIONS UTILITAIRES
# ==============================================================

def sanitize_filename(filename):
    """
    Nettoie un nom de fichier pour supprimer les caractères dangereux.
    
    PARAMÈTRE : filename - nom de fichier proposé par l'utilisateur
    RETOURNE : nom de fichier sécurisé (sans /, \, ., etc.)
    
    SÉCURITÉ :
        Évite les attaques par path traversal (ex: "../../../etc/passwd")
    """
    # Supprimer les caractères non autorisés
    # Seules les lettres, chiffres, underscore, tiret, point sont autorisés
    safe_name = re.sub(r'[^a-zA-Z0-9_.-]', '_', filename)
    # Supprimer les points au début (cachés)
    safe_name = safe_name.lstrip('.')
    # Tronquer à 100 caractères maximum
    return safe_name[:100]


def generate_csv_filename(user_id, data_type):
    """
    Génère un nom de fichier CSV unique.
    
    PARAMÈTRES :
        user_id - ID de l'utilisateur
        data_type - type de données (expenses, income, savings)
    
    RETOURNE : nom de fichier (ex: "user_123456_expenses_20260520_143052.csv")
    """
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    return f"user_{user_id}_{data_type}_{timestamp}.csv"


def generate_pdf_filename(user_id, data_type):
    """
    Génère un nom de fichier PDF unique.
    """
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    return f"user_{user_id}_{data_type}_{timestamp}.pdf"


def log_export(user_id, export_type, file_path):
    """
    Enregistre l'export dans la table export_logs (pour traçabilité).
    
    PARAMÈTRES :
        user_id - ID de l'utilisateur
        export_type - 'csv' ou 'pdf'
        file_path - chemin du fichier généré
    """
    db.session.execute(
        text("""
            INSERT INTO export_logs (user_id, type, file_path)
            VALUES (:user_id, :type, :file_path)
        """),
        {'user_id': user_id, 'type': export_type, 'file_path': file_path}
    )
    db.session.commit()


# ==============================================================
# ROUTE 1 : EXPORT DES DÉPENSES EN CSV
# ==============================================================

@exports_bp.route('/exports/expenses/csv', methods=['GET'])
@token_required
def export_expenses_csv():
    """
    EXPORTE LES DÉPENSES DE L'UTILISATEUR AU FORMAT CSV
    
    PARAMÈTRES OPTIONNELS (query string) :
        start_date : date de début (YYYY-MM-DD)
        end_date : date de fin (YYYY-MM-DD)
        category_id : filtrer par catégorie (optionnel)
    
    RETOURNE : un fichier CSV téléchargeable
    
    ERREURS POSSIBLES :
        - 400 : Paramètres invalides
        - 401 : Token invalide
        - 404 : Aucune donnée à exporter
        - 500 : Erreur lors de la génération
    """
    
    # ----------------------------------------------------------
    # ÉTAPE 1 : Récupérer l'ID utilisateur
    # ----------------------------------------------------------
    user_id = g.user_id
    
    # ----------------------------------------------------------
    # ÉTAPE 2 : Récupérer les paramètres optionnels
    # ----------------------------------------------------------
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    category_id = request.args.get('category_id', type=int)
    
    # ----------------------------------------------------------
    # ÉTAPE 3 : Construire la requête SQL
    # ----------------------------------------------------------
    # On joint la table categories pour avoir le nom de la catégorie
    query = """
        SELECT 
            e.expense_id,
            e.expense_date,
            c.category_name,
            e.amount,
            e.description,
            e.location,
            e.payment_method,
            e.created_at
        FROM expenses e
        JOIN categories c ON e.category_id = c.category_id
        WHERE e.user_id = :user_id
    """
    params = {'user_id': user_id}
    
    # Ajouter les filtres optionnels
    if start_date:
        query += " AND e.expense_date >= :start_date"
        params['start_date'] = start_date
    
    if end_date:
        query += " AND e.expense_date <= :end_date"
        params['end_date'] = end_date
    
    if category_id:
        query += " AND e.category_id = :category_id"
        params['category_id'] = category_id
    
    # Ajouter une limite de sécurité (MAX_EXPORT_ROWS)
    query += f" LIMIT {MAX_EXPORT_ROWS}"
    
    # ----------------------------------------------------------
    # ÉTAPE 4 : Exécuter la requête
    # ----------------------------------------------------------
    results = db.session.execute(text(query), params).fetchall()
    
    if not results:
        return jsonify({
            'error': 'Aucune donnée',
            'message': 'Aucune dépense à exporter pour les critères sélectionnés'
        }), 404
    
    # ----------------------------------------------------------
    # ÉTAPE 5 : Générer le CSV en mémoire (sans écrire sur disque)
    # ----------------------------------------------------------
    output = io.StringIO()
    writer = csv.writer(output, delimiter=';')  # Délimiteur ';' pour Excel français
    
    # En-têtes
    writer.writerow([
        'ID', 'Date', 'Catégorie', 'Montant (€)', 'Description', 
        'Lieu', 'Moyen de paiement', 'Date de création'
    ])
    
    # Données
    for row in results:
        writer.writerow([
            row.expense_id,
            row.expense_date.strftime('%Y-%m-%d') if row.expense_date else '',
            row.category_name,
            f"{float(row.amount):.2f}".replace('.', ','),  # Format français
            row.description or '',
            row.location or '',
            row.payment_method or '',
            row.created_at.strftime('%Y-%m-%d %H:%M:%S') if row.created_at else ''
        ])
    
    # ----------------------------------------------------------
    # ÉTAPE 6 : Envoyer le fichier au client
    # ----------------------------------------------------------
    output.seek(0)
    
    # Générer le nom du fichier
    filename = generate_csv_filename(user_id, 'expenses')
    
    # Enregistrer dans les logs
    log_export(user_id, 'csv', filename)
    
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),  # utf-8-sig pour Excel
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )


# ==============================================================
# ROUTE 2 : EXPORT DES REVENUS EN CSV
# ==============================================================

@exports_bp.route('/exports/income/csv', methods=['GET'])
@token_required
def export_income_csv():
    """
    EXPORTE LES REVENUS DE L'UTILISATEUR AU FORMAT CSV
    """
    
    user_id = g.user_id
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    category_id = request.args.get('category_id', type=int)
    
    query = """
        SELECT 
            i.income_id,
            i.income_date,
            c.category_name,
            i.amount,
            i.source,
            i.description,
            i.is_recurring,
            i.created_at
        FROM income i
        JOIN categories c ON i.category_id = c.category_id
        WHERE i.user_id = :user_id
    """
    params = {'user_id': user_id}
    
    if start_date:
        query += " AND i.income_date >= :start_date"
        params['start_date'] = start_date
    
    if end_date:
        query += " AND i.income_date <= :end_date"
        params['end_date'] = end_date
    
    if category_id:
        query += " AND i.category_id = :category_id"
        params['category_id'] = category_id
    
    query += f" LIMIT {MAX_EXPORT_ROWS}"
    
    results = db.session.execute(text(query), params).fetchall()
    
    if not results:
        return jsonify({
            'error': 'Aucune donnée',
            'message': 'Aucun revenu à exporter pour les critères sélectionnés'
        }), 404
    
    output = io.StringIO()
    writer = csv.writer(output, delimiter=';')
    
    writer.writerow([
        'ID', 'Date', 'Catégorie', 'Montant (€)', 'Source', 
        'Description', 'Récurrent', 'Date de création'
    ])
    
    for row in results:
        writer.writerow([
            row.income_id,
            row.income_date.strftime('%Y-%m-%d') if row.income_date else '',
            row.category_name,
            f"{float(row.amount):.2f}".replace('.', ','),
            row.source or '',
            row.description or '',
            'Oui' if row.is_recurring else 'Non',
            row.created_at.strftime('%Y-%m-%d %H:%M:%S') if row.created_at else ''
        ])
    
    output.seek(0)
    filename = generate_csv_filename(user_id, 'income')
    log_export(user_id, 'csv', filename)
    
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )


# ==============================================================
# ROUTE 3 : EXPORT DES OBJECTIFS D'ÉPARGNE EN CSV
# ==============================================================

@exports_bp.route('/exports/savings/csv', methods=['GET'])
@token_required
def export_savings_csv():
    """
    EXPORTE LES OBJECTIFS D'ÉPARGNE DE L'UTILISATEUR AU FORMAT CSV
    """
    
    user_id = g.user_id
    
    query = """
        SELECT 
            goal_id,
            goal_name,
            goal_type,
            target_amount,
            current_amount,
            deadline,
            monthly_recommended,
            status,
            created_at,
            updated_at
        FROM savings_progress_view
        WHERE user_id = :user_id
        LIMIT :limit
    """
    
    results = db.session.execute(
        text(query),
        {'user_id': user_id, 'limit': MAX_EXPORT_ROWS}
    ).fetchall()
    
    if not results:
        return jsonify({
            'error': 'Aucune donnée',
            'message': 'Aucun objectif d\'épargne à exporter'
        }), 404
    
    output = io.StringIO()
    writer = csv.writer(output, delimiter=';')
    
    writer.writerow([
        'ID', 'Nom', 'Type', 'Objectif (€)', 'Épargné (€)', 
        'Échéance', 'Recommandé/mois (€)', 'Statut', 'Créé le', 'Modifié le'
    ])
    
    for row in results:
        writer.writerow([
            row.goal_id,
            row.goal_name,
            row.goal_type,
            f"{float(row.target_amount):.2f}".replace('.', ',') if row.target_amount else '',
            f"{float(row.current_amount):.2f}".replace('.', ',') if row.current_amount else '',
            row.deadline.strftime('%Y-%m-%d') if row.deadline else '',
            f"{float(row.monthly_recommended):.2f}".replace('.', ',') if row.monthly_recommended else '',
            row.status or '',
            row.created_at.strftime('%Y-%m-%d %H:%M:%S') if row.created_at else '',
            row.updated_at.strftime('%Y-%m-%d %H:%M:%S') if row.updated_at else ''
        ])
    
    output.seek(0)
    filename = generate_csv_filename(user_id, 'savings')
    log_export(user_id, 'csv', filename)
    
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8-sig')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )


# ==============================================================
# ROUTE 4 : EXPORT PDF (version simplifiée)
# ==============================================================
# NOTE : La génération PDF complète nécessite la bibliothèque WeasyPrint
#        Cette version est une ébauche qui sera complétée dans la V3.
# ==============================================================

@exports_bp.route('/exports/expenses/pdf', methods=['GET'])
@token_required
def export_expenses_pdf():
    """
    EXPORTE LES DÉPENSES AU FORMAT PDF (version simplifiée)
    
    NOTE : Pour une version complète, installer WeasyPrint :
        pip install weasyprint
    
    Cette version retourne une erreur indiquant que la fonctionnalité
    sera disponible dans la prochaine version.
    """
    
    return jsonify({
        'error': 'Fonctionnalité à venir',
        'message': 'L\'export PDF sera disponible dans la version 3 de l\'application.\nEn attendant, utilisez l\'export CSV.'
    }), 501  # 501 = Not Implemented

# ===================================================================
# NOTES IMPORTANTES POUR LA SÉCURITÉ
# ===================================================================
#
# 1. LIMITE DE LIGNES (MAX_EXPORT_ROWS = 10000)
#    Empêche un utilisateur d'exporter des millions de lignes
#    et de surcharger le serveur.
#
# 2. NETTOYAGE DES NOMS DE FICHIERS (sanitize_filename)
#    Évite les attaques par path traversal (ex: ../../../config.py)
#
# 3. PARAMÈTRES NOMMÉS DANS LES REQUÊTES SQL
#    Empêche les injections SQL.
#
# 4. LOGS D'EXPORT (table export_logs)
#    Permet de tracer qui a exporté quoi et quand.
#    Utile pour l'audit et la conformité RGPD.
#
# 5. PAS DE FICHIER TEMPORAIRE SUR DISQUE
#    Le CSV est généré en mémoire (io.StringIO) puis envoyé.
#    Évite de laisser des fichiers sensibles sur le serveur.
# ===================================================================

# ===================================================================
# FIN DE routes/exports.py
# ===================================================================