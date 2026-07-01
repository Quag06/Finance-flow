// ===================================================================
// i18n.js - Gestion des traductions (internationalisation)
// AUTEUR : Quick Agur
// DATE : 2026-05-23
// VERSION : 4.0 (avec RTL pour arabe + sécurité renforcée)
// ===================================================================
// BUT : Permettre à l'application de supporter plusieurs langues
//       (français, anglais, espagnol, arabe, chinois, russe)
// ===================================================================
// EXPLICATION POUR DÉBUTANT (dans 2 ans) :
//
//   QU'EST-CE QUE L'i18n ?
//     i18n = internationalisaation (18 lettres entre I et N)
//     C'est une technique pour séparer le texte du code HTML/JS.
//     Chaque langue a son propre fichier JSON.
//     On charge le fichier correspondant à la langue choisie par l'utilisateur.
//
//   COMMENT ÇA MARCHE ?
//     1. Dans le HTML, on écrit <h1 data-i18n="page.title">Titre</h1>
//     2. Dans le fichier JSON, on a "page.title": "Mon titre"
//     3. JavaScript remplace automatiquement le contenu
//     4. Pour l'arabe, on ajoute aussi la direction RTL (droite vers gauche)
//
//   POURQUOI C'EST BIEN ?
//     - Le code HTML reste propre
//     - On peut ajouter une nouvelle langue sans toucher au HTML
//     - Les traducteurs peuvent travailler sur des fichiers JSON seuls
// ===================================================================
// MESURES DE SECURITE DANS CE FICHIER :
//   1. Liste blanche des langues autorisées (évite les injections)
//   2. Validation de la réponse HTTP avant parsing JSON
//   3. Fallback systématique vers le français si une langue échoue
//   4. Utilisation de textContent (pas innerHTML) pour les traductions
//   5. Pas d'évaluation dynamique de code (eval, Function, etc.)
//   6. Gestion RTL complète pour l'arabe (direction + alignement + classe CSS)
// ===================================================================

// ==============================================================
// 1. LISTE BLANCHE DES LANGUES AUTORISEES (SECURITE)
// ==============================================================
// Seules ces 6 langues officielles de l'ONU sont acceptées.
// Toute autre valeur est ignorée ou remplacée par 'fr'.
// Cela protège contre les injections malveillantes.
// ==============================================================
const ALLOWED_LANGUAGES = ['fr', 'en', 'es', 'ar', 'zh', 'ru'];

// ==============================================================
// 2. VARIABLES GLOBALES DU MODULE
// ==============================================================
let currentTranslations = {};   // Stocke les traductions de la langue courante
let currentLanguage = 'fr';     // Code de la langue courante (par défaut: français)

// ==============================================================
// 3. FONCTION DE VERIFICATION DE LANGUE AUTORISEE
// ==============================================================
// Retourne true si la langue est dans la liste blanche, false sinon.
// ==============================================================
function isLanguageAllowed(lang) {
    return ALLOWED_LANGUAGES.includes(lang);
}

// ==============================================================
// 4. FONCTION POUR APPLIQUER LA DIRECTION RTL (ARABE)
// ==============================================================
// Pour l'arabe, l'écriture se fait de droite à gauche (Right To Left).
// Cette fonction :
//   1. Ajoute une classe 'rtl' sur le body (pour les styles CSS)
//   2. Change la direction du texte (direction: rtl)
//   3. Aligne le texte à droite (text-align: right)
// Pour les autres langues, on remet tout en gauche (ltr)
// ==============================================================
function applyRTL(lang) {
    if (lang === 'ar') {
        // Activer le mode RTL pour l'arabe
        document.body.classList.add('rtl');
        document.body.style.direction = 'rtl';
        document.body.style.textAlign = 'right';
        console.log('🌐 Mode RTL activé pour l\'arabe');
    } else {
        // Désactiver le mode RTL pour les autres langues
        document.body.classList.remove('rtl');
        document.body.style.direction = 'ltr';
        document.body.style.textAlign = 'left';
    }
}

