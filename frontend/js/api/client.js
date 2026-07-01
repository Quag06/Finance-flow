// ===================================================================
// client.js - Client API pour communiquer avec le backend Flask
// AUTEUR : Quick Agur
// DATE : 2026-05-17
// ===================================================================
// BUT : Gérer tous les appels HTTP vers le backend.
//       Centraliser les URLs, la gestion du token, et les erreurs.
// ===================================================================
// EXPLICATION JAVASCRIPT :
//
//   QU'EST-CE QU'UNE API ?
//     Une API est un "pont" entre le frontend (votre navigateur)
//     et le backend (le serveur Flask). Elle permet d'envoyer
//     et de recevoir des données.
//
//   QU'EST-CE QUE fetch() ?
//     fetch() est une fonction JavaScript intégrée au navigateur.
//     Elle permet d'envoyer des requêtes HTTP (GET, POST, PUT, DELETE).
//     Elle est asynchrone : elle retourne une Promesse (Promise).
//
//   QU'EST-CE QU'UNE PROMESSE (Promise) ?
//     Une promesse est un objet qui représente une opération
//     qui va se terminer plus tard (ex: attendre la réponse du serveur).
//     On utilise async/await pour attendre la promesse.
//
//   async/await :
//     - async : déclare une fonction qui contient du code asynchrone
//     - await : attend qu'une promesse soit résolue avant de continuer
//
//   EXEMPLE SIMPLE :
//     async function getData() {
//         const response = await fetch('https://api.example.com/data');
//         const data = await response.json();
//         console.log(data);
//     }
//
//   CE QUE CE FICHIER FAIT :
//     1. Ajoute automatiquement le token JWT dans les headers
//     2. Centralise toutes les URLs (API_BASE_URL)
//     3. Gère les erreurs de manière uniforme
//     4. Affiche les réponses brutes du backend pour déboguer
// ===================================================================

// --------------------------------------------------------------
// 1. CONFIGURATION DE BASE
// --------------------------------------------------------------
// API_BASE_URL : l'adresse de base du backend
// En développement : http://127.0.0.1:5000/api
// En production : https://mon-domaine.com/api
// ================================================================
const API_BASE_URL = 'http://127.0.0.1:5000/api';

// --------------------------------------------------------------
// 2. FONCTION POUR EXTRAIRE UN MESSAGE D'ERREUR LISIBLE
// --------------------------------------------------------------
// Cette fonction prend n'importe quel type d'erreur et essaie
// d'en extraire un message compréhensible par l'utilisateur.
//
// PARAMÈTRE : error - peut être une string, un objet Error, ou un objet JSON
// RETOURNE : un message lisible (string)
// ================================================================
function extractErrorMessage(error) {
    // ----------------------------------------------------------
    // CAS 1 : l'erreur est une simple chaîne de caractères
    // ----------------------------------------------------------
    if (typeof error === 'string') {
        return error;
    }
    
    // ----------------------------------------------------------
    // CAS 2 : l'erreur est un objet Error standard JavaScript
    // Les objets Error ont une propriété 'message'
    // ----------------------------------------------------------
    if (error && typeof error.message === 'string') {
        return error.message;
    }
    
    // ----------------------------------------------------------
    // CAS 3 : le backend a renvoyé { "error": "..." }
    // ----------------------------------------------------------
    if (error && typeof error.error === 'string') {
        return error.error;
    }
    
    // ----------------------------------------------------------
    // CAS 4 : on a stocké une réponse brute du backend
    // ----------------------------------------------------------
    if (error && error.raw) {
        return `Réponse brute: ${error.raw.substring(0, 200)}`;
    }
    
    // ----------------------------------------------------------
    // CAS 5 : erreur de connexion réseau (fetch impossible)
    // ----------------------------------------------------------
    if (error && error.name === 'TypeError' && error.message.includes('fetch')) {
        return 'Impossible de contacter le serveur. Vérifiez que le backend est démarré (python app.py)';
    }
    
    // ----------------------------------------------------------
    // DERNIER RECOURS : message générique
    // ----------------------------------------------------------
    return 'Une erreur est survenue. Veuillez réessayer.';
}

