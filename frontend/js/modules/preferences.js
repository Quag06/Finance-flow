// ===================================================================
// preferences.js - Gestion des préférences utilisateur
// AUTEUR : Quick Agur
// DATE : 2026-05-22
// VERSION : 5.1 (sécurisée et commentée)
// ===================================================================
// BUT : Gérer le chargement et la sauvegarde des préférences :
//       - Langue (fr, en, es, ar, zh, ru)
//       - Thème (clair, sombre, système)
//       - Devise (EUR, USD, GBP, BIF, etc.)
// ===================================================================
// MESURES DE SECURITE DANS CE FICHIER :
//   1. LISTES BLANCHES : seules les valeurs autorisées sont acceptées
//   2. Validation avant tout envoi à l'API
//   3. Utilisation de apiPut() qui gère le token JWT
//   4. Pas d'innerHTML avec des données utilisateur
//   5. Fallback systématique en cas d'erreur
//   6. Désactivation du bouton pendant l'envoi (anti-double soumission)
// ===================================================================

// --------------------------------------------------------------
// 1. LISTES BLANCHES (SECURITE ESSENTIELLE)
// --------------------------------------------------------------
// Ces listes contiennent les SEULES valeurs autorisées.
// Si l'utilisateur (ou un script malveillant) tente d'envoyer
// une valeur qui n'est pas dans la liste, la requête est refusée.
// Cela protège contre les injections et les valeurs inattendues.
// --------------------------------------------------------------
const VALID_LANGUAGES = ['fr', 'en', 'es', 'ar', 'zh', 'ru'];
const VALID_THEMES = ['light', 'dark', 'system'];
const VALID_CURRENCIES = ['EUR', 'USD', 'GBP', 'JPY', 'CHF', 'CAD', 'BIF'];

// --------------------------------------------------------------
// 2. APPLIQUER LE THEME (avec gestion du mode système)
// --------------------------------------------------------------
function applyTheme(theme) {
    // Cas particulier : thème = 'system' (suivre les préférences de l'OS)
    if (theme === 'system') {
        const isDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
        theme = isDarkMode ? 'dark' : 'light';
    }
    
    // Appliquer la classe CSS correspondante
    if (theme === 'dark') {
        document.body.classList.add('dark-mode');
    } else {
        document.body.classList.remove('dark-mode');
    }
    
    // Sauvegarder dans localStorage pour persistance entre les pages
    // (pas de donnée sensible, acceptable en localStorage)
    localStorage.setItem('theme', theme);
}

// --------------------------------------------------------------
// 3. CHARGER LES PREFERENCES DEPUIS L'API
// --------------------------------------------------------------
async function loadPreferences() {
    try {
        // Appel API sécurisé (token JWT ajouté automatiquement par client.js)
        const preferences = await apiGet('/preferences');
        
        if (!preferences) return;
        
        // --- Langue ---
        const languageSelect = document.getElementById('language');
        if (languageSelect && preferences.language) {
            // Vérifier que la valeur est dans la liste blanche (sécurité)
            if (VALID_LANGUAGES.includes(preferences.language)) {
                languageSelect.value = preferences.language;
            }
        }
        
        // --- Thème ---
        const themeSelect = document.getElementById('theme');
        if (themeSelect && preferences.theme) {
            if (VALID_THEMES.includes(preferences.theme)) {
                themeSelect.value = preferences.theme;
                applyTheme(preferences.theme);
            }
        }
        
        // --- Devise ---
        const currencySelect = document.getElementById('currency');
        if (currencySelect && preferences.currency) {
            if (VALID_CURRENCIES.includes(preferences.currency)) {
                currencySelect.value = preferences.currency;
                
                // Mettre à jour localStorage pour synchronisation entre onglets
                localStorage.setItem('currency', preferences.currency);
                
                // Mettre à jour le formateur de devise (formatters.js)
                if (typeof window.setCurrency === 'function') {
                    window.setCurrency(preferences.currency);
                }
            }
        }
        
        // --- Notifications (optionnel, pour V3) ---
        const emailNotifications = document.getElementById('email_notifications');
        const pushNotifications = document.getElementById('push_notifications');
        
        if (emailNotifications && preferences.email_notifications !== undefined) {
            emailNotifications.checked = preferences.email_notifications;
        }
        if (pushNotifications && preferences.push_notifications !== undefined) {
            pushNotifications.checked = preferences.push_notifications;
        }
        
        return preferences;
        
    } catch (error) {
        // Ne pas afficher d'erreur à l'utilisateur pour le chargement initial
        // car cela pourrait arriver si le serveur est lent
        console.error('Erreur lors du chargement des préférences:', error);
        return null;
    }
}

