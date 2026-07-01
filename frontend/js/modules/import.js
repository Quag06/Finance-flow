// ===================================================================
// import.js - Gestion de l'import CSV (dépenses et revenus)
// AUTEUR : Quick Agur
// DATE : 2026-05-24
// VERSION : 1.0 (première version complète)
// ===================================================================
// BUT : Permettre à l'utilisateur d'importer un fichier CSV contenant
//       des transactions (dépenses et revenus) pour les ajouter
//       automatiquement à la base de données.
// ===================================================================
// FONCTIONNALITÉS DANS CE FICHIER :
//   1. Drag & Drop (glisser-déposer un fichier)
//   2. Sélection manuelle via bouton "Parcourir"
//   3. Validation du fichier (extension .csv, taille max 5 Mo)
//   4. Lecture et parsing du CSV
//   5. Affichage de l'aperçu (5 premières lignes)
//   6. Upload vers le backend (POST /api/imports/csv)
//   7. Barre de progression pendant l'import
//   8. Affichage du rapport (succès/erreurs)
//   9. Reset du formulaire pour un nouvel import
// ===================================================================
// SÉCURITÉ DANS CE FICHIER :
//   1. escapeHtml() - Protège contre les injections XSS
//   2. Validation de l'extension (.csv uniquement)
//   3. Limitation de la taille du fichier (5 Mo)
//   4. Désactivation du bouton pendant l'import (anti-double soumission)
//   5. Utilisation de FormData pour l'upload
//   6. Affichage des erreurs sans injection XSS (textContent)
//   7. Nettoyage des données avant affichage
// ===================================================================
// NOTES POUR LE DÉVELOPPEUR (dans 2 ans) :
//   - La fonction t() permet de traduire les textes dynamiques
//   - Le format CSV attendu : date,category,amount,description,location,payment_method,type
//   - L'upload utilise l'API POST /api/imports/csv
//   - Le backend routes/imports.py gère l'insertion avec la procédure AddExpenseWithTransaction
//   - La taille maximale du fichier est définie dans MAX_FILE_SIZE (5 Mo)
//   - Les erreurs sont affichées ligne par ligne pour faciliter la correction
// ===================================================================

// ==============================================================
// 0. IMPORT DES FONCTIONS UTILITAIRES GLOBALES
// ==============================================================
// Ces fonctions sont définies dans d'autres fichiers :
//   - formatCurrency()    → formatters.js
//   - formatDate()        → formatters.js
//   - getTranslation()    → i18n.js
//   - apiPost()           → client.js
//   - showNotification()  → notifications.js
// ==============================================================

// ==============================================================
// 1. FONCTION DE TRADUCTION POUR TEXTES DYNAMIQUES
// ==============================================================
// Pourquoi cette fonction ?
//   - Les textes statiques (HTML) sont traduits via data-i18n
//   - Les textes dynamiques (JS) comme les messages d'erreur
//     doivent être traduits manuellement.
//   - Cette fonction vérifie si i18n.js est chargé.
// ==============================================================
function t(text, i18nKey) {
    if (typeof getTranslation === 'function') {
        const translated = getTranslation(i18nKey);
        if (translated && translated !== i18nKey) {
            return translated;
        }
    }
    return text;
}

// ==============================================================
// 2. CONSTANTES
// ==============================================================
// Taille maximale du fichier CSV : 5 Mo (5 * 1024 * 1024 octets)
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Extensions autorisées (uniquement CSV)
const ALLOWED_EXTENSIONS = ['.csv'];

// Colonnes attendues dans le fichier CSV (ordre exact)
const EXPECTED_COLUMNS = ['date', 'category', 'amount', 'description', 'location', 'payment_method', 'type'];

