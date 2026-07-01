// ===================================================================
// savings.js - Gestion de l'épargne (objectifs + versements)
// AUTEUR : Quick Agur
// DATE : 2026-05-26
// VERSION : 13.0 (CORRIGÉ - Attente i18n + sécurité renforcée)
// ===================================================================
// BUT : Gérer les objectifs d'épargne et les versements associés.
// ===================================================================
// CORRECTIONS DANS CETTE VERSION :
//   1. ✅ ATTENTE QUE I18N SOIT CHARGÉ avant initialisation
//   2. ✅ Gestion des erreurs avec message lisible
//   3. ✅ Protection XSS avec escapeHtml() partout
//   4. ✅ Validation des entrées avant envoi API
//   5. ✅ Désactivation du bouton pendant l'envoi (anti-double soumission)
//   6. ✅ Traduction complète des messages et titres
//   7. ✅ Réattachement des événements avec cloneNode (évite les doublons)
//   8. ✅ Barres de progression visuelles
//   9. ✅ CRUD complet des objectifs et versements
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
//   - Le backend utilise des triggers pour mettre à jour current_amount
//   - currentGoalId stocke l'ID de l'objectif sélectionné
//   - Les modals s'ouvrent/ferment avec la classe .show
//   - L'initialisation attend que les traductions soient chargées
// ===================================================================

// ==============================================================
// 1. VARIABLES GLOBALES
// ==============================================================
let currentGoalId = null;   // ID de l'objectif sélectionné (null = aucun)
let deleteType = null;      // 'goal' ou 'transaction' (ce qu'on va supprimer)
let deleteId = null;        // ID de l'élément à supprimer