// --------------------------------------------------------------
// 4. SAUVEGARDER LES PREFERENCES (avec validation stricte)
// --------------------------------------------------------------
async function savePreferences(event) {
    // Empêcher le rechargement de la page (comportement par défaut des formulaires)
    event.preventDefault();
    
    // Récupérer les valeurs du formulaire
    const language = document.getElementById('language').value;
    const theme = document.getElementById('theme').value;
    const currency = document.getElementById('currency').value;
    const emailNotifications = document.getElementById('email_notifications')?.checked || false;
    const pushNotifications = document.getElementById('push_notifications')?.checked || false;
    
    // ----------------------------------------------------------
    // VALIDATION AVEC LISTES BLANCHES (SECURITE CRITIQUE)
    // ----------------------------------------------------------
    if (!VALID_LANGUAGES.includes(language)) {
        showPreferencesMessage('Langue invalide', 'error');
        return;
    }
    if (!VALID_THEMES.includes(theme)) {
        showPreferencesMessage('Thème invalide', 'error');
        return;
    }
    if (!VALID_CURRENCIES.includes(currency)) {
        showPreferencesMessage('Devise invalide', 'error');
        return;
    }
    
    // ----------------------------------------------------------
    // CONSTRUCTION DE L'OBJET DE MISE A JOUR
    // On n'envoie que les champs qui ont vraiment changé
    // pour économiser la bande passante et éviter les mises à jour inutiles
    // ----------------------------------------------------------
    const updateData = {};
    const currentLanguage = document.getElementById('language').defaultValue;
    const currentTheme = document.getElementById('theme').defaultValue;
    const currentCurrency = document.getElementById('currency').defaultValue;
    
    if (language !== currentLanguage) updateData.language = language;
    if (theme !== currentTheme) updateData.theme = theme;
    if (currency !== currentCurrency) updateData.currency = currency;
    
    updateData.email_notifications = emailNotifications;
    updateData.push_notifications = pushNotifications;
    
    // Si rien n'a changé, on ne fait pas d'appel API inutile
    if (Object.keys(updateData).length === 0) {
        showPreferencesMessage('Aucune modification détectee', 'info');
        return;
    }
    
    // ----------------------------------------------------------
    // DESACTIVER LE BOUTON PENDANT L'ENVOI
    // Évite les doubles soumissions (sécurité + UX)
    // ----------------------------------------------------------
    const submitButton = document.querySelector('#preferencesForm button[type="submit"]');
    const originalButtonText = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enregistrement...';
    
    try {
        // Envoi à l'API (le token est ajouté automatiquement par client.js)
        await apiPut('/preferences', updateData);
        
        // ------------------------------------------------------
        // METTRE A JOUR L'INTERFACE LOCALE
        // ------------------------------------------------------
        
        // Mettre à jour les valeurs par défaut du formulaire
        document.getElementById('language').defaultValue = language;
        document.getElementById('theme').defaultValue = theme;
        document.getElementById('currency').defaultValue = currency;
        
        // Appliquer le thème immédiatement
        applyTheme(theme);
        
        // Mettre à jour la devise dans formatters.js
        localStorage.setItem('currency', currency);
        if (typeof window.setCurrency === 'function') {
            window.setCurrency(currency);
        }
        
        // Sauvegarder la langue pour i18n
        localStorage.setItem('language', language);
        
        // ------------------------------------------------------
        // CHANGER LA LANGUE SI NECESSAIRE
        // ------------------------------------------------------
        if (updateData.language && typeof changeLanguage === 'function') {
            await changeLanguage(updateData.language);
        }
        
        showPreferencesMessage('Préférences enregistrées avec succès', 'success');
        
        // Recharger la page pour appliquer tous les changements
        // Un délai de 500ms permet à l'utilisateur de voir le message de succès
        setTimeout(() => {
            location.reload();
        }, 500);
        
    } catch (error) {
        console.error('Erreur lors de la sauvegarde:', error);
        // Afficher un message d'erreur compréhensible pour l'utilisateur
        showPreferencesMessage(error.message || 'Erreur lors de la sauvegarde', 'error');
        
    } finally {
        // Réactiver le bouton (quoi qu'il arrive)
        submitButton.disabled = false;
        submitButton.innerHTML = originalButtonText;
        
        // Cacher le message après 3 secondes
        setTimeout(() => {
            const messageDiv = document.getElementById('preferencesMessage');
            if (messageDiv) messageDiv.classList.remove('show');
        }, 3000);
    }
}

