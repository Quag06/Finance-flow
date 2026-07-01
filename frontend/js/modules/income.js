// ===================================================================
// income.js - Gestion des revenus (CRUD complet)
// AUTEUR :  Quick Agur
// DATE : 2026-05-26
// VERSION : 13.0 (CORRIGÉ - Attente i18n + category_id pour PUT)
// ===================================================================
// BUT : Gérer l'affichage, l'ajout, la modification et la suppression
//       des revenus de l'utilisateur.
// ===================================================================
// CORRECTIONS DANS CETTE VERSION :
//   1. ✅ Correction du bug "Unknown field" pour la modification
//   2. ✅ Conversion category_name → category_id pour les requêtes PUT
//   3. ✅ ATTENTE QUE I18N SOIT CHARGÉ avant initialisation
//   4. ✅ Gestion des erreurs avec message lisible (plus de [object Object])
//   5. ✅ Protection XSS avec escapeHtml() partout
//   6. ✅ Validation des entrées avant envoi API
//   7. ✅ Désactivation du bouton pendant l'envoi (anti-double soumission)
//   8. ✅ Traduction complète des messages et titres
//   9. ✅ Pagination avec traduction dynamique
//  10. ✅ Réattachement des événements avec cloneNode (évite les doublons)
// ===================================================================
// SÉCURITÉ DANS CE FICHIER :
//   1. escapeHtml() - Remplace <, >, &, ", ' par leurs entités HTML
//   2. Validation des montants (amount > 0)
//   3. Validation des dates (non vides)
//   4. Désactivation du bouton (anti-double soumission)
//   5. Token JWT ajouté automatiquement par client.js
//   6. try/catch sur tous les appels API
//   7. Messages d'erreur formatés (plus de [object Object])
//   8. Validation des IDs avant envoi
//   9. Clone des éléments avant réattachement (évite les doublons)
//  10. Attente que i18n.js ait fini de charger les traductions
// ===================================================================
// NOTES POUR LE DÉVELOPPEUR (dans 2 ans) :
//   - La fonction t() traduit les textes dynamiques (i18n)
//   - formatCurrency() et formatDate() sont dans formatters.js
//   - apiGet/apiPost/apiPut/apiDelete sont dans client.js (ajoutent token JWT)
//   - Le backend attend category_id (nombre) pour PUT, mais category_name pour POST
//   - La pagination utilise currentPage et totalPages
//   - Les modals s'ouvrent/ferment avec la classe .show
//   - L'initialisation attend que les traductions soient chargées
// ===================================================================

// ==============================================================
// 1. VARIABLES GLOBALES
// ==============================================================
let currentPage = 1;      // Page actuelle (démarre à 1)
let totalPages = 1;       // Nombre total de pages
let currentIncomeId = null; // ID du revenu en cours d'édition (null = mode ajout)
let deleteId = null;      // ID du revenu à supprimer (pour confirmation)

// ==============================================================
// 2. TABLE DE CORRESPONDANCE CATÉGORIE REVENU (NOM → ID)
// ==============================================================
// Pourquoi ce mapping ?
//   - Le backend attend 'category_id' (un nombre) pour les requêtes PUT
//   - Le frontend connaît 'category_name' (le nom affiché)
//   - Ce tableau fait la correspondance entre le nom et l'ID
//
// ⚠️ IMPORTANT : Ces IDs doivent correspondre EXACTEMENT à ceux
//    de votre table 'categories' dans MySQL pour les revenus.
// ==============================================================
const CATEGORY_NAME_TO_ID = {
    'Salaire': 14,           // ID de la catégorie Salaire
    'Freelance': 15,         // ID de la catégorie Freelance
    'Investissements': 16,   // ID de la catégorie Investissements
    'Cadeaux': 17,           // ID de la catégorie Cadeaux
    'Remboursements': 18,    // ID de la catégorie Remboursements
    'Autres revenus': 19     // ID de la catégorie Autres revenus
};