// ==============================================================
// 3. PROTECTION XSS (contre les injections)
// ==============================================================
// Cette fonction remplace les caractères dangereux par leurs équivalents HTML
// Exemple : "<script>" devient "&lt;script&gt;"
function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ==============================================================
// 4. AFFICHER UNE NOTIFICATION (TOAST)
// ==============================================================
function showNotification(message, type = 'info') {
    // Créer l'élément div pour la notification
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Sélectionner l'icône selon le type
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    // Insérer le message dans le div
    toast.innerHTML = `<i class="fas ${icon}"></i> ${escapeHtml(message)}`;
    
    // Ajouter la notification au DOM
    document.body.appendChild(toast);
    
    // Programmer la disparition après 3 secondes    
    setTimeout(() => {
        toast.remove();
    } ,3000);
}

// ==============================================================
// 5. FORMATER LA TAILLE D'UN FICHIER (ex: 1.2 Mo)
// ==============================================================
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ==============================================================
// 6. VALIDER LE FICHIER (extension + taille)
// ==============================================================
// Retourne : { valid: boolean, error: string|null }
function validateFile(file) {
    // Vérification 1 : fichier existe
    if (!file) {
        return { valid: false, error: t('Aucun fichier sélectionné', 'import.no_file') };
    }
    
    // Vérification 2 : extension .csv
    const fileName = file.name;
    const extension = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
        return { valid: false, error: t('Le fichier doit avoir l\'extension .csv', 'import.invalid_extension') };
    }
    
    // Vérification 3 : taille du fichier (max 5 Mo)
    if (file.size > MAX_FILE_SIZE) {
        const maxSizeFormatted = formatFileSize(MAX_FILE_SIZE);
        const errorMsg = t(`Le fichier est trop volumineux (max ${maxSizeFormatted})`, 'import.file_too_large');
        return { valid: false, error: errorMsg };
    }
    
    return { valid: true, error: null };
}

// ==============================================================
// 7. LIRE ET PARSER LE FICHIER CSV
// ==============================================================
// Retourne : Promise avec les données parsées
function parseCSVFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (event) => {
            try {
                const content = event.target.result;
                // Détecter le délimiteur (virgule ou point-virgule)
                const firstLine = content.split('\n')[0];
                const delimiter = firstLine.includes(';') ? ';' : ',';
                
                // Parser le CSV en tableau de lignes
                const lines = content.split('\n').filter(line => line.trim() !== '');
                const headers = lines[0].split(delimiter).map(h => h.trim().toLowerCase());
                
                // Vérifier que les colonnes attendues sont présentes
                const missingColumns = EXPECTED_COLUMNS.filter(col => !headers.includes(col));
                if (missingColumns.length > 0) {
                    reject(new Error(`Colonnes manquantes : ${missingColumns.join(', ')}`));
                    return;
                }
                
                // Parser les lignes de données
                const rows = [];
                for (let i = 1; i < lines.length; i++) {
                    const values = lines[i].split(delimiter);
                    const row = {};
                    headers.forEach((header, index) => {
                        row[header] = values[index] ? values[index].trim() : '';
                    });
                    rows.push(row);
                }
                
                resolve({ headers, rows, delimiter });
                
            } catch (error) {
                reject(new Error(t('Erreur lors du parsing du CSV', 'import.parse_error') + ': ' + error.message));
            }
        };
        
        reader.onerror = () => {
            reject(new Error(t('Erreur de lecture du fichier', 'import.read_error')));
        };
        
        reader.readAsText(file, 'UTF-8');
    });
}

// ==============================================================
// 8. AFFICHER L'APERÇU DU CSV (5 premières lignes)
// ==============================================================
function renderPreview(rows, headers) {
    const previewContainer = document.getElementById('previewContainer');
    const previewHeader = document.getElementById('previewHeader');
    const previewBody = document.getElementById('previewBody');
    
    if (!previewContainer || !previewHeader || !previewBody) return;
    
    // Afficher l'aperçu
    previewContainer.classList.add('visible');
    
    // Générer l'en-tête du tableau
    let headerHtml = '<tr>';
    headers.forEach(header => {
        headerHtml += `<th>${escapeHtml(header)}</th>`;
    });
    headerHtml += '</tr>';
    previewHeader.innerHTML = headerHtml;
    
    // Générer le corps du tableau (max 5 lignes)
    const previewRows = rows.slice(0, 5);
    let bodyHtml = '';
    previewRows.forEach(row => {
        bodyHtml += '<tr>';
        headers.forEach(header => {
            const value = row[header] || '';
            bodyHtml += `<td>${escapeHtml(value)}</td>`;
        });
        bodyHtml += '</tr>';
    });
    previewBody.innerHTML = bodyHtml;
    
    // Mettre à jour le compteur de lignes
    const fileRows = document.getElementById('fileRows');
    if (fileRows) {
        fileRows.textContent = rows.length;
    }
}

