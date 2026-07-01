// ===================================================================
// formatters.js - Formatage dates, devises, pourcentages
// AUTEUR : Quick Agur
// DATE : 2026-05-22
// VERSION : 4.0 (avec initializeCurrency() ajoutée)
// ===================================================================
// BUT : Fournir des fonctions de formatage pour l'affichage.
//       Les montants sont formatés avec la devise de l'utilisateur.
//       La devise est lue depuis localStorage (pas d'appel API systématique)
// ===================================================================
// EXPLICATION POUR DÉBUTANT (dans 2 ans) :
//   - localStorage est un espace de stockage persistant dans le navigateur
//   - On y stocke la devise une seule fois, après l'avoir récupérée depuis l'API
//   - Toutes les pages lisent cette même valeur → synchronisation automatique
//   - initializeCurrency() est la fonction principale appelée au démarrage
// ===================================================================
// SÉCURITÉ :
//   - Validation des codes devise (liste blanche)
//   - Fallback systématique vers EUR
//   - Pas d'évaluation dynamique de code
// ===================================================================

// ==============================================================
// 1. CONFIGURATION DES SYMBOLES PAR DEVISE
// ==============================================================
// Table de correspondance entre les codes ISO 4217 et les symboles
// affichables. On ajoute un espace insécable entre le montant et le symbole
// pour un rendu propre.
// ==============================================================
const CURRENCY_SYMBOLS = {
    'EUR': '€',      // Euro
    'USD': '$',      // Dollar américain
    'GBP': '£',      // Livre sterling
    'JPY': '¥',      // Yen japonais
    'CHF': 'CHF',    // Franc suisse
    'CAD': 'CAD$',   // Dollar canadien
    'BIF': 'FBu'     // Franc burundais
};

// Devise et symbole courants (valeurs par défaut)
let currentCurrency = 'EUR';
let currentSymbol = '€';

// ==============================================================
// 2. FONCTIONS DE GESTION DE LA DEVISE
// ==============================================================

/**
 * Met à jour la devise courante et la sauvegarde dans localStorage.
 * @param {string} currencyCode - Code ISO de la devise (ex: 'EUR', 'USD')
 */
function setCurrency(currencyCode) {
    // Vérifier que le code devise est valide (liste blanche)
    if (!currencyCode || !CURRENCY_SYMBOLS[currencyCode]) {
        // Fallback : Euro par défaut
        currentCurrency = 'EUR';
        currentSymbol = '€';
        localStorage.setItem('currency', 'EUR');
        console.log('💱 Devise réinitialisée à EUR (code invalide)');
        return;
    }
    
    // Mettre à jour les variables globales
    currentCurrency = currencyCode;
    currentSymbol = CURRENCY_SYMBOLS[currencyCode];
    
    // Sauvegarder dans localStorage pour les autres pages
    localStorage.setItem('currency', currencyCode);
    console.log(`💱 Devise mise à jour : ${currencyCode} (${currentSymbol})`);
}

/**
 * Tente de charger la devise depuis localStorage.
 * @returns {boolean} - true si une devise a été trouvée, false sinon
 */
function loadCurrencyFromLocalStorage() {
    const savedCurrency = localStorage.getItem('currency');
    
    // Vérifier que la devise stockée est valide
    if (savedCurrency && CURRENCY_SYMBOLS[savedCurrency]) {
        currentCurrency = savedCurrency;
        currentSymbol = CURRENCY_SYMBOLS[savedCurrency];
        console.log(`💱 Devise chargée depuis localStorage : ${savedCurrency}`);
        return true;
    }
    
    console.log('💱 Aucune devise valide dans localStorage');
    return false;
}

/**
 * ⭐ FONCTION PRINCIPALE ⭐
 * Initialise la devise de l'application.
 * Ordre de priorité : localStorage → API → EUR par défaut
 * Cette fonction est appelée par app.js après l'authentification.
 */