// ==============================================================
// 5. CHARGER UNE LANGUE DEPUIS SON FICHIER JSON
// ==============================================================
// Paramètre : lang (ex: 'fr', 'en', 'es', 'ar', 'zh', 'ru')
// Cette fonction :
//   1. Valide que la langue est autorisée
//   2. Construit le chemin du fichier JSON
//   3. Charge le fichier
//   4. Met à jour currentTranslations
//   5. Applique la direction RTL pour l'arabe
//   6. Traduit toute la page
//   7. Sauvegarde dans localStorage
// ==============================================================
async function loadLanguage(lang) {
    // ----------------------------------------------------------
    // ÉTAPE 1 : VALIDATION DE SECURITE
    // ----------------------------------------------------------
    if (!isLanguageAllowed(lang)) {
        console.warn(`Langue non autorisée : ${lang}. Utilisation du français par défaut.`);
        lang = 'fr';
    }
    
    console.log(`Chargement de la langue : ${lang}`);
    
    try {
        // ------------------------------------------------------
        // ÉTAPE 2 : CONSTRUIRE LE CHEMIN DU FICHIER JSON
        // Le chemin est construit dynamiquement pour fonctionner
        // quel que soit le dossier d'installation
        // ------------------------------------------------------
        const currentPath = window.location.pathname;
        let basePath = currentPath.substring(0, currentPath.lastIndexOf('/') + 1);
        
        if (!basePath.includes('frontend')) {
            basePath = '/Projet_finance/frontend/';
        }
        
        const url = `${basePath}locales/${lang}.json`;
        console.log(`URL complète : ${url}`);
        
        // ------------------------------------------------------
        // ÉTAPE 3 : CHARGER LE FICHIER JSON
        // ------------------------------------------------------
        const response = await fetch(url);
        
        // Vérifier que le fichier existe (code HTTP 200)
        if (!response.ok) {
            throw new Error(`Fichier ${lang}.json non trouvé (status ${response.status})`);
        }
        
        // ------------------------------------------------------
        // ÉTAPE 4 : PARSER LE JSON
        // ------------------------------------------------------
        const translations = await response.json();
        
        // Stocker les traductions
        currentTranslations = translations;
        currentLanguage = lang;
        
        // ------------------------------------------------------
        // ÉTAPE 5 : APPLIQUER LA DIRECTION RTL POUR L'ARABE
        // C'est la correction la plus importante pour l'arabe
        // ------------------------------------------------------
        applyRTL(lang);
        
        // ------------------------------------------------------
        // ÉTAPE 6 : METTRE A JOUR L'ATTRIBUT LANG DE LA BALISE HTML
        // Utile pour l'accessibilité (lecteurs d'écran)
        // ------------------------------------------------------
        document.documentElement.lang = lang;
        
        // ------------------------------------------------------
        // ÉTAPE 7 : TRADUIRE LA PAGE
        // ------------------------------------------------------
        translatePage();
        
        // ------------------------------------------------------
        // ÉTAPE 8 : SAUVEGARDER DANS LOCALSTORAGE
        // Pour persistance entre les pages et les sessions
        // ------------------------------------------------------
        localStorage.setItem('language', lang);
        
        console.log(`Langue chargée avec succès : ${lang}`);
        
    } catch (error) {
        // ------------------------------------------------------
        // FALLBACK : SI LE CHARGEMENT ECHOUE, ON UTILISE LE FRANÇAIS
        // ------------------------------------------------------
        console.error(`Erreur lors du chargement de la langue ${lang}:`, error);
        
        if (lang !== 'fr') {
            console.log('Fallback vers le français');
            await loadLanguage('fr');
        } else {
            // Si même le français échoue, on garde les textes statiques
            console.warn('Impossible de charger la langue française');
        }
    }
}

// ==============================================================
// 6. TRADUIRE TOUTE LA PAGE
// ==============================================================
// Parcourt tous les éléments HTML avec l'attribut data-i18n
// et remplace leur contenu par la traduction correspondante.
//
// TYPES D'ATTRIBUTS SUPPORTES :
//   - data-i18n : pour le texte standard (h1, p, span, button, etc.)
//   - data-i18n-placeholder : pour les champs input (placeholder)
//   - data-i18n-title : pour les info-bulles (title)
// ==============================================================
function translatePage() {
    // Vérifier que des traductions sont chargées
    if (!currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.warn('Aucune traduction chargée');
        return;
    }
    
    // ----------------------------------------------------------
    // 1. TRADUIRE LES ELEMENTS AVEC data-i18n (TEXTE STANDARD)
    // ----------------------------------------------------------
    const textElements = document.querySelectorAll('[data-i18n]');
    textElements.forEach(element => {
        const key = element.getAttribute('data-i18n');
        const translation = getTranslation(key);
        
        // Ne remplacer que si la traduction existe et est différente de la clé
        if (translation && translation !== key) {
            // SECURITE : utilisation de textContent (pas innerHTML)
            // Cela protège contre les injections XSS
            element.textContent = translation;
        }
    });
    
    // ----------------------------------------------------------
    // 2. TRADUIRE LES ATTRIBUTS PLACEHOLDER
    // ----------------------------------------------------------
    const placeholderElements = document.querySelectorAll('[data-i18n-placeholder]');
    placeholderElements.forEach(element => {
        const key = element.getAttribute('data-i18n-placeholder');
        const translation = getTranslation(key);
        
        if (translation && translation !== key) {
            element.placeholder = translation;
        }
    });
    
    // ----------------------------------------------------------
    // 3. TRADUIRE LES ATTRIBUTS TITLE (INFO-BULLES)
    // ----------------------------------------------------------
    const titleElements = document.querySelectorAll('[data-i18n-title]');
    titleElements.forEach(element => {
        const key = element.getAttribute('data-i18n-title');
        const translation = getTranslation(key);
        
        if (translation && translation !== key) {
            element.title = translation;
        }
    });
}

