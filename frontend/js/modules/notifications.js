// ===================================================================
// notifications.js - Gestion des notifications (frontend)
// AUTEUR : Quick Agur
// DATE : 2026-05-29
// VERSION : 1.0
// ===================================================================
// BUT : Gérer l'affichage des notifications, le marquage comme lu,
//       la suppression, et la pagination.
// ===================================================================
// EXPLICATION POUR DÉBUTANT (dans 2 ans) :
//
//   QU'EST-CE QUE CE FICHIER ?
//     C'est le "cerveau" de la page des notifications.
//     Il dialogue avec l'API backend pour :
//       - Récupérer les notifications
//       - Marquer une notification comme lue
//       - Marquer toutes les notifications comme lues
//       - Supprimer une notification
//       - Supprimer toutes les notifications lues
//
//   COMMENT ÇA MARCHE ?
//     1. La page se charge → on appelle loadNotifications()
//     2. On récupère les notifications depuis l'API
//     3. On les affiche dans la liste
//     4. L'utilisateur clique sur un bouton → on appelle l'API correspondante
//
// ===================================================================
// SÉCURITÉ DANS CE FICHIER :
//   1. escapeHtml() - Protège contre les injections XSS
//   2. Désactivation des boutons pendant les actions (anti-double clic)
//   3. Validation des IDs avant envoi
//   4. Gestion des erreurs avec notifications
//   5. Token JWT ajouté automatiquement par client.js
// ===================================================================

// ==============================================================
// 1. VARIABLES GLOBALES
// ==============================================================
let currentPage = 1;      // Page actuelle
let totalPages = 1;       // Nombre total de pages
let totalNotifications = 0; // Nombre total de notifications
let perPage = 20;         // Notifications par page

// ==============================================================
// 2. FONCTION DE TRADUCTION (i18n)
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
// 3. PROTECTION XSS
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
// 5. FORMATER L'ÂGE D'UNE NOTIFICATION (IL Y A X MINUTES)
// ==============================================================
function formatAge(ageMinutes) {
    if (ageMinutes === undefined || ageMinutes === null) return '';
    
    if (ageMinutes < 1) {
        return t('À l\'instant', 'notifications.just_now');
    } else if (ageMinutes < 60) {
        return `${ageMinutes} ${t('minutes', 'notifications.minutes_ago')}`;
    } else if (ageMinutes < 1440) {
        const hours = Math.floor(ageMinutes / 60);
        return `${hours} ${t('heures', 'notifications.hours_ago')}`;
    } else {
        const days = Math.floor(ageMinutes / 1440);
        return `${days} ${t('jours', 'notifications.days_ago')}`;
    }
}

// ==============================================================
// 6. RÉCUPÉRER L'ICÔNE SELON LE TYPE D'ALERTE
// ==============================================================
function getAlertIcon(alertType) {
    switch (alertType) {
        case 'budget_warning':
            return '<i class="fas fa-exclamation-triangle" style="color: #f59e0b;"></i>';
        case 'goal_achieved':
            return '<i class="fas fa-trophy" style="color: #00c853;"></i>';
        case 'savings_reminder':
            return '<i class="fas fa-bell" style="color: #3b82f6;"></i>';
        case 'investment_maturity':
            return '<i class="fas fa-chart-line" style="color: #8b5cf6;"></i>';
        case 'anomaly':
            return '<i class="fas fa-shield-alt" style="color: #ef4444;"></i>';
        default:
            return '<i class="fas fa-info-circle" style="color: #6c757d;"></i>';
    }
}