// --------------------------------------------------------------
// 5. RAFRAICHIR LES MONTANTS APRES CHANGEMENT DE DEVISE
// --------------------------------------------------------------
// Cette fonction recharge les données de la page courante
// pour que tous les montants soient reformatés avec la nouvelle devise.
// --------------------------------------------------------------
async function refreshCurrencyOnPage() {
    const currentPath = window.location.pathname;
    
    try {
        if (currentPath.includes('index.html') || currentPath === '/' || currentPath === '') {
            if (typeof window.loadDashboard === 'function') await window.loadDashboard();
            if (typeof window.loadCharts === 'function') await window.loadCharts();
            if (typeof window.loadSavingsGoals === 'function') await window.loadSavingsGoals();
            if (typeof window.loadRecentTransactions === 'function') await window.loadRecentTransactions();
        } else if (currentPath.includes('expenses.html')) {
            if (typeof window.loadExpenses === 'function') await window.loadExpenses();
        } else if (currentPath.includes('income.html')) {
            if (typeof window.loadIncome === 'function') await window.loadIncome();
        } else if (currentPath.includes('savings.html')) {
            if (typeof window.loadGoals === 'function') await window.loadGoals();
            if (window.currentGoalId && typeof window.loadTransactions === 'function') {
                await window.loadTransactions(window.currentGoalId);
            }
        }
    } catch (error) {
        // Ne pas bloquer l'interface si une fonction de rechargement échoue
        console.error('Erreur lors du rafraîchissement des montants:', error);
    }
}

// --------------------------------------------------------------
// 6. AFFICHER UN MESSAGE DANS LE FORMULAIRE
// --------------------------------------------------------------
function showPreferencesMessage(message, type) {
    const messageDiv = document.getElementById('preferencesMessage');
    if (!messageDiv) return;
    
    // Utiliser textContent pour éviter les injections XSS
    messageDiv.textContent = message;
    messageDiv.className = `message ${type}`;
    messageDiv.classList.add('show');
}

// --------------------------------------------------------------
// 7. AFFICHER UNE NOTIFICATION TEMPORAIRE (TOAST)
// --------------------------------------------------------------
function showNotification(message, type) {
    // Créer l'élément toast dynamiquement
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Utiliser innerHTML avec une icône sécurisée (pas de donnée utilisateur)
    toast.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> ${message}`;
    document.body.appendChild(toast);
    
    // Supprimer le toast après 3 secondes
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// --------------------------------------------------------------
// 8. INITIALISATION DU MODULE
// --------------------------------------------------------------
function initPreferencesModule() {
    const preferencesForm = document.getElementById('preferencesForm');
    if (preferencesForm) {
        // Supprimer les anciens écouteurs pour éviter les doublons
        const newForm = preferencesForm.cloneNode(true);
        preferencesForm.parentNode.replaceChild(newForm, preferencesForm);
        newForm.addEventListener('submit', savePreferences);
    }
    
    // Charger les préférences
    loadPreferences();
    
    // Écouter les changements de thème système (si l'utilisateur change en cours de navigation)
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        const themeSelect = document.getElementById('theme');
        if (themeSelect && themeSelect.value === 'system') {
            applyTheme('system');
        }
    });
}

// --------------------------------------------------------------
// 9. EXPORTATION DES FONCTIONS
// --------------------------------------------------------------
window.initPreferencesModule = initPreferencesModule;
window.refreshCurrencyOnPage = refreshCurrencyOnPage;

// --------------------------------------------------------------
// 10. DEMARRAGE AUTOMATIQUE
// --------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('preferencesForm')) {
        initPreferencesModule();
    }
});

// ===================================================================
// FIN DE preferences.js
// ===================================================================