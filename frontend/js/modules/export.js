// ===================================================================
// export.js - Gestion de l'export CSV/PDF (dépenses, revenus, épargne)
// AUTEUR : Quick Agur
// DATE : 2026-06-05
// VERSION : 2.2 (Commentaires ultra-détaillés + export fonctionnel)
// ===================================================================
// BUT : Permettre à l'utilisateur de télécharger ses données financières
//       au format CSV (lisible par Excel) ou PDF (pour archivage).
// ===================================================================
// POUR UN DÉBUTANT QUI LIT CE CODE DANS 2 ANS :
//
//   QU'EST-CE QUE CE FICHIER FAIT ?
//     Il permet de télécharger un fichier CSV contenant :
//       - Les dépenses (avec filtres par date et catégorie)
//       - Les revenus (avec filtres par date et catégorie)
//       - Les objectifs d'épargne (tous, sans filtre)
//
//   COMMENT ÇA MARCHE ÉTAPE PAR ÉTAPE ?
//     1. L'utilisateur ouvre la page export.html
//     2. Il choisit des dates (début et fin) et une catégorie (optionnel)
//     3. Il clique sur le bouton "CSV" à côté de "Dépenses"
//     4. Cette fonction exportExpensesCSV() s'exécute
//     5. Elle envoie une requête au backend Flask
//     6. Le backend génère le fichier CSV et le renvoie
//     7. Le navigateur télécharge automatiquement le fichier
//
//   POURQUOI ON UTILISE fetch() DIRECTEMENT ET PAS apiGet() ?
//     Parce que le backend renvoie un FICHIER (blob), pas du JSON.
//     apiGet() est conçu pour lire du JSON uniquement.
//     fetch() nous permet de récupérer le fichier brut.
//
//   COMMENT ON AJOUTE LE TOKEN JWT ?
//     On récupère le token depuis localStorage avec getToken()
//     On l'ajoute dans l'en-tête 'Authorization: Bearer <token>'
//     Cela permet au backend de savoir quel utilisateur exporte.
//
//   COMMENT ON GÈRE L'URL EN PRODUCTION ?
//     La fonction getApiBaseUrl() détecte si on est en local
//     (http://127.0.0.1:5000) ou en production (PythonAnywhere)
//     et construit la bonne URL automatiquement.
//
// ===================================================================
// SÉCURITÉ DANS CE FICHIER :
//   1. Validation des dates (la date de début ne peut pas être après la fin)
//   2. encodeURIComponent() protège les caractères spéciaux dans l'URL
//   3. Désactivation du bouton pendant l'export (empêche les doubles clics)
//   4. Token JWT obligatoire (sinon le backend refuse la requête)
//   5. escapeHtml() protège contre les injections XSS
// ===================================================================

// ==============================================================
// 0. FONCTION POUR DÉTECTER L'ENVIRONNEMENT (local ou production)
// ==============================================================
// Pourquoi cette fonction ?
//   - En développement, le backend tourne sur http://127.0.0.1:5000
//   - En production (PythonAnywhere), le backend est sur le même domaine
//     que la page HTML (ex: https://ton_nom.pythonanywhere.com)
//   - Cette fonction détecte automatiquement où on est et retourne
//     la bonne URL de base pour l'API.
//
// Comment ça marche ?
//   - window.location.hostname contient le nom du serveur actuel
//   - Si c'est 'localhost' ou '127.0.0.1' → on est en développement
//   - Sinon → on est en production, on utilise la même origine
//
// Exemple en développement : retourne "http://127.0.0.1:5000/api"
// Exemple en production : retourne "https://jean.pythonanywhere.com/api"
// ==============================================================
function getApiBaseUrl() {
    // window.location.hostname : le nom du serveur qui sert la page HTML
    // Exemples : 'localhost', '127.0.0.1', 'jean.pythonanywhere.com'
    const hostname = window.location.hostname;
    
    // Si on est sur le PC de développement (localhost ou 127.0.0.1)
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        // Retourner l'URL du backend Flask local
        return 'http://127.0.0.1:5000/api';
    }
    
    // Sinon, on est en production (ex: PythonAnywhere)
    // window.location.origin retourne le protocole + domaine + port
    // Exemple : 'https://jean.pythonanywhere.com'
    // On ajoute '/api' pour atteindre le backend
    return window.location.origin + '/api';
}