// ==============================================================
// 3. FONCTION DE TRADUCTION (i18n - internationalisation)
// ==============================================================
// Pourquoi cette fonction ?
//   - Les textes statiques (dans le HTML) sont traduits via l'attribut data-i18n
//   - Les textes dynamiques (écrits en JavaScript) comme les titres de modals,
//     les messages de pagination et les notifications doivent être traduits
//     manuellement.
//   - Cette fonction vérifie si le module i18n.js est chargé.
//   - Si oui, elle demande la traduction de la clé (ex: "income.add")
//   - Si non, elle retourne le texte original (fallback)
//
// Paramètres :
//   @param {string} text - Texte original (ex: "Ajouter un revenu")
//   @param {string} i18nKey - Clé de traduction (ex: "income.add")
// @returns {string} - Texte traduit ou texte original
// ==============================================================
function t(text, i18nKey) {
    // Étape 1 : Vérifier si i18n.js est chargé (getTranslation existe)
    if (typeof getTranslation === 'function') {
        // Étape 2 : Demander la traduction de la clé
        const translated = getTranslation(i18nKey);
        // Étape 3 : Vérifier que la traduction existe et n'est pas vide
        if (translated && translated !== i18nKey) {
            return translated;  // Retourner la traduction
        }
    }
    // Étape 4 : Fallback (i18n non disponible ou traduction manquante)
    return text;  // Retourner le texte original
}