// ==============================================================
// 2. FONCTION DE TRADUCTION (i18n - internationalisation)
// ==============================================================
// Pourquoi cette fonction ?
//   - Les textes statiques (dans le HTML) sont traduits via l'attribut data-i18n
//   - Les textes dynamiques (écrits en JavaScript) comme les titres de modals,
//     les messages de confirmation et les notifications doivent être traduits
//     manuellement.
//   - Cette fonction vérifie si le module i18n.js est chargé.
//   - Si oui, elle demande la traduction de la clé (ex: "savings.add_goal")
//   - Si non, elle retourne le texte original (fallback)
//
// Paramètres :
//   @param {string} text - Texte original (ex: "Ajouter un objectif")
//   @param {string} i18nKey - Clé de traduction (ex: "savings.add_goal")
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
// 3. PROTECTION XSS (contre les injections de code malveillant)
// ==============================================================
// Qu'est-ce que le XSS (Cross-Site Scripting) ?
//   C'est une attaque où un hacker injecte du code JavaScript malveillant
//   dans une page web.
//
// Comment cette fonction protège-t-elle ?
//   Elle remplace les caractères dangereux par leurs équivalents HTML :
//     - < devient &lt; (less than)
//     - > devient &gt; (greater than)
//     - & devient &amp; (ampersand)
//     - " devient &quot; (quote)
//     - ' devient &#39; (apostrophe)
//
// Paramètre :
//   @param {string} text - Le texte à nettoyer
// @returns {string} - Le texte nettoyé, sûr à insérer dans le HTML
// ==============================================================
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
    let finalMessage = message;
    
    if (typeof message === 'object' && message !== null) {
        finalMessage = message.message || message.error || JSON.stringify(message);
    }
    
    if (finalMessage === '[object Object]') {
        finalMessage = 'Une erreur est survenue';
    }
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    toast.innerHTML = `<i class="fas ${icon}"></i> ${escapeHtml(finalMessage)}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ==============================================================
// 5. FONCTIONS DE CONFIRMATION (MODAL PERSONNALISÉ)
// ==============================================================

// Confirmer la suppression d'un objectif
function confirmDeleteGoal(goalId) {
    if (!goalId || goalId <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    deleteType = 'goal';
    deleteId = goalId;
    
    const messageEl = document.getElementById('deleteModalMessage');
    if (messageEl) {
        messageEl.textContent = t('Êtes-vous sûr de vouloir supprimer cet objectif ? Tous ses versements seront également supprimés.', 'savings.delete_confirm');
    }
    
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.add('show');
    }
}

// Confirmer la suppression d'un versement
function confirmDeleteTransaction(transactionId) {
    if (!transactionId || transactionId <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    deleteType = 'transaction';
    deleteId = transactionId;
    
    const messageEl = document.getElementById('deleteModalMessage');
    if (messageEl) {
        messageEl.textContent = t('Êtes-vous sûr de vouloir supprimer ce versement ?', 'savings.delete_transaction_confirm');
    }
    
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.add('show');
    }
}

// Fermer le modal de confirmation sans supprimer
function closeDeleteModal() {
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// Annuler la suppression
function cancelDelete() {
    closeDeleteModal();
    deleteType = null;
    deleteId = null;
}

// Exécuter la suppression après confirmation
async function executeDelete() {
    if (!deleteId) return;
    
    const currentDeleteType = deleteType;
    const currentDeleteId = deleteId;
    const wasCurrentGoal = (currentGoalId === currentDeleteId);
    
    closeDeleteModal();
    
    try {
        if (currentDeleteType === 'goal') {
            await apiDelete(`/savings/goals/${currentDeleteId}`);
            showNotification(t('Objectif supprimé avec succès', 'savings.delete_success'), 'success');
            
            if (wasCurrentGoal) {
                const transactionsSection = document.getElementById('transactionsSection');
                if (transactionsSection) {
                    transactionsSection.classList.remove('visible');
                }
                currentGoalId = null;
            }
            
            await loadGoals();
            
            const transactionsList = document.getElementById('transactionsList');
            if (transactionsList) {
                transactionsList.innerHTML = `<div class="empty-state">${t('Aucun versement', 'savings.no_transactions')}</div>`;
            }
            
        } else if (currentDeleteType === 'transaction') {
            await apiDelete(`/savings/transactions/${currentDeleteId}`);
            showNotification(t('Versement supprimé avec succès', 'savings.delete_transaction_success'), 'success');
            
            if (currentGoalId) {
                await selectGoal(currentGoalId);
                await loadGoals();
            }
        }
        
    } catch (error) {
        console.error('❌ Erreur lors de la suppression:', error);
        let errorMsg = error.message || t('Erreur lors de la suppression', 'common.error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        deleteType = null;
        deleteId = null;
    }
}

// ==============================================================
// 6. CHARGER LA LISTE DES OBJECTIFS
// ==============================================================
async function loadGoals() {
    const container = document.getElementById('goalsList');
    if (!container) return;
    
    container.innerHTML = `<div class="empty-state"><i class="fas fa-spinner fa-spin"></i> ${t('Chargement...', 'common.loading')}</div>`;
    
    try {
        const goals = await apiGet('/savings/goals');
        
        if (!goals || goals.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-piggy-bank"></i>
                    <p>${t('Aucun objectif d\'épargne', 'savings.no_goals')}</p>
                    <button id="emptyStateAddBtn" class="btn-primary" style="margin-top: 16px;">${t('Créer mon premier objectif', 'savings.add_goal')}</button>
                </div>
            `;
            const emptyBtn = document.getElementById('emptyStateAddBtn');
            if (emptyBtn) emptyBtn.addEventListener('click', showAddGoalModal);
            return;
        }
        
        let html = '';
        for (const goal of goals) {
            const progressPercent = goal.progress_percent || 0;
            const statusClass = getStatusClass(goal.status);
            const statusText = getStatusText(goal.status);
            
            html += `
                <div class="goal-card" data-goal-id="${goal.goal_id}">
                    <div class="goal-header">
                        <div class="goal-info">
                            <div class="goal-name">${escapeHtml(goal.goal_name)}</div>
                            <div class="goal-type">${escapeHtml(goal.goal_type)}</div>
                        </div>
                        <div class="goal-actions">
                            <button class="icon-btn edit-goal-btn" 
                                    data-goal-id="${goal.goal_id}"
                                    data-goal-name="${escapeHtml(goal.goal_name)}"
                                    data-goal-type="${escapeHtml(goal.goal_type)}"
                                    data-target="${goal.target_amount}"
                                    data-deadline="${goal.deadline}"
                                    data-notes="${escapeHtml(goal.notes || '')}" 
                                    title="${t('Modifier', 'common.edit')}">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="icon-btn delete-goal-btn" 
                                    data-goal-id="${goal.goal_id}" 
                                    title="${t('Supprimer', 'common.delete')}">
                                <i class="fas fa-trash-alt"></i>
                            </button>
                        </div>
                    </div>
                    <div class="progress-container">
                        <div class="progress-stats">
                            <span>${formatCurrency(goal.current_amount)} / ${formatCurrency(goal.target_amount)}</span>
                            <span>${progressPercent.toFixed(1)}%</span>
                        </div>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progressPercent}%"></div>
                        </div>
                    </div>
                    <div class="goal-footer">
                        <span><i class="fas fa-calendar-alt"></i> ${t('Échéance', 'savings.deadline')} : ${formatDate(goal.deadline)}</span>
                        <span><i class="fas fa-chart-line"></i> ${t('Recommandé', 'savings.monthly_recommended')} : ${formatCurrency(goal.monthly_recommended)}/${t('mois', 'savings.per_month')}</span>
                    </div>
                    ${goal.notes ? `<div class="goal-notes"><i class="fas fa-sticky-note"></i> ${escapeHtml(goal.notes)}</div>` : ''}
                </div>
            `;
        }
        
        container.innerHTML = html;
        
        // Attacher les événements
        document.querySelectorAll('.goal-card').forEach(card => {
            const newCard = card.cloneNode(true);
            card.parentNode.replaceChild(newCard, card);
            
            newCard.addEventListener('click', (e) => {
                if (e.target.closest('.icon-btn')) return;
                const goalId = parseInt(newCard.dataset.goalId);
                if (!isNaN(goalId) && goalId > 0) {
                    selectGoal(goalId);
                }
            });
        });
        
        document.querySelectorAll('.edit-goal-btn').forEach(btn => {
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const goalId = parseInt(newBtn.dataset.goalId);
                if (!isNaN(goalId) && goalId > 0) {
                    editGoal(goalId, newBtn);
                }
            });
        });
        
        document.querySelectorAll('.delete-goal-btn').forEach(btn => {
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const goalId = parseInt(newBtn.dataset.goalId);
                if (!isNaN(goalId) && goalId > 0) {
                    confirmDeleteGoal(goalId);
                }
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur loadGoals:', error);
        container.innerHTML = `<div class="empty-state" style="color:#ef4444;">${t('Erreur', 'common.error')} : ${escapeHtml(error.message)}</div>`;
    }
}