// ==============================================================
// 1. FONCTION DE TRADUCTION (i18n)
// ==============================================================
// Pourquoi cette fonction ?
//   - L'application supporte 6 langues (français, anglais, espagnol,
//     arabe, chinois, russe)
//   - Les textes statiques (dans le HTML) sont traduits par data-i18n
//   - Les textes dynamiques (écrits en JavaScript) doivent être traduits
//     manuellement avec cette fonction.
//
// Paramètres :
//   - text : le texte original (en français, utilisé comme fallback)
//   - i18nKey : la clé de traduction (ex: 'common.loading')
//
// Retourne : le texte traduit dans la langue de l'utilisateur,
//            ou le texte original si la traduction n'existe pas.
// ==============================================================
function t(text, i18nKey) {
    // Vérifier que la fonction getTranslation existe (définie dans i18n.js)
    if (typeof getTranslation === 'function') {
        // Demander la traduction de la clé
        const translated = getTranslation(i18nKey);
        // Si la traduction existe et n'est pas vide, on la retourne
        if (translated && translated !== i18nKey) {
            return translated;
        }
    }
    // Fallback : retourner le texte original
    return text;
}

// ==============================================================
// 2. AFFICHER UNE NOTIFICATION (TOAST)
// ==============================================================
// Une notification "toast" est une petite bulle qui apparaît
// en bas à droite de l'écran et disparaît après 3 secondes.
//
// Paramètres :
//   - message : le texte à afficher
//   - type : 'success' (vert), 'error' (rouge), ou 'info' (bleu)
//
// Exemple : showNotification('Export réussi !', 'success')
// ==============================================================
function showNotification(message, type = 'info') {
    // Créer un nouvel élément <div> pour la notification
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Choisir l'icône FontAwesome en fonction du type
    let icon = 'fa-info-circle';      // Type 'info' (par défaut)
    if (type === 'success') icon = 'fa-check-circle';  // Succès
    if (type === 'error') icon = 'fa-exclamation-circle'; // Erreur
    
    // Remplir le contenu du toast (l'icône + le message)
    // escapeHtml() protège contre les injections XSS
    toast.innerHTML = `<i class="fas ${icon}"></i> ${escapeHtml(message)}`;
    
    // Ajouter le toast au bas de la page (dans le <body>)
    document.body.appendChild(toast);
    
    // Programmer la disparition automatique après 3 secondes
    setTimeout(() => {
        toast.remove();  // Supprimer l'élément du DOM
    }, 3000);
}