// ==============================================================
// 4. PROTECTION XSS (contre les injections de code malveillant)
// ==============================================================
// Qu'est-ce que le XSS (Cross-Site Scripting) ?
//   C'est une attaque où un hacker injecte du code JavaScript malveillant
//   dans une page web. Par exemple, si un utilisateur écrit
//   "<script>alert('hacké')</script>" dans un champ de formulaire,
//   sans protection, ce code s'exécuterait sur la page.
//
// Comment cette fonction protège-t-elle ?
//   Elle remplace les caractères dangereux par leurs équivalents HTML :
//     - < devient &lt; (less than)
//     - > devient &gt; (greater than)
//     - & devient &amp; (ampersand)
//     - " devient &quot; (quote)
//     - ' devient &#39; (apostrophe)
//
// Exemple : "<script>" devient "&lt;script&gt;"
//   Le navigateur affiche "<script>" comme texte, mais ne l'exécute PAS.
//
// Paramètre :
//   @param {string} text - Le texte à nettoyer
// @returns {string} - Le texte nettoyé, sûr à insérer dans le HTML
// ==============================================================
function escapeHtml(text) {
    // Si le texte est vide ou inexistant, retourner une chaîne vide
    if (!text) return '';
    
    // Remplacer chaque caractère dangereux par son équivalent HTML
    return text
        .replace(/&/g, '&amp;')   // & → &amp; (doit être le premier)
        .replace(/</g, '&lt;')    // < → &lt;
        .replace(/>/g, '&gt;')    // > → &gt;
        .replace(/"/g, '&quot;')  // " → &quot;
        .replace(/'/g, '&#39;');  // ' → &#39;
}

// ==============================================================
// 5. AFFICHER UNE NOTIFICATION (TOAST)
// ==============================================================
// Une notification "toast" est un petit message qui apparaît
// temporairement en bas à droite de l'écran pour informer l'utilisateur.
//
// Types de notifications :
//   - 'success' : succès (vert) - icône ✓
//   - 'error'   : erreur (rouge) - icône ⚠️
//   - 'info'    : information (bleu) - icône ℹ️
//
// Paramètres :
//   @param {string|object} message - Le message à afficher (ou objet d'erreur)
//   @param {string} type - 'success', 'error', ou 'info' (défaut: 'info')
// ==============================================================
function showNotification(message, type = 'info') {
    // Étape 1 : Extraire un message lisible (gère les objets d'erreur)
    let finalMessage = message;
    
    // Si le message est un objet (ex: une erreur renvoyée par l'API)
    if (typeof message === 'object' && message !== null) {
        // Essayer d'extraire le message d'erreur
        finalMessage = message.message || message.error || JSON.stringify(message);
    }
    
    // Si le message est "[object Object]" (erreur de parsing)
    if (finalMessage === '[object Object]') {
        finalMessage = 'Une erreur est survenue';
    }
    
    // Étape 2 : Créer l'élément div pour la notification
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;  // Ajouter les classes CSS
    
    // Étape 3 : Choisir l'icône selon le type de notification
    let icon = 'fa-info-circle';      // Icône par défaut (info)
    if (type === 'success') icon = 'fa-check-circle';  // Succès
    if (type === 'error') icon = 'fa-exclamation-circle';  // Erreur
    
    // Étape 4 : Insérer le HTML du toast (le message est protégé par escapeHtml)
    toast.innerHTML = `<i class="fas ${icon}"></i> ${escapeHtml(finalMessage)}`;
    
    // Étape 5 : Ajouter la notification au DOM (dans la page)
    document.body.appendChild(toast);
    
    // Étape 6 : Programmer la disparition automatique après 3 secondes (3000 ms)
    setTimeout(() => toast.remove(), 3000);
}

// ==============================================================
// 6. CHARGER LA LISTE DES REVENUS
// ==============================================================
// Cette fonction :
//   1. Appelle l'API GET /income avec pagination
//   2. Génère les lignes du tableau HTML
//   3. Met à jour la pagination avec les traductions
// ==============================================================
async function loadIncome(page = 1) {
    // Récupérer le conteneur du tableau
    const tbody = document.getElementById('incomeList');
    if (!tbody) return;  // Si le conteneur n'existe pas, sortir
    
    // Afficher un indicateur de chargement (spinner)
    tbody.innerHTML = `
        <tr>
            <td colspan="6" style="text-align: center; padding: 48px;">
                <i class="fas fa-spinner fa-spin"></i>
                <span data-i18n="common.loading">Chargement...</span>
            </td>
        </tr>
    `;
    
    try {
        // Appel API avec pagination (10 éléments par page, tri décroissant)
        const response = await apiGet(`/income?page=${page}&per_page=10&order=desc`);
        
        if (!response || !response.incomes) {
            throw new Error('Réponse API invalide');
        }
        
        const incomes = response.incomes;
        const total = response.total || 0;
        totalPages = response.pages || 1;
        currentPage = page;
        
        // Mettre à jour la pagination
        updatePagination(total, page);
        
        // Si aucun revenu, afficher un message
        if (incomes.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 48px;">
                        <i class="fas fa-info-circle"></i>
                        <span data-i18n="income.no_data">Aucun revenu trouvé</span>
                    </td>
                </tr>
            `;
            return;
        }
        
        // Générer les lignes du tableau
        let html = '';
        for (const income of incomes) {
            html += `
                <tr>
                    <td>${formatDate(income.income_date)}</td>
                    <td><span class="category-badge">${escapeHtml(income.category_name || 'N/A')}</span></td>
                    <td>${escapeHtml(income.source || '-')}</td>
                    <td>${escapeHtml(income.description || '-')}</td>
                    <td class="amount-positive">+ ${formatCurrency(income.amount)}</td>
                    <td class="action-buttons">
                        <button onclick="editIncome(${income.income_id})" class="action-btn edit-btn" title="${t('Modifier', 'income.edit')}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button onclick="confirmDeleteIncome(${income.income_id})" class="action-btn delete-btn" title="${t('Supprimer', 'common.delete')}">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </td>
                </tr>
            `;
        }
        
        tbody.innerHTML = html;
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des revenus:', error);
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 48px; color: #ef4444;">
                    <i class="fas fa-exclamation-circle"></i> Erreur : ${escapeHtml(error.message)}
                </td>
            </tr>
        `;
    }
}

// ==============================================================
// 7. METTRE À JOUR LA PAGINATION (AVEC TRADUCTION DYNAMIQUE)
// ==============================================================
// Cette fonction :
//   1. Calcule les indices de début et fin
//   2. Construit le texte de pagination avec t() pour la traduction
//   3. Gère l'état des boutons (désactiver si première/dernière page)
//
// Paramètres :
//   @param {number} total - Nombre total d'éléments
//   @param {number} currentPage - Page actuelle
// ==============================================================
function updatePagination(total, currentPage) {
    const pageInfo = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevPage');
    const nextBtn = document.getElementById('nextPage');
    
    if (!pageInfo) return;
    
    // Calculer les indices de début et fin
    const start = (currentPage - 1) * 10 + 1;
    const end = Math.min(currentPage * 10, total);
    
    // ⭐⭐⭐ TRADUCTION DE LA PAGINATION ⭐⭐⭐
    const showingText = t('Affichage de', 'common.showing');
    const toText = t('à', 'common.to');
    const ofText = t('sur', 'common.of');
    const itemsText = t('éléments', 'common.items');
    
    const paginationText = `${showingText} ${start} ${toText} ${end} ${ofText} ${total} ${itemsText}`;
    pageInfo.textContent = paginationText;
    
    // Gérer l'état des boutons
    if (prevBtn) {
        prevBtn.disabled = currentPage <= 1;
        if (currentPage <= 1) {
            prevBtn.classList.add('opacity-50');
        } else {
            prevBtn.classList.remove('opacity-50');
        }
    }
    
    if (nextBtn) {
        nextBtn.disabled = currentPage >= totalPages;
        if (currentPage >= totalPages) {
            nextBtn.classList.add('opacity-50');
        } else {
            nextBtn.classList.remove('opacity-50');
        }
    }
}

// ==============================================================
// 8. AFFICHER LE MODAL D'AJOUT
// ==============================================================
function showAddIncomeModal() {
    currentIncomeId = null;
    
    const modalTitle = document.getElementById('modalTitle');
    if (modalTitle) {
        modalTitle.textContent = t('Ajouter un revenu', 'income.add');
    }
    
    // Vider le formulaire
    document.getElementById('income_id').value = '';
    document.getElementById('category_name').value = '';
    document.getElementById('amount').value = '';
    document.getElementById('source').value = '';
    document.getElementById('description').value = '';
    document.getElementById('income_date').value = new Date().toISOString().split('T')[0];
    document.getElementById('is_recurring').checked = false;
    
    const modal = document.getElementById('incomeModal');
    if (modal) {
        modal.classList.add('show');
    }
}

// ==============================================================
// 9. AFFICHER LE MODAL D'ÉDITION
// ==============================================================
async function editIncome(id) {
    if (!id || id <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    try {
        const income = await apiGet(`/income/${id}`);
        
        if (!income) {
            throw new Error('Revenu non trouvé');
        }
        
        currentIncomeId = id;
        
        const modalTitle = document.getElementById('modalTitle');
        if (modalTitle) {
            modalTitle.textContent = t('Modifier le revenu', 'income.edit');
        }
        
        // Remplir le formulaire avec les données existantes
        document.getElementById('income_id').value = income.income_id;
        document.getElementById('category_name').value = income.category_name || '';
        document.getElementById('amount').value = income.amount;
        document.getElementById('source').value = income.source || '';
        document.getElementById('description').value = income.description || '';
        document.getElementById('income_date').value = formatDateForInput(income.income_date);
        document.getElementById('is_recurring').checked = income.is_recurring || false;
        
        const modal = document.getElementById('incomeModal');
        if (modal) {
            modal.classList.add('show');
        }
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement:', error);
        showNotification(error.message || t('Erreur lors du chargement', 'common.error'), 'error');
    }
}

// ==============================================================
// 10. FERMER LE MODAL
// ==============================================================
function closeIncomeModal() {
    const modal = document.getElementById('incomeModal');
    if (modal) {
        modal.classList.remove('show');
    }
    document.getElementById('incomeForm').reset();
    currentIncomeId = null;
}

// ==============================================================
// 11. SAUVEGARDER LE REVENU (AJOUT OU MODIFICATION)
// ==============================================================
async function saveIncome(event) {
    event.preventDefault();
    
    const incomeId = document.getElementById('income_id').value;
    const category_name = document.getElementById('category_name').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const source = document.getElementById('source').value;
    const description = document.getElementById('description').value;
    const income_date = document.getElementById('income_date').value;
    const is_recurring = document.getElementById('is_recurring').checked;
    
    // VALIDATION DES ENTRÉES (SÉCURITÉ)
    if (!category_name) {
        showNotification(t('Veuillez sélectionner une catégorie', 'income.category_required'), 'error');
        return;
    }
    
    if (isNaN(amount) || amount <= 0) {
        showNotification(t('Le montant doit être supérieur à zéro', 'income.amount_required'), 'error');
        return;
    }
    
    if (!income_date) {
        showNotification(t('Veuillez sélectionner une date', 'income.date_required'), 'error');
        return;
    }
    
    // Désactiver le bouton pendant l'envoi
    const submitBtn = document.querySelector('#incomeForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Enregistrement...', 'common.saving');
    
    try {
        let result;
        
        // CAS 1 : MODIFICATION (incomeId existe)
        if (incomeId) {
            // ⭐⭐⭐ CORRECTION CRUCIALE ⭐⭐⭐
            // Convertir category_name en category_id pour la requête PUT
            const category_id = CATEGORY_NAME_TO_ID[category_name];
            const finalCategoryId = category_id || 14; // Fallback: Salaire (ID 14)
            
            console.log(`🔧 Modification revenu : ${category_name} → ID ${finalCategoryId}`);
            
            result = await apiPut(`/income/${incomeId}`, {
                category_id: finalCategoryId,  // ← CHANGEMENT IMPORTANT
                amount: amount,
                source: source,
                description: description,
                income_date: income_date,
                is_recurring: is_recurring
            });
            
            showNotification(t('Revenu modifié avec succès', 'income.edit_success'), 'success');
        }
        // CAS 2 : AJOUT
        else {
            result = await apiPost('/income', {
                category_name: category_name,
                amount: amount,
                source: source,
                description: description,
                income_date: income_date,
                is_recurring: is_recurring
            });
            
            showNotification(t('Revenu ajouté avec succès', 'income.add_success'), 'success');
        }
        
        if (result) {
            closeIncomeModal();
            await loadIncome(currentPage);
        }
        
    } catch (error) {
        console.error('❌ Erreur lors de la sauvegarde:', error);
        let errorMsg = error.message || t('Erreur lors de la sauvegarde', 'common.error');
        if (errorMsg === '[object Object]') {
            errorMsg = 'Erreur de validation. Vérifiez que la catégorie est correcte.';
        }
        showNotification(errorMsg, 'error');
        
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==============================================================
// 12. CONFIRMER LA SUPPRESSION
// ==============================================================
function confirmDeleteIncome(id) {
    if (!id || id <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    deleteId = id;
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.add('show');
    }
}

function cancelDelete() {
    deleteId = null;
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// ==============================================================
// 13. EXÉCUTER LA SUPPRESSION
// ==============================================================
async function executeDelete() {
    if (!deleteId) return;
    
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
    
    try {
        await apiDelete(`/income/${deleteId}`);
        
        showNotification(t('Revenu supprimé avec succès', 'income.delete_success'), 'success');
        await loadIncome(currentPage);
        
        if (currentPage > 1 && document.querySelector('#incomeList tr:not(.empty-row)') === null) {
            await loadIncome(currentPage - 1);
        }
        
    } catch (error) {
        console.error('❌ Erreur lors de la suppression:', error);
        let errorMsg = error.message || t('Erreur lors de la suppression', 'common.error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        deleteId = null;
    }
}

function closeDeleteModal() {
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
    deleteId = null;
}

// ==============================================================
// 14. FORMATAGE POUR LES INPUTS DATE
// ==============================================================
function formatDateForInput(dateISO) {
    if (!dateISO) return '';
    const date = new Date(dateISO);
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// ==============================================================
// 15. INITIALISATION DU MODULE (VERSION CORRIGÉE - ATTENTE I18N)
// ==============================================================
function initIncomeModule() {
    console.log('🚀 Initialisation du module Revenus...');
    
    // ⭐⭐⭐ ATTENDRE QUE I18N SOIT PRÊT ⭐⭐⭐
    if (typeof currentTranslations === 'undefined' || !currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.log('⏳ Traductions non encore chargées, attente de 200ms...');
        setTimeout(() => {
            console.log('🔄 Re-initialisation du module Revenus après attente...');
            initIncomeModule();
        }, 200);
        return;
    }
    
    if (!currentTranslations.common || !currentTranslations.income) {
        console.log('⏳ Modules de traduction non encore chargés, attente...');
        setTimeout(() => {
            initIncomeModule();
        }, 200);
        return;
    }
    
    console.log('✅ Traductions chargées, poursuite de l\'initialisation du module Revenus');
    
    // Bouton "Ajouter un revenu"
    const addBtn = document.getElementById('addIncomeBtn');
    if (addBtn) {
        const newBtn = addBtn.cloneNode(true);
        addBtn.parentNode.replaceChild(newBtn, addBtn);
        newBtn.addEventListener('click', showAddIncomeModal);
    }
    
    // Fermeture du modal
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelModalBtn = document.getElementById('cancelModalBtn');
    if (closeModalBtn) {
        const newBtn = closeModalBtn.cloneNode(true);
        closeModalBtn.parentNode.replaceChild(newBtn, closeModalBtn);
        newBtn.addEventListener('click', closeIncomeModal);
    }
    if (cancelModalBtn) {
        const newBtn = cancelModalBtn.cloneNode(true);
        cancelModalBtn.parentNode.replaceChild(newBtn, cancelModalBtn);
        newBtn.addEventListener('click', closeIncomeModal);
    }
    
    // Soumission du formulaire
    const incomeForm = document.getElementById('incomeForm');
    if (incomeForm) {
        const newForm = incomeForm.cloneNode(true);
        incomeForm.parentNode.replaceChild(newForm, incomeForm);
        newForm.addEventListener('submit', saveIncome);
    }
    
    // Pagination
    const prevBtn = document.getElementById('prevPage');
    const nextBtn = document.getElementById('nextPage');
    if (prevBtn) {
        const newBtn = prevBtn.cloneNode(true);
        prevBtn.parentNode.replaceChild(newBtn, prevBtn);
        newBtn.addEventListener('click', () => {
            if (currentPage > 1) loadIncome(currentPage - 1);
        });
    }
    if (nextBtn) {
        const newBtn = nextBtn.cloneNode(true);
        nextBtn.parentNode.replaceChild(newBtn, nextBtn);
        newBtn.addEventListener('click', () => {
            if (currentPage < totalPages) loadIncome(currentPage + 1);
        });
    }
    
    // Modal de suppression
    const closeDeleteModalBtn = document.getElementById('closeDeleteModalBtn');
    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    
    if (closeDeleteModalBtn) {
        const newBtn = closeDeleteModalBtn.cloneNode(true);
        closeDeleteModalBtn.parentNode.replaceChild(newBtn, closeDeleteModalBtn);
        newBtn.addEventListener('click', closeDeleteModal);
    }
    if (cancelDeleteBtn) {
        const newBtn = cancelDeleteBtn.cloneNode(true);
        cancelDeleteBtn.parentNode.replaceChild(newBtn, cancelDeleteBtn);
        newBtn.addEventListener('click', cancelDelete);
    }
    if (confirmDeleteBtn) {
        const newBtn = confirmDeleteBtn.cloneNode(true);
        confirmDeleteBtn.parentNode.replaceChild(newBtn, confirmDeleteBtn);
        newBtn.addEventListener('click', executeDelete);
    }
    
    // Charger la première page
    loadIncome(1);
    
    console.log('✅ Module Revenus initialisé avec succès');
}

// ==============================================================
// 16. EXPOSER LES FONCTIONS
// ==============================================================
window.editIncome = editIncome;
window.confirmDeleteIncome = confirmDeleteIncome;
window.initIncomeModule = initIncomeModule;
window.t = t;

// ==============================================================
// 17. DÉMARRAGE AUTOMATIQUE
// ==============================================================
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('incomeList')) {
        setTimeout(() => {
            initIncomeModule();
        }, 100);
    }
});

// ===================================================================
// FIN DE income.js
// ===================================================================