// --------------------------------------------------------------
// 3. FONCTION PRINCIPALE POUR FAIRE DES REQUÊTES API
// --------------------------------------------------------------
// Cette fonction est utilisée par apiGet, apiPost, apiPut, apiDelete
//
// PARAMÈTRES :
//   endpoint : l'URL après /api (ex: '/auth/login')
//   options  : les options de la requête (méthode, body, etc.)
//
// RETOURNE : les données JSON de la réponse
//
// LÈVE : une erreur avec un message lisible
// ================================================================
async function apiRequest(endpoint, options = {}) {
    
    // ==========================================================
    // ÉTAPE 1 : Récupérer le token JWT stocké localement
    // ==========================================================
    // getToken() est définie dans storage.js
    // Le token est comme un "laissez-passer" pour les requêtes
    const token = getToken();
    
    // ==========================================================
    // ÉTAPE 2 : Construire les en-têtes HTTP (headers)
    // ==========================================================
    // Les headers sont des informations supplémentaires envoyées
    // avec la requête. Exemple : "Ceci est du JSON"
    const headers = {
        'Content-Type': 'application/json',  // On envoie du JSON
        ...options.headers                   // On fusionne d'autres headers si présents
    };
    
    // Si on a un token, on l'ajoute dans le header Authorization
    // Le format attendu par le backend est : "Bearer <token>"
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    // ==========================================================
    // ÉTAPE 3 : Configurer la requête complète
    // ==========================================================
    const config = {
        method: options.method || 'GET',      // GET par défaut
        headers: headers,
        ...options
    };
    
    // Si on a un body (données à envoyer), on le convertit en JSON
    // JSON.stringify() transforme un objet JavaScript en chaîne JSON
    // Exemple : { name: "Jean" } → '{"name":"Jean"}'
    if (options.body) {
        config.body = JSON.stringify(options.body);
    }
    
    // ==========================================================
    // ÉTAPE 4 : Envoyer la requête avec fetch()
    // ==========================================================
    try {
        // fetch() envoie la requête et attend la réponse
        const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
        
        // ==========================================================
        // ÉTAPE 5 : Vérifier si la réponse est correcte
        // ==========================================================
        // response.ok est true si le statut est entre 200 et 299
        // Sinon, c'est une erreur (400, 401, 404, 500, etc.)
        if (!response.ok) {
            // ------------------------------------------------
            // LIRE LA RÉPONSE BRUTE POUR COMPRENDRE L'ERREUR
            // ------------------------------------------------
            // C'est la partie la plus importante pour déboguer.
            // On lit la réponse en TEXTE BRUT pour voir ce que
            // le backend renvoie vraiment.
            let errorMessage;
            let errorData = null;
            let rawText = '';
            
            try {
                // response.text() : lit la réponse comme une chaîne de caractères
                rawText = await response.text();
                
                // Afficher la réponse brute dans la console (pour le développeur)
                console.error('📡 RÉPONSE BRUTE DU BACKEND:', rawText);
                
                // Essayer de parser le texte en JSON
                // Si ça marche, on a un objet JavaScript utilisable
                try {
                    errorData = JSON.parse(rawText);
                } catch (e) {
                    // Ce n'est pas du JSON, on garde le texte brut
                    errorData = { raw: rawText };
                }
            } catch (e) {
                console.error('❌ Impossible de lire la réponse');
                errorData = { raw: 'Impossible de lire la réponse' };
            }
            
            // ------------------------------------------------
            // EXTRAIRE LE MESSAGE D'ERREUR DE LA RÉPONSE
            // ------------------------------------------------
            if (errorData && typeof errorData === 'object') {
                // Rechercher les champs possibles contenant le message d'erreur
                errorMessage = errorData.message || errorData.error || errorData.msg;
            }
            
            // Si on n'a pas trouvé de message mais qu'on a du texte brut
            if (!errorMessage && errorData && errorData.raw) {
                errorMessage = `Réponse backend: ${errorData.raw.substring(0, 200)}`;
            }
            
            // Dernier recours : utiliser le code HTTP
            if (!errorMessage) {
                errorMessage = `Erreur ${response.status}: ${response.statusText}`;
            }
            
            // Créer une erreur JavaScript avec le message
            const error = new Error(errorMessage);
            error.status = response.status;   // Code HTTP (401, 404, etc.)
            error.data = errorData;           // Garder les données brutes pour débogage
            throw error;
        }
        
        // ==========================================================
        // ÉTAPE 6 : Traiter la réponse (succès)
        // ==========================================================
        // Si la réponse est 204 (No Content), il n'y a pas de body
        if (response.status === 204) {
            return null;
        }
        
        // Sinon, parser le JSON et retourner les données
        return await response.json();
        
    } catch (error) {
        // ==========================================================
        // ÉTAPE 7 : Gérer les erreurs
        // ==========================================================
        // On arrive ici si :
        //   - la requête a échoué (réseau)
        //   - le backend a renvoyé une erreur
        //   - il y a une erreur dans le code
        
        // Extraire un message lisible pour l'utilisateur
        const userFriendlyMessage = extractErrorMessage(error);
        
        // Créer une erreur enrichie avec toutes les informations
        const enhancedError = new Error(userFriendlyMessage);
        enhancedError.originalError = error;    // L'erreur originale (pour débogage)
        enhancedError.status = error.status;     // Le code HTTP si disponible
        
        // Afficher dans la console (pour le développeur uniquement)
        console.error('❌ Erreur API détaillée:', error);
        
        // Propager l'erreur pour que l'appelant la gère
        throw enhancedError;
    }
}

