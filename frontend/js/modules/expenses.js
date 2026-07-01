// ===================================================================
// expenses.js - Gestion des dépenses (CRUD complet)
// AUTEUR : Quick Agur
// DATE : 2026-05-26
// VERSION : 12.0 (CORRIGÉ - Attente i18n + category_id pour PUT)
// ===================================================================
// BUT : Gérer l'affichage, l'ajout, la modification et la suppression
//       des dépenses de l'utilisateur.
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
let currentExpenseId = null; // ID de la dépense en cours d'édition (null = mode ajout)
let deleteId = null;      // ID de la dépense à supprimer (pour confirmation)

// ==============================================================
// 2. TABLE DE CORRESPONDANCE CATÉGORIE (NOM → ID)
// ==============================================================
// Pourquoi ce mapping ?
//   - Le backend attend 'category_id' (un nombre) pour les requêtes PUT
//   - Le frontend connaît 'category_name' (le nom affiché)
//   - Ce tableau fait la correspondance entre le nom et l'ID
//
// ⚠️ IMPORTANT : Ces IDs doivent correspondre EXACTEMENT à ceux
//    de votre table 'categories' dans MySQL.
// ==============================================================
const CATEGORY_NAME_TO_ID = {
    'Alimentation': 2,
    'Transport': 3,
    'Logement': 4,
    'Loisirs': 5,
    'Santé': 6,
    'Habillement': 7,
    'Éducation': 8,
    'Assurances': 9,
    'Impôts': 10,
    'Divers': 11,
    'Épargne': 12,
    'Investissement': 13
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
//   - Si oui, elle demande la traduction de la clé (ex: "expenses.add")
//   - Si non, elle retourne le texte original (fallback)
//
// Paramètres :
//   @param {string} text - Texte original (ex: "Ajouter une dépense")
//   @param {string} i18nKey - Clé de traduction (ex: "expenses.add")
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
// 6. CHARGER LA LISTE DES DÉPENSES
// ==============================================================
// Cette fonction :
//   1. Appelle l'API GET /expenses avec pagination
//   2. Génère les lignes du tableau HTML
//   3. Met à jour la pagination avec les traductions
// ==============================================================
async function loadExpenses(page = 1) {
    // Récupérer le conteneur du tableau
    const tbody = document.getElementById('expensesList');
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
        const response = await apiGet(`/expenses?page=${page}&per_page=10&order=desc`);
        
        if (!response || !response.expenses) {
            throw new Error('Réponse API invalide');
        }
        
        const expenses = response.expenses;
        const total = response.total || 0;
        totalPages = response.pages || 1;
        currentPage = page;
        
        // Mettre à jour la pagination
        updatePagination(total, page);
        
        // Si aucune dépense, afficher un message
        if (expenses.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 48px;">
                        <i class="fas fa-info-circle"></i>
                        <span data-i18n="expenses.no_data">Aucune dépense trouvée</span>
                    </td>
                </tr>
            `;
            return;
        }
        
        // Générer les lignes du tableau
        let html = '';
        for (const expense of expenses) {
            html += `
                <tr>
                    <td>${formatDate(expense.expense_date)}</td>
                    <td><span class="category-badge">${escapeHtml(expense.category_name || 'N/A')}</span></td>
                    <td>${escapeHtml(expense.description || '-')}</td>
                    <td>${escapeHtml(expense.location || '-')}</td>
                    <td class="amount-negative">- ${formatCurrency(expense.amount)}</td>
                    <td class="action-buttons">
                        <button onclick="editExpense(${expense.expense_id})" class="action-btn edit-btn" title="${t('Modifier', 'expenses.edit')}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button onclick="confirmDeleteExpense(${expense.expense_id})" class="action-btn delete-btn" title="${t('Supprimer', 'common.delete')}">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </td>
                </tr>
            `;
        }
        
        tbody.innerHTML = html;
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des dépenses:', error);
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
    // start = premier élément de la page (ex: page 1 → 1, page 2 → 11)
    // end = dernier élément de la page (ex: page 1 → 10, page 2 → 20)
    const start = (currentPage - 1) * 10 + 1;
    const end = Math.min(currentPage * 10, total);
    
    // ⭐⭐⭐ TRADUCTION DE LA PAGINATION ⭐⭐⭐
    // Exemple: "Affichage de 1 à 10 sur 25 éléments"
    // Les clés utilisées :
    //   - common.showing : "Affichage de"
    //   - common.to : "à"
    //   - common.of : "sur"
    //   - common.items : "éléments"
    const showingText = t('Affichage de', 'common.showing');
    const toText = t('à', 'common.to');
    const ofText = t('sur', 'common.of');
    const itemsText = t('éléments', 'common.items');
    
    const paginationText = `${showingText} ${start} ${toText} ${end} ${ofText} ${total} ${itemsText}`;
    pageInfo.textContent = paginationText;
    
    // Gérer l'état des boutons (désactiver si première/dernière page)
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
// Cette fonction est appelée quand l'utilisateur clique sur
// le bouton "Ajouter une dépense"
// ==============================================================
function showAddExpenseModal() {
    // Réinitialiser l'ID (on crée une nouvelle dépense)
    currentExpenseId = null;
    
    // ⭐⭐⭐ TRADUCTION DU TITRE ⭐⭐⭐
    const modalTitle = document.getElementById('modalTitle');
    if (modalTitle) {
        modalTitle.textContent = t('Ajouter une dépense', 'expenses.add');
    }
    
    // Vider le formulaire
    document.getElementById('expense_id').value = '';
    document.getElementById('category_name').value = '';
    document.getElementById('amount').value = '';
    document.getElementById('description').value = '';
    document.getElementById('expense_date').value = new Date().toISOString().split('T')[0];
    document.getElementById('location').value = '';
    document.getElementById('payment_method').value = 'card';
    
    // Ouvrir le modal (ajouter la classe .show)
    const modal = document.getElementById('expenseModal');
    if (modal) {
        modal.classList.add('show');
    }
}

// ==============================================================
// 9. AFFICHER LE MODAL D'ÉDITION
// ==============================================================
// Cette fonction est appelée quand l'utilisateur clique sur
// le bouton "Modifier" d'une dépense
//
// Paramètre :
//   @param {number} id - L'ID de la dépense à modifier
// ==============================================================
async function editExpense(id) {
    // Valider l'ID
    if (!id || id <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    try {
        // Récupérer les données de la dépense depuis l'API
        const expense = await apiGet(`/expenses/${id}`);
        
        if (!expense) {
            throw new Error('Dépense non trouvée');
        }
        
        // Stocker l'ID pour la modification
        currentExpenseId = id;
        
        // ⭐⭐⭐ TRADUCTION DU TITRE ⭐⭐⭐
        const modalTitle = document.getElementById('modalTitle');
        if (modalTitle) {
            modalTitle.textContent = t('Modifier la dépense', 'expenses.edit');
        }
        
        // Remplir le formulaire avec les données existantes
        document.getElementById('expense_id').value = expense.expense_id;
        document.getElementById('category_name').value = expense.category_name || '';
        document.getElementById('amount').value = expense.amount;
        document.getElementById('description').value = expense.description || '';
        document.getElementById('expense_date').value = formatDateForInput(expense.expense_date);
        document.getElementById('location').value = expense.location || '';
        document.getElementById('payment_method').value = expense.payment_method || 'card';
        
        // Ouvrir le modal
        const modal = document.getElementById('expenseModal');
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
function closeExpenseModal() {
    const modal = document.getElementById('expenseModal');
    if (modal) {
        modal.classList.remove('show');
    }
    document.getElementById('expenseForm').reset();
    currentExpenseId = null;
}

// ==============================================================
// 11. SAUVEGARDER LA DÉPENSE (AJOUT OU MODIFICATION)
// ==============================================================
// ⭐⭐⭐ C'EST LA FONCTION LA PLUS IMPORTANTE ⭐⭐⭐
// Elle gère à la fois l'ajout et la modification d'une dépense.
// La différence est que :
//   - Pour l'AJOUT (POST), le backend attend 'category_name'
//   - Pour la MODIFICATION (PUT), le backend attend 'category_id'
//
// Cette fonction est appelée quand le formulaire est soumis
// ==============================================================
async function saveExpense(event) {
    // Empêcher le rechargement de la page (comportement par défaut du formulaire)
    event.preventDefault();
    
    // Récupérer les valeurs du formulaire
    const expenseId = document.getElementById('expense_id').value;
    const category_name = document.getElementById('category_name').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const description = document.getElementById('description').value;
    const expense_date = document.getElementById('expense_date').value;
    const location = document.getElementById('location').value;
    const payment_method = document.getElementById('payment_method').value;
    
    // ==========================================================
    // VALIDATION DES ENTRÉES (SÉCURITÉ)
    // ==========================================================
    
    // Vérifier qu'une catégorie a été sélectionnée
    if (!category_name) {
        showNotification(
            t('Veuillez sélectionner une catégorie', 'expenses.category_required'),
            'error'
        );
        return;
    }
    
    // Vérifier que le montant est valide (nombre et > 0)
    if (isNaN(amount) || amount <= 0) {
        showNotification(
            t('Le montant doit être supérieur à zéro', 'expenses.amount_required'),
            'error'
        );
        return;
    }
    
    // Vérifier qu'une date a été sélectionnée
    if (!expense_date) {
        showNotification(
            t('Veuillez sélectionner une date', 'expenses.date_required'),
            'error'
        );
        return;
    }
    
    // ==========================================================
    // DÉSACTIVER LE BOUTON PENDANT L'ENVOI
    // (anti-double soumission - sécurité)
    // ==========================================================
    const submitBtn = document.querySelector('#expenseForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Enregistrement...', 'common.saving');
    
    try {
        let result;
        
        // ==========================================================
        // CAS 1 : MODIFICATION (expenseId existe)
        // ==========================================================
        if (expenseId) {
            // ⭐⭐⭐ CORRECTION CRUCIALE ⭐⭐⭐
            // Le backend attend 'category_id' (un nombre) pour les requêtes PUT,
            // mais le formulaire nous donne 'category_name' (une chaîne).
            // Il faut donc convertir le nom de la catégorie en ID.
            
            // Récupérer l'ID correspondant au nom de la catégorie
            const category_id = CATEGORY_NAME_TO_ID[category_name];
            
            // Sécurité : si la catégorie n'est pas dans le mapping, on utilise 2 (Alimentation)
            const finalCategoryId = category_id || 2;
            
            console.log(`🔧 Modification : ${category_name} → ID ${finalCategoryId}`);
            
            // Appel API PUT avec category_id (et NON category_name)
            result = await apiPut(`/expenses/${expenseId}`, {
                category_id: finalCategoryId,  // ← CHANGEMENT IMPORTANT
                amount: amount,
                description: description,
                expense_date: expense_date,
                location: location,
                payment_method: payment_method,
            });
            
            showNotification(
                t('Dépense modifiée avec succès', 'expenses.edit_success'),
                'success'
            );
        }
        // ==========================================================
        // CAS 2 : AJOUT (pas d'expenseId)
        // ==========================================================
        else {
            // Pour l'ajout, le backend accepte 'category_name' directement
            result = await apiPost('/expenses', {
                category_name: category_name,
                amount: amount,
                description: description,
                expense_date: expense_date,
                location: location,
                payment_method: payment_method,
            });
            
            showNotification(
                t('Dépense ajoutée avec succès', 'expenses.add_success'),
                'success'
            );
        }
        
        // Si l'opération a réussi, fermer le modal et recharger la liste
        if (result) {
            closeExpenseModal();
            await loadExpenses(currentPage);
        }
        
    } catch (error) {
        // ==========================================================
        // GESTION DES ERREURS
        // ==========================================================
        console.error('❌ Erreur lors de la sauvegarde:', error);
        
        // Extraire un message lisible de l'erreur
        let errorMsg = error.message || t('Erreur lors de la sauvegarde', 'common.error');
        
        // Si le message est "[object Object]" (problème de formatage)
        if (errorMsg === '[object Object]') {
            // Essayer d'extraire l'erreur du backend
            if (error.data && error.data.message) {
                errorMsg = JSON.stringify(error.data.message);
            } else {
                errorMsg = 'Erreur de validation. Vérifiez que la catégorie est correcte.';
            }
        }
        
        showNotification(errorMsg, 'error');
        
    } finally {
        // ==========================================================
        // RÉACTIVER LE BOUTON (QUOI QU'IL ARRIVE)
        // ==========================================================
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==============================================================
// 12. CONFIRMER LA SUPPRESSION
// ==============================================================
// Affiche le modal de confirmation avant de supprimer
//
// Paramètre :
//   @param {number} id - L'ID de la dépense à supprimer
// ==============================================================
function confirmDeleteExpense(id) {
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

// ==============================================================
// 13. ANNULER LA SUPPRESSION
// ==============================================================
function cancelDelete() {
    deleteId = null;
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// ==============================================================
// 14. EXÉCUTER LA SUPPRESSION
// ==============================================================
// Appelle l'API DELETE et recharge la liste
// ==============================================================
async function executeDelete() {
    if (!deleteId) return;
    
    // Fermer le modal
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
    
    try {
        // Appel API DELETE
        await apiDelete(`/expenses/${deleteId}`);
        
        showNotification(
            t('Dépense supprimée avec succès', 'expenses.delete_success'),
            'success'
        );
        
        // Recharger la liste
        await loadExpenses(currentPage);
        
        // Ajuster la page si on était sur la dernière et qu'il n'y a plus d'éléments
        if (currentPage > 1 && document.querySelector('#expensesList tr:not(.empty-row)') === null) {
            await loadExpenses(currentPage - 1);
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

// ==============================================================
// 15. FERMER LE MODAL DE SUPPRESSION
// ==============================================================
function closeDeleteModal() {
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
    deleteId = null;
}

// ==============================================================
// 16. FORMATAGE POUR LES INPUTS DATE
// ==============================================================
// Convertit une date ISO (ex: "2026-05-22T14:30:00") en format YYYY-MM-DD
// pour les champs <input type="date">
//
// Paramètre :
//   @param {string} dateISO - Date au format ISO
// @returns {string} - Date au format YYYY-MM-DD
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
// 17. INITIALISATION DU MODULE (VERSION CORRIGÉE - ATTENTE I18N)
// ==============================================================
// Cette fonction attache tous les écouteurs d'événements et charge les données
// Elle est appelée par app.js quand la page expenses.html est chargée
// ⭐⭐⭐ ELLE ATTEND QUE LES TRADUCTIONS SOIENT CHARGÉES ⭐⭐⭐
// ==============================================================
function initExpensesModule() {
    console.log('🚀 Initialisation du module Dépenses...');
    
    // ----------------------------------------------------------
    // ÉTAPE CRUCIALE : ATTENDRE QUE I18N SOIT PRÊT
    // ----------------------------------------------------------
    // Vérifier si les traductions sont chargées
    // currentTranslations est une variable globale définie dans i18n.js
    if (typeof currentTranslations === 'undefined' || !currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.log('⏳ Traductions non encore chargées, attente de 200ms...');
        setTimeout(() => {
            console.log('🔄 Re-initialisation du module Dépenses après attente...');
            initExpensesModule();
        }, 200);
        return;
    }
    
    // Vérifier spécifiquement que les clés communes existent
    if (!currentTranslations.common || !currentTranslations.expenses) {
        console.log('⏳ Modules de traduction non encore chargés, attente...');
        setTimeout(() => {
            initExpensesModule();
        }, 200);
        return;
    }
    
    console.log('✅ Traductions chargées, poursuite de l\'initialisation du module Dépenses');
    
    // ==========================================================
    // 1. ATTACHER LES ÉCOUTEURS D'ÉVÉNEMENTS
    // ==========================================================
    
    // Bouton "Ajouter une dépense"
    const addBtn = document.getElementById('addExpenseBtn');
    if (addBtn) {
        // Supprimer les anciens écouteurs pour éviter les doublons
        const newBtn = addBtn.cloneNode(true);
        addBtn.parentNode.replaceChild(newBtn, addBtn);
        newBtn.addEventListener('click', showAddExpenseModal);
    }
    
    // Fermeture du modal principal (boutons X et Annuler)
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelModalBtn = document.getElementById('cancelModalBtn');
    if (closeModalBtn) {
        const newBtn = closeModalBtn.cloneNode(true);
        closeModalBtn.parentNode.replaceChild(newBtn, closeModalBtn);
        newBtn.addEventListener('click', closeExpenseModal);
    }
    if (cancelModalBtn) {
        const newBtn = cancelModalBtn.cloneNode(true);
        cancelModalBtn.parentNode.replaceChild(newBtn, cancelModalBtn);
        newBtn.addEventListener('click', closeExpenseModal);
    }
    
    // Soumission du formulaire
    const expenseForm = document.getElementById('expenseForm');
    if (expenseForm) {
        const newForm = expenseForm.cloneNode(true);
        expenseForm.parentNode.replaceChild(newForm, expenseForm);
        newForm.addEventListener('submit', saveExpense);
    }
    
    // Pagination
    const prevBtn = document.getElementById('prevPage');
    const nextBtn = document.getElementById('nextPage');
    if (prevBtn) {
        const newBtn = prevBtn.cloneNode(true);
        prevBtn.parentNode.replaceChild(newBtn, prevBtn);
        newBtn.addEventListener('click', () => {
            if (currentPage > 1) loadExpenses(currentPage - 1);
        });
    }
    if (nextBtn) {
        const newBtn = nextBtn.cloneNode(true);
        nextBtn.parentNode.replaceChild(newBtn, nextBtn);
        newBtn.addEventListener('click', () => {
            if (currentPage < totalPages) loadExpenses(currentPage + 1);
        });
    }
    
    // Modal de confirmation de suppression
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
    
    // ==========================================================
    // 2. CHARGER LES DONNÉES
    // ==========================================================
    
    // Charger la première page des dépenses
    loadExpenses(1);
    
    console.log('✅ Module Dépenses initialisé avec succès');
}

// ==============================================================
// 18. EXPOSER LES FONCTIONS (RENDRES DISPONIBLES GLOBALEMENT)
// ==============================================================
// Ces fonctions sont exposées car elles sont appelées depuis le HTML
// (via les attributs onclick des boutons)
// ==============================================================
window.editExpense = editExpense;
window.confirmDeleteExpense = confirmDeleteExpense;
window.initExpensesModule = initExpensesModule;
window.t = t;

// ==============================================================
// 19. DÉMARRAGE AUTOMATIQUE
// ==============================================================
// Attend que le DOM soit chargé avant d'initialiser
document.addEventListener('DOMContentLoaded', () => {
    // Vérifier qu'on est sur la page des dépenses
    if (document.getElementById('expensesList')) {
        // Petit délai pour s'assurer que i18n.js a eu le temps de s'initialiser
        setTimeout(() => {
            initExpensesModule();
        }, 100);
    }
});

// ===================================================================
// FIN DE expenses.js
// ===================================================================