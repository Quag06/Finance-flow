// ===================================================================
// storage.js - Gestion du stockage local (token JWT)
// AUTEUR : Quick Agur
// DATE : 2026-05-17
// ===================================================================
// BUT : Sauvegarder, récupérer et supprimer le token JWT dans localStorage.
// ===================================================================
// EXPLICATION  JAVASCRIPT :
//   localStorage est un objet du navigateur qui permet de stocker des données
//   sous forme de "clé" -> "valeur". Ces données ne sont pas effacées quand
//   on ferme l'onglet ou le navigateur.
//
//   Exemple d'utilisation :
//       localStorage.setItem('ma_cle', 'ma_valeur');   // Stocker
//       const valeur = localStorage.getItem('ma_cle'); // Récupérer
//       localStorage.removeItem('ma_cle');            // Supprimer
//
//   Notre application utilise le token JWT reçu du backend pour authentifier
//   l'utilisateur. On le stocke pour ne pas demander le mot de passe à chaque page.
// ===================================================================

// --------------------------------------------------------------
// CONSTANTE : clé utilisée pour stocker le token
// --------------------------------------------------------------
// On utilise une constante pour éviter les fautes de frappe
// Si on écrit 'finance_app_token' partout, on peut se tromper.
// Avec une constante, l'IDE nous aide (autocomplétion).
// ================================================================
const TOKEN_KEY = 'finance_app_token';

// --------------------------------------------------------------
// FONCTION : sauvegarder le token
// --------------------------------------------------------------
// Paramètre : token (string) - le token JWT reçu du backend
// Retour : rien
// ================================================================
function saveToken(token) {
    // localStorage.setItem('clé', 'valeur') : stocke la valeur
    // La valeur doit être une chaîne de caractères (string)
    localStorage.setItem(TOKEN_KEY, token);
}

// --------------------------------------------------------------
// FONCTION : récupérer le token
// --------------------------------------------------------------
// Retour : (string|null) - le token stocké, ou null si aucun token
// ================================================================
function getToken() {
    // localStorage.getItem('clé') : retourne la valeur stockée
    // Si la clé n'existe pas, retourne null
    return localStorage.getItem(TOKEN_KEY);
}

// --------------------------------------------------------------
// FONCTION : supprimer le token (déconnexion)
// --------------------------------------------------------------
// Retour : rien
// ================================================================
function removeToken() {
    // localStorage.removeItem('clé') : supprime la clé et sa valeur
    localStorage.removeItem(TOKEN_KEY);
}

// --------------------------------------------------------------
// FONCTION : vérifier si l'utilisateur est connecté
// --------------------------------------------------------------
// Retour : (boolean) - true si un token existe, false sinon
// ================================================================
function isAuthenticated() {
    // getToken() peut retourner null ou une chaîne vide
    // On vérifie que ce n'est ni null, ni une chaîne vide
    const token = getToken();
    return token !== null && token !== '';
}