// ==============================================================
// 4. RACCOURCIS POUR LES MÉTHODES HTTP
// ==============================================================
// Ces fonctions rendent le code plus lisible.
// Au lieu d'écrire : apiRequest('/users', { method: 'GET' })
// On écrit : apiGet('/users')
// ==============================================================

// --------------------------------------------------------------
// GET : récupérer des données
// --------------------------------------------------------------
// Exemple : const user = await apiGet('/users/me');
// ================================================================
async function apiGet(endpoint) {
    return apiRequest(endpoint, { method: 'GET' });
}

// --------------------------------------------------------------
// POST : créer des données
// --------------------------------------------------------------
// Exemple : const result = await apiPost('/auth/register', { email, password });
// ================================================================
async function apiPost(endpoint, data) {
    return apiRequest(endpoint, { method: 'POST', body: data });
}

// --------------------------------------------------------------
// PUT : modifier des données
// --------------------------------------------------------------
// Exemple : const updated = await apiPut('/users/me', { pseudo: 'nouveau' });
// ================================================================
async function apiPut(endpoint, data) {
    return apiRequest(endpoint, { method: 'PUT', body: data });
}

// --------------------------------------------------------------
// DELETE : supprimer des données
// --------------------------------------------------------------
// Exemple : await apiDelete('/expenses/1');
// ================================================================
async function apiDelete(endpoint) {
    return apiRequest(endpoint, { method: 'DELETE' });
}

// ===================================================================
// NOTE IMPORTANTE SUR LE DÉBOGAGE
// ===================================================================
//
// Si vous voyez dans la console :
//   📡 RÉPONSE BRUTE DU BACKEND: { ... }
//
// Cela signifie que le backend a répondu. Regardez ce message.
// S'il contient quelque chose comme :
//   "message": "Le champ 'goal_id' est requis"
//   "error": "Token expiré"
//
// C'est la cause de l'erreur.
//
// Si vous voyez :
//   📡 RÉPONSE BRUTE DU BACKEND: <!DOCTYPE html>...
//
// Cela signifie que le backend a renvoyé une page HTML (erreur 500).
// Le backend Flask est peut-être en panne.
//
// Si vous ne voyez PAS de "📡 RÉPONSE BRUTE DU BACKEND" :
//   La requête n'a jamais atteint le backend.
//   Vérifiez que le serveur Flask tourne (python app.py)
//   Vérifiez que l'URL est correcte (API_BASE_URL)
// ===================================================================

// ===================================================================
// FIN DE client.js
// ===================================================================