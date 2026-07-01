// ===================================================================
// app.js - Point d'entrée principal de l'application
// AUTEUR : Quick Agur
// DATE : 2026-05-22
// VERSION : 5.1 (sécurisée et commentée)
// ===================================================================
// BUT : Initialiser l'application quand la page est chargée.
//       Vérifier l'authentification, charger la devise et la langue.
// ===================================================================
// MESURES DE SECURITE DANS CE FICHIER :
//   1. Vérification systématique du token JWT avant toute action
//   2. Redirection automatique vers login si token invalide
//   3. Écouteur storage pour synchronisation sécurisée entre onglets
//   4. Vérification de l'existence des fonctions avant appel
//   5. Pas d'évaluation dynamique de code (eval, Function, etc.)
// ===================================================================

// --------------------------------------------------------------
// 1. DETERMINER LA PAGE COURANTE
// --------------------------------------------------------------
// Cette fonction analyse l'URL pour savoir sur quelle page on se trouve.
// Retourne une chaîne : 'login', 'register', 'dashboard', etc.
// Utile pour savoir quel module charger.
// --------------------------------------------------------------
function getCurrentPage() {
    const path = window.location.pathname;
    
    if (path.includes('login.html')) return 'login';
    if (path.includes('register.html')) return 'register';
    if (path.includes('index.html')) return 'dashboard';
    if (path.includes('expenses.html')) return 'expenses';
    if (path.includes('income.html')) return 'income';
    if (path.includes('savings.html')) return 'savings';
    if (path.includes('profile.html')) return 'profile';
    
    return 'unknown';
}

// --------------------------------------------------------------
// 2. SYNCHRONISATION DE LA DEVISEE ENTRE ONGLETS (SECURISEE)
// --------------------------------------------------------------
// L'événement 'storage' est déclenché quand localStorage est modifié
// dans un autre onglet/fenêtre du même navigateur.
// Cela permet de rafraîchir automatiquement la page courante
// quand l'utilisateur change de devise ailleurs.
//
// SECURITE : on vérifie que 'setCurrency' existe avant de l'appeler.
// --------------------------------------------------------------
window.addEventListener('storage', (event) => {
    // Ne réagir qu'aux changements de la devise
    if (event.key === 'currency' && event.newValue && event.newValue !== event.oldValue) {
        // Vérifier que la fonction setCurrency est disponible
        if (typeof setCurrency === 'function') {
            setCurrency(event.newValue);
        }
        // Recharger la page pour appliquer la nouvelle devise
        // Le paramètre 'true' force un rechargement depuis le serveur (pas de cache)
        location.reload(true);
    }
});

// --------------------------------------------------------------
// 3. INITIALISATION PRINCIPALE (APRES CHARGEMENT DU DOM)
// --------------------------------------------------------------
// Cette fonction est exécutée automatiquement quand le HTML est chargé.
// Elle ne s'exécute qu'UNE SEULE fois par page.
// --------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
    const currentPage = getCurrentPage();
    
    // ----------------------------------------------------------
    // PAGES PUBLIQUES : aucune vérification d'authentification
    // Les pages login et register sont accessibles sans token
    // ----------------------------------------------------------
    if (currentPage === 'login' || currentPage === 'register') {
        return;  // Sortie anticipée, pas besoin de charger les préférences
    }
    
    // ----------------------------------------------------------
    // PAGES PROTEGEES : vérification du token JWT
    // checkAuth() est définie dans auth.js
    // Elle vérifie la validité du token et redirige si nécessaire
    // ----------------------------------------------------------
    const isAuthenticated = await checkAuth();
    if (!isAuthenticated) {
        return;  // checkAuth() a déjà redirigé vers login.html
    }
    
    // ----------------------------------------------------------
    // INITIALISATION DE LA DEVISEE (avec fallback sécurisé)
    // Ordre : localStorage -> API -> EUR
    // ----------------------------------------------------------
    if (typeof initializeCurrency === 'function') {
        await initializeCurrency();
    } else {
        // Fallback si la fonction n'existe pas (cas de maintenance)
        console.warn('initializeCurrency non disponible');
        if (typeof setCurrency === 'function') {
            setCurrency('EUR');
        }
    }
    
    // ----------------------------------------------------------
    // INITIALISATION DE LA LANGUE (avec fallback sécurisé)
    // Ordre : localStorage -> API -> fr
    // ----------------------------------------------------------
    if (typeof initializeLanguage === 'function') {
        await initializeLanguage();
    } else {
        // Fallback silencieux : pas d'erreur bloquante
        console.warn('initializeLanguage non disponible');
    }
    
    // ----------------------------------------------------------
    // ATTACHER LE BOUTON DE DECONNEXION (s'il existe)
    // ----------------------------------------------------------
    const logoutButton = document.getElementById('logoutBtn');
    if (logoutButton) {
        // Supprimer les anciens écouteurs pour éviter les doublons
        // (mesure de sécurité contre les fuites mémoire)
        const newButton = logoutButton.cloneNode(true);
        logoutButton.parentNode.replaceChild(newButton, logoutButton);
        newButton.addEventListener('click', logout);
    }
    
    // ----------------------------------------------------------
    // CHARGER LE MODULE CORRESPONDANT A LA PAGE
    // Chaque module a sa propre fonction d'initialisation
    // On vérifie que la fonction existe avant de l'appeler
    // ----------------------------------------------------------
    switch (currentPage) {
        case 'dashboard':
            if (typeof initDashboard === 'function') await initDashboard();
            break;
        case 'expenses':
            if (typeof initExpensesModule === 'function') await initExpensesModule();
            break;
        case 'income':
            if (typeof initIncomeModule === 'function') await initIncomeModule();
            break;
        case 'savings':
            if (typeof initSavingsModule === 'function') await initSavingsModule();
            break;
        case 'profile':
            if (typeof initProfileModule === 'function') await initProfileModule();
            break;
        default:
            console.log('Page non reconnue :', currentPage);
    }
});

// ===================================================================
// FIN DE app.js
// ===================================================================