async function initializeCurrency() {
    console.log('🔄 Initialisation de la devise...');
    
    // ÉTAPE 1 : Essayer localStorage (rapide, pas de réseau)
    if (loadCurrencyFromLocalStorage()) {
        console.log('✅ Devise initialisée depuis localStorage');
        return;
    }
    
    // ÉTAPE 2 : Fallback : appel API (une seule fois)
    try {
        // Vérifier que apiGet est disponible (pas sur toutes les pages)
        if (typeof apiGet !== 'undefined') {
            const prefs = await apiGet('/preferences');
            if (prefs && prefs.currency && CURRENCY_SYMBOLS[prefs.currency]) {
                setCurrency(prefs.currency);
                console.log(`✅ Devise initialisée depuis API : ${prefs.currency}`);
                return;
            }
        } else {
            console.warn('apiGet non disponible, impossible de charger la devise depuis l\'API');
        }
    } catch (error) {
        console.warn('Impossible de charger la devise depuis l\'API', error);
    }
    
    // ÉTAPE 3 : Dernier recours : Euro par défaut
    setCurrency('EUR');
    console.log('✅ Devise initialisée par défaut : EUR');
}

/**
 * Retourne le code de devise actuel.
 * @returns {string}
 */
function getCurrentCurrency() {
    return currentCurrency;
}

/**
 * Retourne le symbole de devise actuel.
 * @returns {string}
 */
function getCurrentSymbol() {
    return currentSymbol;
}

// ==============================================================
// 3. FORMATAGE DES MONTANTS (utilise currentSymbol)
// ==============================================================

/**
 * Formate un montant avec la devise de l'utilisateur.
 * @param {number} amount - Montant à formater
 * @returns {string} - Montant formaté (ex: "1 250,50 €" ou "$1,250.50")
 */
function formatCurrency(amount) {
    // Fallback pour les valeurs null/undefined
    if (amount === undefined || amount === null) {
        return `0,00 ${currentSymbol}`;
    }
    
    // Convertir en nombre (au cas où on reçoit une string)
    const numAmount = typeof amount === 'number' ? amount : parseFloat(amount);
    if (isNaN(numAmount)) {
        return `0,00 ${currentSymbol}`;
    }
    
    // Formatage selon la devise
    let formattedAmount;
    
    if (currentCurrency === 'EUR') {
        // Format français : 1 234,56 €
        formattedAmount = numAmount.toFixed(2)
            .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')  // Espaces tous les 3 chiffres
            .replace('.', ',');                      // Virgule pour les décimales
        return `${formattedAmount} ${currentSymbol}`;
    } else {
        // Format international : $1,234.56
        formattedAmount = numAmount.toFixed(2)
            .replace(/\B(?=(\d{3})+(?!\d))/g, ','); // Virgule tous les 3 chiffres
        return `${currentSymbol}${formattedAmount}`;
    }
}

// ==============================================================
// 4. FORMATAGE DES DATES (inchangé)
// ==============================================================

/**
 * Formate une date ISO en date française (jj/mm/aaaa).
 * @param {string} dateISO - Date au format ISO (ex: "2026-05-21T14:30:00")
 * @returns {string} - Date formatée (ex: "21/05/2026")
 */
function formatDate(dateISO) {
    if (!dateISO) return '';
    
    const date = new Date(dateISO);
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    
    return `${day}/${month}/${year}`;
}

/**
 * Formate une date pour les champs input[type="date"] (aaaa-mm-jj).
 * @param {string} dateISO - Date au format ISO
 * @returns {string} - Date au format YYYY-MM-DD
 */
function formatDateForInput(dateISO) {
    if (!dateISO) return '';
    
    const date = new Date(dateISO);
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    
    return `${year}-${month}-${day}`;
}

// ==============================================================
// 5. FORMATAGE DES POURCENTAGES
// ==============================================================

/**
 * Formate un pourcentage.
 * @param {number} percent - Valeur du pourcentage (ex: 16.6667)
 * @returns {string} - Pourcentage formaté (ex: "16.67%")
 */
function formatPercent(percent) {
    if (percent === undefined || percent === null) return '0%';
    return `${percent.toFixed(2)}%`;
}

// ==============================================================
// 6. EXPORTATION (rendre disponibles globalement)
// ==============================================================
// Toutes ces fonctions sont attachées à window pour être accessibles
// depuis n'importe quel script de la page.
// ==============================================================
window.formatCurrency = formatCurrency;
window.formatDate = formatDate;
window.formatDateForInput = formatDateForInput;
window.formatPercent = formatPercent;
window.setCurrency = setCurrency;
window.getCurrentCurrency = getCurrentCurrency;
window.getCurrentSymbol = getCurrentSymbol;
window.initializeCurrency = initializeCurrency;      // ⭐ NOUVEAU
window.loadCurrencyFromLocalStorage = loadCurrencyFromLocalStorage;

// ===================================================================
// FIN DE formatters.js
// ===================================================================