// ==============================================================
// 7. SÉLECTIONNER UN OBJECTIF (afficher ses versements)
// ==============================================================
async function selectGoal(goalId) {
    if (!goalId || goalId <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    currentGoalId = goalId;
    
    try {
        const goal = await apiGet(`/savings/goals/${goalId}`);
        if (!goal) throw new Error('Objectif non trouvé');
        
        const nameEl = document.getElementById('selectedGoalName');
        const targetEl = document.getElementById('selectedGoalTarget');
        
        if (nameEl) nameEl.textContent = goal.goal_name;
        if (targetEl) targetEl.textContent = `${formatCurrency(goal.current_amount)} / ${formatCurrency(goal.target_amount)} (${goal.progress_percent.toFixed(1)}%)`;
        
        const section = document.getElementById('transactionsSection');
        if (section) section.classList.add('visible');
        
        await loadTransactions(goalId);
        
        document.querySelectorAll('.goal-card').forEach(card => {
            if (parseInt(card.dataset.goalId) === goalId) {
                card.classList.add('selected');
            } else {
                card.classList.remove('selected');
            }
        });
        
    } catch (error) {
        console.error('❌ Erreur selectGoal:', error);
        showNotification(t('Erreur lors du chargement', 'common.error'), 'error');
    }
}

// ==============================================================
// 8. CHARGER LES VERSEMENTS D'UN OBJECTIF
// ==============================================================
async function loadTransactions(goalId) {
    const container = document.getElementById('transactionsList');
    if (!container) return;
    
    container.innerHTML = `<div class="empty-state"><i class="fas fa-spinner fa-spin"></i> ${t('Chargement...', 'common.loading')}</div>`;
    
    try {
        const transactions = await apiGet(`/savings/goals/${goalId}/transactions`);
        
        if (!transactions || transactions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-coins"></i>
                    <p>${t('Aucun versement', 'savings.no_transactions')}</p>
                    <button class="btn-primary" id="emptyAddTransactionBtn">${t('Ajouter un versement', 'savings.add_transaction')}</button>
                </div>
            `;
            const btn = document.getElementById('emptyAddTransactionBtn');
            if (btn) btn.addEventListener('click', () => showAddTransactionModal(goalId));
            return;
        }
        
        let html = '';
        for (const trans of transactions) {
            html += `
                <div class="transaction-item">
                    <div class="transaction-info">
                        <div class="transaction-amount">${formatCurrency(trans.amount)}</div>
                        <div class="transaction-date">${formatDate(trans.transaction_date)}</div>
                        ${trans.notes ? `<div class="transaction-notes">${escapeHtml(trans.notes)}</div>` : ''}
                    </div>
                    <button class="icon-btn delete-transaction-btn" 
                            data-transaction-id="${trans.saving_id}" 
                            title="${t('Supprimer', 'common.delete')}">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            `;
        }
        
        html += `<div class="add-transaction-footer"><button class="btn-primary" id="footerAddTransactionBtn" style="width:100%;">${t('Ajouter un versement', 'savings.add_transaction')}</button></div>`;
        container.innerHTML = html;
        
        document.querySelectorAll('.delete-transaction-btn').forEach(btn => {
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const transactionId = parseInt(newBtn.dataset.transactionId);
                if (!isNaN(transactionId) && transactionId > 0) {
                    confirmDeleteTransaction(transactionId);
                }
            });
        });
        
        const footerBtn = document.getElementById('footerAddTransactionBtn');
        if (footerBtn) footerBtn.addEventListener('click', () => showAddTransactionModal(goalId));
        
    } catch (error) {
        console.error('❌ Erreur loadTransactions:', error);
        container.innerHTML = `<div class="empty-state" style="color:#ef4444;">${t('Erreur', 'common.error')} : ${escapeHtml(error.message)}</div>`;
    }
}

// ==============================================================
// 9. AJOUTER/MODIFIER UN OBJECTIF
// ==============================================================
function showAddGoalModal() {
    currentGoalId = null;
    
    const titleEl = document.getElementById('goalModalTitle');
    if (titleEl) titleEl.textContent = t('Ajouter un objectif', 'savings.add_goal');
    
    document.getElementById('goal_id').value = '';
    document.getElementById('goal_name').value = '';
    document.getElementById('goal_type').value = 'voyage';
    document.getElementById('target_amount').value = '';
    document.getElementById('deadline').value = '';
    document.getElementById('goal_notes').value = '';
    
    const modal = document.getElementById('goalModal');
    if (modal) modal.classList.add('show');
}

function editGoal(goalId, btn) {
    if (!goalId || goalId <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    currentGoalId = goalId;
    
    const titleEl = document.getElementById('goalModalTitle');
    if (titleEl) titleEl.textContent = t('Modifier l\'objectif', 'savings.edit_goal');
    
    document.getElementById('goal_id').value = goalId;
    document.getElementById('goal_name').value = btn.dataset.goalName;
    document.getElementById('goal_type').value = btn.dataset.goalType;
    document.getElementById('target_amount').value = btn.dataset.target;
    document.getElementById('deadline').value = btn.dataset.deadline;
    document.getElementById('goal_notes').value = btn.dataset.notes;
    
    const modal = document.getElementById('goalModal');
    if (modal) modal.classList.add('show');
}

function closeGoalModal() {
    const modal = document.getElementById('goalModal');
    if (modal) modal.classList.remove('show');
}

async function saveGoal(event) {
    event.preventDefault();
    
    const goalId = document.getElementById('goal_id').value;
    const goal_name = document.getElementById('goal_name').value;
    const goal_type = document.getElementById('goal_type').value;
    const target_amount = parseFloat(document.getElementById('target_amount').value);
    const deadline = document.getElementById('deadline').value;
    const notes = document.getElementById('goal_notes').value;
    
    if (!goal_name || isNaN(target_amount) || target_amount <= 0 || !deadline) {
        showNotification(t('Veuillez remplir tous les champs obligatoires', 'savings.form_required'), 'error');
        return;
    }
    
    const submitBtn = document.querySelector('#goalForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Enregistrement...', 'common.saving');
    
    try {
        if (goalId) {
            await apiPut(`/savings/goals/${goalId}`, { goal_name, goal_type, target_amount, deadline, notes });
            showNotification(t('Objectif modifié avec succès', 'savings.edit_success'), 'success');
        } else {
            await apiPost('/savings/goals', { goal_name, goal_type, target_amount, deadline, notes });
            showNotification(t('Objectif créé avec succès', 'savings.add_success'), 'success');
        }
        
        closeGoalModal();
        await loadGoals();
        if (currentGoalId) await selectGoal(currentGoalId);
        
    } catch (error) {
        console.error('❌ Erreur saveGoal:', error);
        let errorMsg = error.message || t('Erreur', 'common.error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==============================================================
// 10. AJOUTER UN VERSEMENT
// ==============================================================
function showAddTransactionModal(goalId) {
    if (!goalId || goalId <= 0) {
        showNotification(t('ID objectif invalide', 'common.error'), 'error');
        return;
    }
    
    document.getElementById('transaction_goal_id').value = goalId;
    document.getElementById('transaction_amount').value = '';
    document.getElementById('transaction_date').value = new Date().toISOString().split('T')[0];
    document.getElementById('transaction_notes').value = '';
    
    const modal = document.getElementById('transactionModal');
    if (modal) modal.classList.add('show');
}

function closeTransactionModal() {
    const modal = document.getElementById('transactionModal');
    if (modal) modal.classList.remove('show');
}

async function saveTransaction(event) {
    event.preventDefault();
    
    const goalId = parseInt(document.getElementById('transaction_goal_id').value);
    const amount = parseFloat(document.getElementById('transaction_amount').value);
    const transaction_date = document.getElementById('transaction_date').value;
    const notes = document.getElementById('transaction_notes').value;
    
    if (isNaN(goalId) || goalId <= 0) {
        showNotification(t('Objectif non trouvé', 'common.error'), 'error');
        return;
    }
    
    if (isNaN(amount) || amount <= 0 || !transaction_date) {
        showNotification(t('Montant et date requis', 'savings.transaction_form_required'), 'error');
        return;
    }
    
    const submitBtn = document.querySelector('#transactionForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Enregistrement...', 'common.saving');
    
    try {
        await apiPost('/savings/transactions', { goal_id: goalId, amount, transaction_date, notes });
        showNotification(t('Versement ajouté avec succès', 'savings.transaction_add_success'), 'success');
        closeTransactionModal();
        
        if (currentGoalId) {
            await selectGoal(currentGoalId);
            await loadGoals();
        }
        
    } catch (error) {
        console.error('❌ Erreur saveTransaction:', error);
        let errorMsg = error.message || t('Erreur', 'common.error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==============================================================
// 11. UTILITAIRES (STATUT, CLASSES CSS)
// ==============================================================
function getStatusClass(status) {
    if (status === 'Atteint') return 'badge-success';
    if (status === 'En retard') return 'badge-warning';
    if (status === 'Expiré') return 'badge-danger';
    return 'badge-info';
}

function getStatusText(status) {
    if (status === 'Atteint') return '🎉 ' + t('Atteint', 'savings.status_achieved');
    if (status === 'En retard') return '⚠️ ' + t('En retard', 'savings.status_late');
    if (status === 'Expiré') return '❌ ' + t('Expiré', 'savings.status_expired');
    return '🟢 ' + t('En cours', 'savings.status_in_progress');
}

// ==============================================================
// 12. INITIALISATION DU MODULE (VERSION CORRIGÉE - ATTENTE I18N)
// ==============================================================
function initSavingsModule() {
    console.log('🚀 Initialisation du module Épargne...');
    
    // ⭐⭐⭐ ATTENDRE QUE I18N SOIT PRÊT ⭐⭐⭐
    if (typeof currentTranslations === 'undefined' || !currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.log('⏳ Traductions non encore chargées, attente de 200ms...');
        setTimeout(() => {
            console.log('🔄 Re-initialisation du module Épargne après attente...');
            initSavingsModule();
        }, 200);
        return;
    }
    
    if (!currentTranslations.common || !currentTranslations.savings) {
        console.log('⏳ Modules de traduction non encore chargés, attente...');
        setTimeout(() => {
            initSavingsModule();
        }, 200);
        return;
    }
    
    console.log('✅ Traductions chargées, poursuite de l\'initialisation du module Épargne');
    
    // Bouton "Nouvel objectif"
    const addGoalBtn = document.getElementById('addGoalBtn');
    if (addGoalBtn) {
        const newBtn = addGoalBtn.cloneNode(true);
        addGoalBtn.parentNode.replaceChild(newBtn, addGoalBtn);
        newBtn.addEventListener('click', showAddGoalModal);
    }
    
    // Bouton "Ajouter un versement" (dans l'en-tête)
    const addTransactionBtn = document.getElementById('addTransactionBtn');
    if (addTransactionBtn) {
        const newBtn = addTransactionBtn.cloneNode(true);
        addTransactionBtn.parentNode.replaceChild(newBtn, addTransactionBtn);
        newBtn.addEventListener('click', () => {
            if (currentGoalId) {
                showAddTransactionModal(currentGoalId);
            } else {
                showNotification(t('Sélectionnez un objectif d\'abord', 'savings.select_goal_first'), 'info');
            }
        });
    }
    
    // Fermeture des modals
    const closeGoalModalBtn = document.getElementById('closeGoalModalBtn');
    const cancelGoalModalBtn = document.getElementById('cancelGoalModalBtn');
    const closeTransactionModalBtn = document.getElementById('closeTransactionModalBtn');
    const cancelTransactionModalBtn = document.getElementById('cancelTransactionModalBtn');
    const closeDeleteModalBtn = document.getElementById('closeDeleteModalBtn');
    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    
    if (closeGoalModalBtn) {
        const newBtn = closeGoalModalBtn.cloneNode(true);
        closeGoalModalBtn.parentNode.replaceChild(newBtn, closeGoalModalBtn);
        newBtn.addEventListener('click', closeGoalModal);
    }
    if (cancelGoalModalBtn) {
        const newBtn = cancelGoalModalBtn.cloneNode(true);
        cancelGoalModalBtn.parentNode.replaceChild(newBtn, cancelGoalModalBtn);
        newBtn.addEventListener('click', closeGoalModal);
    }
    if (closeTransactionModalBtn) {
        const newBtn = closeTransactionModalBtn.cloneNode(true);
        closeTransactionModalBtn.parentNode.replaceChild(newBtn, closeTransactionModalBtn);
        newBtn.addEventListener('click', closeTransactionModal);
    }
    if (cancelTransactionModalBtn) {
        const newBtn = cancelTransactionModalBtn.cloneNode(true);
        cancelTransactionModalBtn.parentNode.replaceChild(newBtn, cancelTransactionModalBtn);
        newBtn.addEventListener('click', closeTransactionModal);
    }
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
    
    // Soumission des formulaires
    const goalForm = document.getElementById('goalForm');
    const transactionForm = document.getElementById('transactionForm');
    
    if (goalForm) {
        const newForm = goalForm.cloneNode(true);
        goalForm.parentNode.replaceChild(newForm, goalForm);
        newForm.addEventListener('submit', saveGoal);
    }
    if (transactionForm) {
        const newForm = transactionForm.cloneNode(true);
        transactionForm.parentNode.replaceChild(newForm, transactionForm);
        newForm.addEventListener('submit', saveTransaction);
    }
    
    // Charger les objectifs au démarrage
    loadGoals();
    
    console.log('✅ Module Épargne initialisé avec succès');
}

// ==============================================================
// 13. EXPOSER LES FONCTIONS (RENDRES DISPONIBLES GLOBALEMENT)
// ==============================================================
window.confirmDeleteGoal = confirmDeleteGoal;
window.confirmDeleteTransaction = confirmDeleteTransaction;
window.initSavingsModule = initSavingsModule;
window.executeDelete = executeDelete;
window.t = t;

// ==============================================================
// 14. DÉMARRAGE AUTOMATIQUE
// ==============================================================
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('goalsList')) {
        setTimeout(() => {
            initSavingsModule();
        }, 100);
    }
});

// ===================================================================
// FIN DE savings.js
// ===================================================================