// ==============================================================
// 9. METTRE À JOUR LA BARRE DE PROGRESSION
// ==============================================================
function updateProgress(percent, message = '') {
    const progressContainer = document.getElementById('progressContainer');
    const progressBar = document.getElementById('progressBar');
    const progressText = document.getElementById('progressText');
    
    if (!progressContainer || !progressBar) return;
    
    // Afficher la barre de progression
    progressContainer.classList.add('visible');
    
    // Mettre à jour la largeur de la barre
    progressBar.style.width = `${percent}%`;
    
    // Mettre à jour le texte (si fourni)
    if (progressText && message) {
        progressText.textContent = message;
    }
}

// ==============================================================
// 10. MASQUER LA BARRE DE PROGRESSION
// ==============================================================
function hideProgress() {
    const progressContainer = document.getElementById('progressContainer');
    if (progressContainer) {
        progressContainer.classList.remove('visible');
    }
}

// ==============================================================
// 11. AFFICHER LE RAPPORT D'IMPORT
// ==============================================================
function renderReport(result) {
    const reportContainer = document.getElementById('reportContainer');
    const reportSummary = document.getElementById('reportSummary');
    const reportErrors = document.getElementById('reportErrors');
    
    if (!reportContainer || !reportSummary || !reportErrors) return;
    
    // Afficher le rapport
    reportContainer.classList.add('visible');
    
    // Afficher le résumé (succès, erreurs, total)
    const total = result.processed || 0;
    const success = result.success || 0;
    const errors = result.errors || 0;
    
    reportSummary.innerHTML = `
        <div class="report-stat success">
            <div class="stat-value">${success}</div>
            <div class="stat-label">${t('Importés avec succès', 'import.success_count')}</div>
        </div>
        <div class="report-stat error">
            <div class="stat-value">${errors}</div>
            <div class="stat-label">${t('Erreurs', 'import.error_count')}</div>
        </div>
        <div class="report-stat total">
            <div class="stat-value">${total}</div>
            <div class="stat-label">${t('Total traité', 'import.total_processed')}</div>
        </div>
    `;
    
    // Afficher les détails des erreurs (si présentes)
    if (result.details && result.details.length > 0) {
        let errorsHtml = `
            <div class="report-errors-title">
                <i class="fas fa-exclamation-triangle"></i>
                ${t('Détails des erreurs', 'import.errors_details')}
            </div>
            <div class="error-list">
        `;
        
        result.details.forEach(detail => {
            errorsHtml += `
                <div class="error-item">
                    <strong>${t('Ligne', 'import.line')} ${detail.line}:</strong> ${escapeHtml(detail.error)}
                </div>
            `;
        });
        
        errorsHtml += `</div>`;
        reportErrors.innerHTML = errorsHtml;
    } else {
        reportErrors.innerHTML = '';
    }
}

// ==============================================================
// 12. MASQUER LE RAPPORT
// ==============================================================
function hideReport() {
    const reportContainer = document.getElementById('reportContainer');
    if (reportContainer) {
        reportContainer.classList.remove('visible');
    }
}