// ==============================================================
// 7. CHARGER LES NOTIFICATIONS
// ==============================================================
async function loadNotifications(page = 1) {
    const container = document.getElementById('notificationsList');
    if (!container) return;
    
    // Afficher le chargement
    container.innerHTML = `
        <div class="empty-state">
            <i class="fas fa-spinner fa-spin"></i>
            <span data-i18n="common.loading">Chargement...</span>
        </div>
    `;
    
    try {
        // Appel API pour récupérer les notifications
        const response = await apiGet(`/notifications?page=${page}&per_page=${perPage}&include_read=true`);
        
        if (!response || !response.notifications) {
            throw new Error('Réponse API invalide');
        }
        
        const notifications = response.notifications;
        totalNotifications = response.total || 0;
        totalPages = response.pages || 1;
        currentPage = page;
        
        // Mettre à jour le badge des non lues
        const unreadBadge = document.getElementById('unreadBadge');
        if (unreadBadge) {
            unreadBadge.textContent = response.unread_count || 0;
        }
        
        // Si aucune notification
        if (notifications.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-bell-slash"></i>
                    <p>${t('Aucune notification', 'notifications.no_notifications')}</p>
                </div>
            `;
            document.getElementById('pagination').innerHTML = '';
            return;
        }
        
        // Générer le HTML des notifications
        let html = '';
        for (const notif of notifications) {
            const unreadClass = !notif.is_read ? 'unread' : '';
            const icon = getAlertIcon(notif.alert_type);
            const ageText = formatAge(notif.age_minutes);
            
            html += `
                <div class="notification-item ${unreadClass}" data-id="${notif.alert_id}">
                    <div class="notification-content">
                        <div class="notification-message">
                            ${icon} ${escapeHtml(notif.message)}
                        </div>
                        <div class="notification-meta">
                            <span><i class="far fa-clock"></i> ${ageText}</span>
                            <span><i class="far fa-calendar-alt"></i> ${formatDate(notif.created_at)}</span>
                        </div>
                    </div>
                    <div class="notification-actions">
                        ${!notif.is_read ? `
                            <button class="icon-btn read" onclick="markAsRead(${notif.alert_id})" title="${t('Marquer comme lu', 'notifications.mark_as_read')}">
                                <i class="fas fa-check-circle"></i>
                            </button>
                        ` : ''}
                        <button class="icon-btn delete" onclick="deleteNotification(${notif.alert_id})" title="${t('Supprimer', 'common.delete')}">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </div>
            `;
        }
        
        container.innerHTML = html;
        
        // Mettre à jour la pagination
        updatePagination();
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des notifications:', error);
        container.innerHTML = `
            <div class="empty-state" style="color: var(--danger);">
                <i class="fas fa-exclamation-circle"></i>
                <p>${escapeHtml(error.message)}</p>
            </div>
        `;
    }
}

// ==============================================================
// 8. METTRE À JOUR LA PAGINATION
// ==============================================================
function updatePagination() {
    const paginationContainer = document.getElementById('pagination');
    if (!paginationContainer) return;
    
    if (totalPages <= 1) {
        paginationContainer.innerHTML = '';
        return;
    }
    
    let html = '';
    
    // Bouton Précédent
    html += `
        <button class="page-btn" onclick="changePage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
            <i class="fas fa-chevron-left"></i> ${t('Précédent', 'common.previous')}
        </button>
    `;
    
    // Numéros de pages
    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        html += `
            <button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="changePage(${i})">
                ${i}
            </button>
        `;
    }
    
    // Bouton Suivant
    html += `
        <button class="page-btn" onclick="changePage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
            ${t('Suivant', 'common.next')} <i class="fas fa-chevron-right"></i>
        </button>
    `;
    
    paginationContainer.innerHTML = html;
}

// ==============================================================
// 9. CHANGER DE PAGE
// ==============================================================
function changePage(page) {
    if (page < 1 || page > totalPages) return;
    loadNotifications(page);
}

// ==============================================================
// 10. MARQUER UNE NOTIFICATION COMME LUE
// ==============================================================
window.markAsRead = async function(notificationId) {
    if (!notificationId || notificationId <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    // Désactiver le bouton pendant l'opération (anti-double clic)
    const btn = document.querySelector(`.notification-item[data-id="${notificationId}"] .icon-btn.read`);
    if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
    }
    
    try {
        await apiPut(`/notifications/${notificationId}/read`, {});
        
        // Recharger la page actuelle
        await loadNotifications(currentPage);
        
        // Mettre à jour le badge
        const unreadBadge = document.getElementById('unreadBadge');
        if (unreadBadge) {
            const currentCount = parseInt(unreadBadge.textContent) || 0;
            unreadBadge.textContent = Math.max(0, currentCount - 1);
        }
        
        showNotification(t('Notification marquée comme lue', 'notifications.marked_read'), 'success');
        
    } catch (error) {
        console.error('❌ Erreur:', error);
        showNotification(error.message || t('Erreur', 'common.error'), 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.style.opacity = '1';
        }
    }
};

// ==============================================================
// 11. MARQUER TOUTES LES NOTIFICATIONS COMME LUES
// ==============================================================
async function markAllAsRead() {
    const btn = document.getElementById('markAllReadBtn');
    const originalText = btn.innerHTML;
    
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Chargement...', 'common.loading');
    
    try {
        await apiPut('/notifications/read-all', {});
        
        await loadNotifications(currentPage);
        
        // Mettre à jour le badge
        const unreadBadge = document.getElementById('unreadBadge');
        if (unreadBadge) {
            unreadBadge.textContent = '0';
        }
        
        showNotification(t('Toutes les notifications ont été marquées comme lues', 'notifications.all_marked_read'), 'success');
        
    } catch (error) {
        console.error('❌ Erreur:', error);
        showNotification(error.message || t('Erreur', 'common.error'), 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

// ==============================================================
// 12. SUPPRIMER UNE NOTIFICATION
// ==============================================================
window.deleteNotification = async function(notificationId) {
    if (!notificationId || notificationId <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    // Confirmation avant suppression
    if (!confirm(t('Êtes-vous sûr de vouloir supprimer cette notification ?', 'notifications.confirm_delete'))) {
        return;
    }
    
    // Désactiver le bouton pendant l'opération
    const btn = document.querySelector(`.notification-item[data-id="${notificationId}"] .icon-btn.delete`);
    if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
    }
    
    try {
        await apiDelete(`/notifications/${notificationId}`);
        
        await loadNotifications(currentPage);
        
        showNotification(t('Notification supprimée avec succès', 'notifications.deleted'), 'success');
        
    } catch (error) {
        console.error('❌ Erreur:', error);
        showNotification(error.message || t('Erreur', 'common.error'), 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.style.opacity = '1';
        }
    }
};

// ==============================================================
// 13. SUPPRIMER TOUTES LES NOTIFICATIONS LUES
// ==============================================================
async function deleteAllRead() {
    const btn = document.getElementById('deleteAllReadBtn');
    const originalText = btn.innerHTML;
    
    // Confirmation avant suppression
    if (!confirm(t('Êtes-vous sûr de vouloir supprimer toutes les notifications lues ?', 'notifications.confirm_delete_all_read'))) {
        return;
    }
    
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Chargement...', 'common.loading');
    
    try {
        await apiDelete('/notifications/read-all');
        
        await loadNotifications(currentPage);
        
        showNotification(t('Notifications lues supprimées avec succès', 'notifications.all_read_deleted'), 'success');
        
    } catch (error) {
        console.error('❌ Erreur:', error);
        showNotification(error.message || t('Erreur', 'common.error'), 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

// ==============================================================
// 14. INITIALISATION DU MODULE
// ==============================================================
function initNotificationsModule() {
    console.log('🚀 Initialisation du module Notifications...');
    
    // Attendre que les traductions soient chargées
    if (typeof currentTranslations === 'undefined' || !currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.log('⏳ Traductions non encore chargées, attente de 200ms...');
        setTimeout(() => {
            initNotificationsModule();
        }, 200);
        return;
    }
    
    // Attacher les événements
    const markAllReadBtn = document.getElementById('markAllReadBtn');
    const deleteAllReadBtn = document.getElementById('deleteAllReadBtn');
    
    if (markAllReadBtn) {
        const newBtn = markAllReadBtn.cloneNode(true);
        markAllReadBtn.parentNode.replaceChild(newBtn, markAllReadBtn);
        newBtn.addEventListener('click', markAllAsRead);
    }
    
    if (deleteAllReadBtn) {
        const newBtn = deleteAllReadBtn.cloneNode(true);
        deleteAllReadBtn.parentNode.replaceChild(newBtn, deleteAllReadBtn);
        newBtn.addEventListener('click', deleteAllRead);
    }
    
    // Charger les notifications
    loadNotifications(1);
    
    console.log('✅ Module Notifications initialisé avec succès');
}

// ==============================================================
// 15. EXPOSER LES FONCTIONS
// ==============================================================
window.initNotificationsModule = initNotificationsModule;
window.changePage = changePage;
window.markAsRead = markAsRead;
window.deleteNotification = deleteNotification;
window.markAllAsRead = markAllAsRead;
window.deleteAllRead = deleteAllRead;

// ==============================================================
// 16. DÉMARRAGE AUTOMATIQUE
// ==============================================================
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('notificationsList')) {
        setTimeout(() => {
            initNotificationsModule();
        }, 100);
    }
});

// ===================================================================
// FIN DE notifications.js
// ===================================================================