// ==============================================================
// 7. RECUPERER UNE TRADUCTION PAR SA CLE
// ==============================================================
// Paramètre : key (ex: "dashboard.title")
// Retourne : la traduction, ou la clé elle-même si non trouvée
//
// SECURITE : on ne fait jamais d'évaluation dynamique.
// On navigue simplement dans l'objet JavaScript.
// ==============================================================
function getTranslation(key) {
    // Vérifier que currentTranslations existe
    if (!currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.warn(`Aucune traduction chargée pour la clé : ${key}`);
        return key;
    }
    
    // ----------------------------------------------------------
    // PARCOURIR LES CLES IMBRIQUEES
    // Exemple : "dashboard.title" → currentTranslations["dashboard"]["title"]
    // ----------------------------------------------------------
    const keys = key.split('.');
    let value = currentTranslations;
    
    for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
            value = value[k];
        } else {
            value = undefined;
            break;
        }
    }
    
    // Retourner la traduction ou la clé si non trouvée
    if (value && typeof value === 'string') {
        return value;
    } else {
        console.warn(`Traduction manquante pour : ${key}`);
        return key;
    }
}

// ==============================================================
// 8. CHANGER DE LANGUE (APPELEE PAR preferences.js)
// ==============================================================
// Paramètre : lang (ex: 'fr', 'en', 'es', 'ar', 'zh', 'ru')
// Cette fonction :
//   1. Valide la langue
//   2. Sauvegarde dans localStorage
//   3. Charge la nouvelle langue
//   4. Recharge la page pour tout rafraîchir
// ==============================================================
async function changeLanguage(lang) {
    // Validation de sécurité
    if (!isLanguageAllowed(lang)) {
        console.warn(`Tentative de changement vers une langue non autorisée : ${lang}`);
        return;
    }
    
    console.log(`Changement de langue demandé : ${lang}`);
    
    // Sauvegarder dans localStorage avant le chargement
    localStorage.setItem('language', lang);
    
    // Charger la nouvelle langue
    await loadLanguage(lang);
    
    // Recharger la page pour que tous les modules JS rechargent leurs données
    // Un délai de 200ms permet au navigateur de finaliser la traduction
    setTimeout(() => {
        location.reload();
    }, 200);
}

// ==============================================================
// 9. INITIALISER LA LANGUE AU DEMARRAGE
// ==============================================================
// Cette fonction est appelée par app.js après l'authentification.
// Elle essaie de charger la langue depuis :
//   1. localStorage (préférence sauvegardée)
//   2. API /preferences (base de données)
//   3. Français par défaut
// ==============================================================
async function initializeLanguage() {
    console.log('Initialisation de la langue...');
    
    let langToLoad = null;
    
    // ----------------------------------------------------------
    // ÉTAPE 1 : ESSAYER LOCALSTORAGE (RAPIDE)
    // ----------------------------------------------------------
    const savedLang = localStorage.getItem('language');
    if (savedLang && isLanguageAllowed(savedLang)) {
        langToLoad = savedLang;
        console.log(`Langue trouvée dans localStorage : ${langToLoad}`);
    }
    
    // ----------------------------------------------------------
    // ÉTAPE 2 : SINON, ESSAYER L'API /preferences
    // ----------------------------------------------------------
    if (!langToLoad && typeof apiGet !== 'undefined') {
        try {
            const preferences = await apiGet('/preferences');
            if (preferences && preferences.language && isLanguageAllowed(preferences.language)) {
                langToLoad = preferences.language;
                console.log(`Langue trouvée dans l'API : ${langToLoad}`);
                // Sauvegarder dans localStorage pour la prochaine fois
                localStorage.setItem('language', langToLoad);
            }
        } catch (error) {
            console.warn('Impossible de charger la langue depuis l\'API', error);
        }
    }
    
    // ----------------------------------------------------------
    // ÉTAPE 3 : FALLBACK VERS LE FRANÇAIS
    // ----------------------------------------------------------
    if (!langToLoad) {
        langToLoad = 'fr';
        console.log('Langue par défaut : français');
    }
    
    // ----------------------------------------------------------
    // ÉTAPE 4 : CHARGER LA LANGUE
    // ----------------------------------------------------------
    await loadLanguage(langToLoad);
    console.log(`Langue initialisée : ${langToLoad}`);
}

// ==============================================================
// 10. EXPORTATION DES FONCTIONS (GLOBALES)
// ==============================================================
// Toutes ces fonctions sont attachées à window pour être accessibles
// depuis n'importe quel script de la page (app.js, preferences.js, etc.)
// ==============================================================
window.loadLanguage = loadLanguage;
window.translatePage = translatePage;
window.getTranslation = getTranslation;
window.changeLanguage = changeLanguage;
window.initializeLanguage = initializeLanguage;
window.applyRTL = applyRTL;  // Exposée pour usage externe si besoin

// ===================================================================
// FIN DE i18n.js
// ===================================================================