// ==============================================================
// 13. RÉINITIALISER L'ÉTAT DU FORMULAIRE
// ==============================================================
function resetForm() {
    // Vider les champs
    const fileInput = document.getElementById('fileInput');
    if (fileInput) fileInput.value = '';
    
    // Masquer les éléments
    const fileInfo = document.getElementById('fileInfo');
    if (fileInfo) fileInfo.style.display = 'none';
    
    const previewContainer = document.getElementById('previewContainer');
    if (previewContainer) previewContainer.classList.remove('visible');
    
    // Cacher la barre de progression
    hideProgress();
    
    // Cacher le rapport
    hideReport();
    
    // Réinitialiser le bouton d'import
    const importBtn = document.getElementById('importBtn');
    if (importBtn) {
        importBtn.disabled = true;
        importBtn.innerHTML = `<i class="fas fa-upload"></i> ${t('Importer', 'import.import_button')}`;
    }
    
    // Cacher les boutons d'annulation et reset
    const cancelBtn = document.getElementById('cancelBtn');
    const resetBtn = document.getElementById('resetBtn');
    if (cancelBtn) cancelBtn.style.display = 'none';
    if (resetBtn) resetBtn.style.display = 'none';
    
    // Réinitialiser les variables stockées
    currentFile = null;
    currentParsedData = null;
}