// ==============================================================
// 3. PROTECTION XSS (contre les injections de code malveillant)
// ==============================================================
// Qu'est-ce que le XSS (Cross-Site Scripting) ?
//   C'est une attaque où un hacker injecte du code JavaScript
//   malveillant dans une page web.
//
// Exemple : si un utilisateur écrit "<script>alert('hacké')</script>"
//   dans un champ, sans protection, ce code s'exécuterait.
//
// Comment cette fonction protège-t-elle ?
//   Elle remplace les caractères dangereux par leurs équivalents HTML :
//     - < devient &lt;
//     - > devient &gt;
//     - & devient &amp;
//     - " devient &quot;
//     - ' devient &#39;
//
// Exemple : "<script>" devient "&lt;script&gt;"
//   Le navigateur affiche "<script>" comme texte, mais ne l'exécute PAS.
//
// Paramètre : text - le texte à nettoyer
// Retourne : le texte nettoyé, sûr à insérer dans le HTML
// ==============================================================
function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')   // & → &amp; (doit être le premier)
        .replace(/</g, '&lt;')    // < → &lt;
        .replace(/>/g, '&gt;')    // > → &gt;
        .replace(/"/g, '&quot;')  // " → &quot;
        .replace(/'/g, '&#39;');  // ' → &#39;
}

// ==============================================================
// 4. VALIDER LES DATES (début <= fin)
// ==============================================================
// Vérifie que la date de début n'est pas après la date de fin.
//
// Paramètres :
//   - startDate : date de début (format YYYY-MM-DD)
//   - endDate : date de fin (format YYYY-MM-DD)
//
// Retourne : { valid: true/false, message: "texte d'erreur" }
//
// Exemples :
//   validateDates('2026-05-01', '2026-05-31') → { valid: true, message: '' }
//   validateDates('2026-05-31', '2026-05-01') → { valid: false, message: '...' }
// ==============================================================
function validateDates(startDate, endDate) {
    // Cas 1 : les deux dates sont vides → pas de filtre, donc valide
    if (!startDate && !endDate) {
        return { valid: true, message: '' };
    }
    
    // Cas 2 : une seule date est fournie → filtre partiel, valide
    if (!startDate || !endDate) {
        return { valid: true, message: '' };
    }
    
    // Cas 3 : les deux dates sont fournies → comparer
    // new Date() convertit la chaîne "2026-05-01" en objet Date
    // On peut alors comparer avec > (plus grand que)
    if (new Date(startDate) > new Date(endDate)) {
        return { 
            valid: false, 
            message: t('La date de début doit être antérieure à la date de fin', 'export.invalid_dates') 
        };
    }
    
    return { valid: true, message: '' };
}

// ==============================================================
// 5. TÉLÉCHARGER UN FICHIER (CSV ou autre)
// ==============================================================
// Cette fonction force le navigateur à télécharger un fichier.
//
// Paramètres :
//   - blob : le contenu du fichier (objet Blob, en mémoire)
//   - filename : le nom du fichier (ex: "expenses_export_2026-06-05.csv")
//
// Comment ça marche ?
//   1. URL.createObjectURL(blob) crée une URL temporaire du type
//      "blob:http://localhost:5500/abc-123..."
//   2. On crée un élément <a> (lien) invisible
//   3. On lui donne cette URL et l'attribut 'download'
//   4. On simule un clic avec .click()
//   5. Le navigateur télécharge le fichier
//   6. On nettoie (supprime le lien et libère l'URL temporaire)
// ==============================================================
function downloadFile(blob, filename) {
    // Créer une URL temporaire qui pointe vers le blob
    const url = URL.createObjectURL(blob);
    
    // Créer un élément <a> (lien) invisible
    const link = document.createElement('a');
    link.href = url;            // L'URL pointe vers le blob
    link.download = filename;   // Force le téléchargement avec ce nom
    
    // Ajouter le lien au DOM (invisible)
    document.body.appendChild(link);
    
    // Simuler un clic sur le lien (déclenche le téléchargement)
    link.click();
    
    // Nettoyer : supprimer le lien et libérer l'URL temporaire
    document.body.removeChild(link);
    URL.revokeObjectURL(url);   // Libère la mémoire
}

// ==============================================================
// 6. EXPORT DES DÉPENSES EN CSV
// ==============================================================
// Cette fonction est appelée quand l'utilisateur clique sur
// le bouton "CSV" dans la section "Export des dépenses".
//
// Étapes :
//   1. Récupérer les valeurs des filtres (dates, catégorie)
//   2. Valider les dates
//   3. Désactiver le bouton (anti-double clic)
//   4. Construire l'URL avec les paramètres
//   5. Envoyer la requête au backend avec fetch()
//   6. Récupérer le fichier CSV
//   7. Télécharger le fichier
//   8. Réactiver le bouton
// ==============================================================
async function exportExpensesCSV() {
    // ----------------------------------------------------------
    // ÉTAPE 1 : Récupérer les valeurs des filtres
    // ----------------------------------------------------------
    // document.getElementById('expenses_start_date')?.value
    //   Le ?. (optional chaining) évite une erreur si l'élément n'existe pas
    //   || '' : si la valeur est null/undefined, on met une chaîne vide
    // ----------------------------------------------------------
    const startDate = document.getElementById('expenses_start_date')?.value || '';
    const endDate = document.getElementById('expenses_end_date')?.value || '';
    const category = document.getElementById('expenses_category')?.value || '';
    
    // ----------------------------------------------------------
    // ÉTAPE 2 : Valider les dates
    // ----------------------------------------------------------
    const dateValidation = validateDates(startDate, endDate);
    if (!dateValidation.valid) {
        showNotification(dateValidation.message, 'error');
        return;  // Arrêter l'exécution ici
    }
    
    // ----------------------------------------------------------
    // ÉTAPE 3 : Désactiver le bouton (anti-double clic)
    // ----------------------------------------------------------
    // On change le texte du bouton pour montrer un spinner de chargement
    // Pendant l'export, l'utilisateur ne peut pas recliquer
    // ----------------------------------------------------------
    const btn = document.getElementById('exportExpensesCsvBtn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${t('Export en cours...', 'export.exporting')}`;
    }
    
    try {
        // ----------------------------------------------------------
        // ÉTAPE 4 : Construire l'URL avec les paramètres de filtre
        // ----------------------------------------------------------
        // L'URL de base de l'API : /exports/expenses/csv
        // On y ajoute les paramètres sous forme de query string
        // Exemple : /exports/expenses/csv?start_date=2026-05-01&end_date=2026-05-31
        // ----------------------------------------------------------
        let url = '/exports/expenses/csv';
        const params = [];
        
        // encodeURIComponent() : protège les caractères spéciaux (espaces, accents, etc.)
        if (startDate) params.push(`start_date=${encodeURIComponent(startDate)}`);
        if (endDate) params.push(`end_date=${encodeURIComponent(endDate)}`);
        if (category) params.push(`category_id=${encodeURIComponent(category)}`);
        
        if (params.length > 0) {
            url += '?' + params.join('&');
        }
        
        // ----------------------------------------------------------
        // ÉTAPE 5 : Construire l'URL COMPLÈTE (base + chemin)
        // ----------------------------------------------------------
        // getApiBaseUrl() retourne l'URL de base de l'API
        // Exemple en local : 'http://127.0.0.1:5000/api'
        // Exemple en production : 'https://jean.pythonanywhere.com/api'
        // ----------------------------------------------------------
        const baseUrl = getApiBaseUrl();
        const fullUrl = `${baseUrl}${url}`;
        
        // ----------------------------------------------------------
        // ÉTAPE 6 : Récupérer le token JWT (authentification)
        // ----------------------------------------------------------
        // getToken() est définie dans storage.js
        // Elle retourne le token stocké dans localStorage
        // Si l'utilisateur n'est pas connecté, token = null
        // ----------------------------------------------------------
        const token = getToken();
        
        // ----------------------------------------------------------
        // ÉTAPE 7 : Envoyer la requête au backend
        // ----------------------------------------------------------
        // fetch() est une fonction JavaScript native pour faire des requêtes HTTP
        // Elle retourne une Promesse (une opération asynchrone)
        // On utilise await pour attendre la réponse
        // ----------------------------------------------------------
        const response = await fetch(fullUrl, {
            method: 'GET',  // On veut lire des données
            headers: {
                // Ajouter le token JWT dans l'en-tête Authorization
                // Format attendu par le backend : "Bearer <token>"
                'Authorization': token ? `Bearer ${token}` : ''
            }
        });
        
        // ----------------------------------------------------------
        // ÉTAPE 8 : Vérifier que la réponse est OK (pas d'erreur)
        // ----------------------------------------------------------
        // response.ok est true si le code HTTP est 200-299
        // Si false, c'est une erreur (401, 404, 500, etc.)
        // ----------------------------------------------------------
        if (!response.ok) {
            let errorMsg = `Erreur ${response.status}`;
            try {
                // Essayer de lire le message d'erreur depuis le JSON
                const errorData = await response.json();
                errorMsg = errorData.message || errorData.error || errorMsg;
            } catch (e) {
                // Si la réponse n'est pas du JSON, on garde le message par défaut
            }
            throw new Error(errorMsg);
        }
        
        // ----------------------------------------------------------
        // ÉTAPE 9 : Récupérer le fichier (blob)
        // ----------------------------------------------------------
        // response.blob() : convertit la réponse en Blob (binary large object)
        // Un blob est une représentation du fichier en mémoire
        // ----------------------------------------------------------
        const blob = await response.blob();
        
        // ----------------------------------------------------------
        // ÉTAPE 10 : Générer un nom de fichier unique
        // ----------------------------------------------------------
        // Exemple : "expenses_export_2026-06-05.csv"
        // ----------------------------------------------------------
        const now = new Date();
        const year = now.getFullYear();
        const month = (now.getMonth() + 1).toString().padStart(2, '0');  // 01-12
        const day = now.getDate().toString().padStart(2, '0');           // 01-31
        const timestamp = `${year}-${month}-${day}`;
        const filename = `expenses_export_${timestamp}.csv`;
        
        // ----------------------------------------------------------
        // ÉTAPE 11 : Télécharger le fichier
        // ----------------------------------------------------------
        downloadFile(blob, filename);
        
        // ----------------------------------------------------------
        // ÉTAPE 12 : Afficher une notification de succès
        // ----------------------------------------------------------
        showNotification(t('Export CSV des dépenses réussi', 'export.expenses_export_success'), 'success');
        
    } catch (error) {
        // ----------------------------------------------------------
        // GESTION DES ERREURS
        // ----------------------------------------------------------
        console.error('Erreur lors de l\'export des dépenses:', error);
        showNotification(error.message || t('Erreur lors de l\'export', 'export.export_error'), 'error');
        
    } finally {
        // ----------------------------------------------------------
        // ÉTAPE 13 : Réactiver le bouton (quoi qu'il arrive)
        // ----------------------------------------------------------
        // Le bloc 'finally' s'exécute toujours, même en cas d'erreur
        // Cela garantit que le bouton n'est pas bloqué définitivement
        // ----------------------------------------------------------
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<i class="fas fa-file-csv"></i> ${t('CSV', 'export.csv')}`;
        }
    }
}

// ==============================================================
// 7. EXPORT DES REVENUS EN CSV
// ==============================================================
// Identique à exportExpensesCSV, mais :
//   - Les IDs des champs sont différents (income_start_date, etc.)
//   - L'URL de l'API est '/exports/income/csv'
//   - Le nom du fichier est 'income_export_...csv'
//
// Pour tout le reste, la logique est strictement identique.
// ==============================================================
async function exportIncomeCSV() {
    // Récupérer les valeurs des filtres
    const startDate = document.getElementById('income_start_date')?.value || '';
    const endDate = document.getElementById('income_end_date')?.value || '';
    const category = document.getElementById('income_category')?.value || '';
    
    // Valider les dates
    const dateValidation = validateDates(startDate, endDate);
    if (!dateValidation.valid) {
        showNotification(dateValidation.message, 'error');
        return;
    }
    
    // Désactiver le bouton
    const btn = document.getElementById('exportIncomeCsvBtn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${t('Export en cours...', 'export.exporting')}`;
    }
    
    try {
        // Construire l'URL
        let url = '/exports/income/csv';
        const params = [];
        if (startDate) params.push(`start_date=${encodeURIComponent(startDate)}`);
        if (endDate) params.push(`end_date=${encodeURIComponent(endDate)}`);
        if (category) params.push(`category_id=${encodeURIComponent(category)}`);
        if (params.length > 0) url += '?' + params.join('&');
        
        // URL complète
        const baseUrl = getApiBaseUrl();
        const fullUrl = `${baseUrl}${url}`;
        
        // Token JWT
        const token = getToken();
        
        // Requête fetch
        const response = await fetch(fullUrl, {
            method: 'GET',
            headers: {
                'Authorization': token ? `Bearer ${token}` : ''
            }
        });
        
        if (!response.ok) {
            let errorMsg = `Erreur ${response.status}`;
            try {
                const errorData = await response.json();
                errorMsg = errorData.message || errorData.error || errorMsg;
            } catch (e) {}
            throw new Error(errorMsg);
        }
        
        // Récupérer le blob
        const blob = await response.blob();
        
        // Nom du fichier
        const now = new Date();
        const timestamp = `${now.getFullYear()}-${(now.getMonth()+1).toString().padStart(2,'0')}-${now.getDate().toString().padStart(2,'0')}`;
        const filename = `income_export_${timestamp}.csv`;
        
        // Télécharger
        downloadFile(blob, filename);
        
        showNotification(t('Export CSV des revenus réussi', 'export.income_export_success'), 'success');
        
    } catch (error) {
        console.error('Erreur lors de l\'export des revenus:', error);
        showNotification(error.message || t('Erreur lors de l\'export', 'export.export_error'), 'error');
        
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<i class="fas fa-file-csv"></i> ${t('CSV', 'export.csv')}`;
        }
    }
}

// ==============================================================
// 8. EXPORT DES OBJECTIFS D'ÉPARGNE EN CSV
// ==============================================================
// Pour l'épargne, il n'y a pas de filtres (dates, catégorie)
// On exporte TOUS les objectifs d'épargne de l'utilisateur.
//
// L'URL de l'API est '/exports/savings/csv'
// ==============================================================
async function exportSavingsCSV() {
    // Désactiver le bouton
    const btn = document.getElementById('exportSavingsCsvBtn');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${t('Export en cours...', 'export.exporting')}`;
    }
    
    try {
        // URL complète (pas de paramètres car pas de filtres)
        const baseUrl = getApiBaseUrl();
        const fullUrl = `${baseUrl}/exports/savings/csv`;
        
        // Token JWT
        const token = getToken();
        
        // Requête fetch
        const response = await fetch(fullUrl, {
            method: 'GET',
            headers: {
                'Authorization': token ? `Bearer ${token}` : ''
            }
        });
        
        if (!response.ok) {
            let errorMsg = `Erreur ${response.status}`;
            try {
                const errorData = await response.json();
                errorMsg = errorData.message || errorData.error || errorMsg;
            } catch (e) {}
            throw new Error(errorMsg);
        }
        
        // Récupérer le blob
        const blob = await response.blob();
        
        // Nom du fichier
        const now = new Date();
        const timestamp = `${now.getFullYear()}-${(now.getMonth()+1).toString().padStart(2,'0')}-${now.getDate().toString().padStart(2,'0')}`;
        const filename = `savings_export_${timestamp}.csv`;
        
        // Télécharger
        downloadFile(blob, filename);
        
        showNotification(t('Export CSV des objectifs d\'épargne réussi', 'export.savings_export_success'), 'success');
        
    } catch (error) {
        console.error('Erreur lors de l\'export de l\'épargne:', error);
        showNotification(error.message || t('Erreur lors de l\'export', 'export.export_error'), 'error');
        
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<i class="fas fa-file-csv"></i> ${t('CSV', 'export.csv')}`;
        }
    }
}

// ==============================================================
// 9. EXPORT PDF (VERSION SIMPLIFIÉE)
// ==============================================================
// Pour l'instant, le backend ne supporte pas encore le PDF.
// Il retourne une erreur 501 (Not Implemented).
// Cette fonction affiche juste un message informatif.
//
// La version complète du PDF sera disponible dans la V3.
// ==============================================================
function handlePdfExport(type) {
    showNotification(
        t('Le format PDF sera disponible dans la version 3 de l\'application. Utilisez le format CSV pour l\'instant.', 'export.pdf_not_available'),
        'info'
    );
}

// ==============================================================
// 10. INITIALISATION DU MODULE
// ==============================================================
// Cette fonction est appelée par app.js quand la page export.html est chargée.
// Elle attache les écouteurs d'événements aux boutons.
//
// Pourquoi on clone les boutons avant d'attacher les écouteurs ?
//   - Évite les doublons d'écouteurs si la fonction est appelée plusieurs fois
//   - cloneNode(true) crée une copie identique de l'élément
//   - parentNode.replaceChild(newBtn, oldBtn) remplace l'ancien par le nouveau
//   - On attache ensuite l'écouteur sur le nouveau bouton
// ==============================================================
function initExportModule() {
    console.log('🚀 Initialisation du module Export...');
    
    // Attendre que les traductions soient chargées
    // currentTranslations est défini dans i18n.js
    if (typeof currentTranslations === 'undefined' || !currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.log('⏳ Traductions non encore chargées, attente de 200ms...');
        setTimeout(() => {
            initExportModule();
        }, 200);
        return;
    }
    
    // Bouton : Exporter les dépenses en CSV
    const exportExpensesCsvBtn = document.getElementById('exportExpensesCsvBtn');
    if (exportExpensesCsvBtn) {
        // Cloner pour éviter les doublons
        const newBtn = exportExpensesCsvBtn.cloneNode(true);
        exportExpensesCsvBtn.parentNode.replaceChild(newBtn, exportExpensesCsvBtn);
        newBtn.addEventListener('click', exportExpensesCSV);
    }
    
    // Bouton : Exporter les dépenses en PDF (non implémenté)
    const exportExpensesPdfBtn = document.getElementById('exportExpensesPdfBtn');
    if (exportExpensesPdfBtn) {
        const newBtn = exportExpensesPdfBtn.cloneNode(true);
        exportExpensesPdfBtn.parentNode.replaceChild(newBtn, exportExpensesPdfBtn);
        newBtn.addEventListener('click', () => handlePdfExport('expenses'));
    }
    
    // Bouton : Exporter les revenus en CSV
    const exportIncomeCsvBtn = document.getElementById('exportIncomeCsvBtn');
    if (exportIncomeCsvBtn) {
        const newBtn = exportIncomeCsvBtn.cloneNode(true);
        exportIncomeCsvBtn.parentNode.replaceChild(newBtn, exportIncomeCsvBtn);
        newBtn.addEventListener('click', exportIncomeCSV);
    }
    
    // Bouton : Exporter les revenus en PDF (non implémenté)
    const exportIncomePdfBtn = document.getElementById('exportIncomePdfBtn');
    if (exportIncomePdfBtn) {
        const newBtn = exportIncomePdfBtn.cloneNode(true);
        exportIncomePdfBtn.parentNode.replaceChild(newBtn, exportIncomePdfBtn);
        newBtn.addEventListener('click', () => handlePdfExport('income'));
    }
    
    // Bouton : Exporter l'épargne en CSV
    const exportSavingsCsvBtn = document.getElementById('exportSavingsCsvBtn');
    if (exportSavingsCsvBtn) {
        const newBtn = exportSavingsCsvBtn.cloneNode(true);
        exportSavingsCsvBtn.parentNode.replaceChild(newBtn, exportSavingsCsvBtn);
        newBtn.addEventListener('click', exportSavingsCSV);
    }
    
    // Bouton : Exporter l'épargne en PDF (non implémenté)
    const exportSavingsPdfBtn = document.getElementById('exportSavingsPdfBtn');
    if (exportSavingsPdfBtn) {
        const newBtn = exportSavingsPdfBtn.cloneNode(true);
        exportSavingsPdfBtn.parentNode.replaceChild(newBtn, exportSavingsPdfBtn);
        newBtn.addEventListener('click', () => handlePdfExport('savings'));
    }
    
    console.log('✅ Module Export initialisé avec succès');
}

// ==============================================================
// 11. EXPOSER LA FONCTION D'INITIALISATION (pour app.js)
// ==============================================================
// window.nomFonction = nomFonction : rend la fonction accessible
// globalement pour que app.js puisse l'appeler.
// ==============================================================
window.initExportModule = initExportModule;

// ==============================================================
// 12. DÉMARRAGE AUTOMATIQUE
// ==============================================================
// Ce code s'exécute automatiquement quand le DOM est chargé.
// Il vérifie si la page contient un bouton d'export CSV.
// Si oui, il lance l'initialisation.
//
// Pourquoi un délai de 100ms ?
//   - Permet à i18n.js de finir de charger les traductions
//   - Évite les erreurs "currentTranslations is undefined"
// ==============================================================
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('exportExpensesCsvBtn')) {
        setTimeout(() => {
            initExportModule();
        }, 100);
    }
});

// ===================================================================
// FIN DE export.js
// ===================================================================