// ==============================================================
// 14. ENVOYER LE FICHIER VERS LE BACKEND
// ==============================================================
async function uploadFile(file) {
    const importBtn = document.getElementById('importBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    const resetBtn = document.getElementById('resetBtn');
    
    if (!importBtn) return;
    
    // Désactiver le bouton pendant l'import
    importBtn.disabled = true;
    importBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${t('Import en cours...', 'import.importing')}`;
    
    // Afficher le bouton Annuler
    if (cancelBtn) cancelBtn.style.display = 'inline-flex';
    
    // Afficher la barre de progression
    updateProgress(0, t('Préparation de l\'import...', 'import.preparing'));
    
    try {
        // Construire le FormData (pour l'upload de fichier)
        const formData = new FormData();
        formData.append('file', file);
        
        updateProgress(25, t('Envoi du fichier...', 'import.uploading'));
        
        // Appel API pour importer le CSV
        // Note : pour l'import, on utilise fetch directement car client.js
        // n'a pas de méthode spécifique pour FormData
        const token = getToken();
        const response = await fetch('http://127.0.0.1:5000/api/imports/csv', {
            method: 'POST',
            headers: {
                'Authorization': token ? `Bearer ${token}` : ''
            },
            body: formData
        });
        
        updateProgress(75, t('Traitement des données...', 'import.processing'));
        
        // Lire la réponse
        let result;
        const rawText = await response.text();
        
        try {
            result = JSON.parse(rawText);
        } catch (e) {
            result = { raw: rawText };
        }
        
        if (!response.ok) {
            const errorMsg = result.message || result.error || `Erreur ${response.status}`;
            throw new Error(errorMsg);
        }
        
        updateProgress(100, t('Import terminé !', 'import.completed'));
        
        // Afficher le rapport
        renderReport(result);
        
        // Afficher la notification de succès
        showNotification(
            `${t('Import terminé', 'import.import_complete')} : ${result.success} ${t('lignes importées', 'import.rows_imported')}`,
            'success'
        );
        
        // Afficher le bouton "Nouvel import"
        if (resetBtn) resetBtn.style.display = 'inline-flex';
        
        // Cacher le bouton Annuler
        if (cancelBtn) cancelBtn.style.display = 'none';
        
        // Désactiver le bouton import (déjà désactivé)
        
    } catch (error) {
        console.error('Erreur lors de l\'import:', error);
        showNotification(error.message || t('Erreur lors de l\'import', 'import.import_error'), 'error');
        
        // Réactiver le bouton import en cas d'erreur
        importBtn.disabled = false;
        importBtn.innerHTML = `<i class="fas fa-upload"></i> ${t('Réessayer', 'import.retry')}`;
        
        // Cacher la barre de progression
        hideProgress();
        
        // Cacher le bouton Annuler
        if (cancelBtn) cancelBtn.style.display = 'none';
        
    } finally {
        // Masquer la barre de progression après un délai
        setTimeout(() => {
            hideProgress();
        }, 1500);
    }
}

// ==============================================================
// 15. GÉRER LA SÉLECTION D'UN FICHIER
// ==============================================================
let currentFile = null;
let currentParsedData = null;

async function handleFileSelected(file) {
    // Étape 1 : Valider le fichier
    const validation = validateFile(file);
    if (!validation.valid) {
        showNotification(validation.error, 'error');
        return;
    }
    
    currentFile = file;
    
    // Étape 2 : Afficher les informations du fichier
    const fileInfo = document.getElementById('fileInfo');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    
    if (fileInfo) fileInfo.style.display = 'flex';
    if (fileName) fileName.textContent = file.name;
    if (fileSize) fileSize.textContent = formatFileSize(file.size);
    
    // Étape 3 : Parser le CSV
    try {
        const parsed = await parseCSVFile(file);
        currentParsedData = parsed;
        
        // Étape 4 : Afficher l'aperçu
        renderPreview(parsed.rows, parsed.headers);
        
        // Étape 5 : Activer le bouton d'import
        const importBtn = document.getElementById('importBtn');
        if (importBtn) {
            importBtn.disabled = false;
        }
        
        // Afficher le bouton "Annuler"
        const cancelBtn = document.getElementById('cancelBtn');
        if (cancelBtn) cancelBtn.style.display = 'inline-flex';
        
        // Cacher le rapport précédent
        hideReport();
        
    } catch (error) {
        console.error('Erreur de parsing:', error);
        showNotification(error.message, 'error');
        
        // Désactiver le bouton d'import
        const importBtn = document.getElementById('importBtn');
        if (importBtn) {
            importBtn.disabled = true;
        }
    }
}

// ==============================================================
// 16. GÉRER LE DRAG & DROP
// ==============================================================
function setupDragAndDrop() {
    const dropzone = document.getElementById('dropzone');
    if (!dropzone) return;
    
    // Empêcher le comportement par défaut du navigateur
    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('drag-over');
    });
    
    dropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('drag-over');
    });
    
    dropzone.addEventListener('drop', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('drag-over');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            await handleFileSelected(files[0]);
        }
    });
    
    // Clic sur la dropzone pour ouvrir le sélecteur de fichier
    dropzone.addEventListener('click', () => {
        const fileInput = document.getElementById('fileInput');
        if (fileInput) fileInput.click();
    });
}

// ==============================================================
// 17. INITIALISATION DU MODULE
// ==============================================================
function initImportModule() {
    console.log('🚀 Initialisation du module Import...');
    
    // Configurer le Drag & Drop
    setupDragAndDrop();
    
    // Sélection manuelle du fichier
    const fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.addEventListener('change', async (e) => {
            if (e.target.files.length > 0) {
                await handleFileSelected(e.target.files[0]);
            }
        });
    }
    
    // Bouton d'import
    const importBtn = document.getElementById('importBtn');
    if (importBtn) {
        importBtn.addEventListener('click', async () => {
            if (currentFile) {
                await uploadFile(currentFile);
            } else {
                showNotification(t('Aucun fichier sélectionné', 'import.no_file'), 'error');
            }
        });
    }
    
    // Bouton Annuler
    const cancelBtn = document.getElementById('cancelBtn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            resetForm();
        });
    }
    
    // Bouton Nouvel import (reset)
    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            resetForm();
        });
    }
    
    console.log('✅ Module Import initialisé avec succès');
}

// ==============================================================
// 18. EXPOSER LES FONCTIONS NÉCESSAIRES À L'EXTÉRIEUR
// ==============================================================
window.initImportModule = initImportModule;

// ==============================================================
// 19. DÉMARRAGE AUTOMATIQUE
// ==============================================================
document.addEventListener('DOMContentLoaded', () => {
    // Vérifier qu'on est sur la page d'import (présence de la dropzone)
    if (document.getElementById('dropzone')) {
        initImportModule();
    }
});

// ===================================================================
// FIN DE import.js
// ===================================================================