// ===================================================================
// auth.js - Gestion de l'authentification
// AUTEUR : Quick Agur
// DATE : 2026-05-17
// ===================================================================
// BUT : Gérer l'inscription, la connexion, la déconnexion et la
//       vérification de l'authentification.
// ===================================================================
// EXPLICATION  JAVASCRIPT :
//   Ce fichier écoute les événements de soumission des formulaires
//   (login et register) et envoie les données au backend.
//
//   addEventListener('submit', fonction) : exécute la fonction quand
//   l'utilisateur clique sur le bouton "Submit" du formulaire.
// ===================================================================

// ==============================================================
// INSCRIPTION (REGISTER)
// ==============================================================
// Appelée depuis register.html quand le formulaire est soumis
// ==============================================================

async function register(event) {
    // event.preventDefault() : empêche le rechargement de la page
    // Sans cela, le formulaire enverrait les données et la page se rechargerait
    event.preventDefault();
    
    // ----------------------------------------------------------
    // ÉTAPE 1 : Récupérer les valeurs des champs du formulaire
    // ----------------------------------------------------------
    // document.getElementById('id') : récupère un élément HTML par son id
    // .value : récupère la valeur saisie par l'utilisateur
    // ----------------------------------------------------------
    const last_name = document.getElementById('last_name').value;
    const first_name = document.getElementById('first_name').value;
    const pseudo = document.getElementById('pseudo').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    // ----------------------------------------------------------
    // ÉTAPE 2 : Masquer les messages d'erreur précédents
    // ----------------------------------------------------------
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.classList.add('hidden');  // ajoute la classe CSS 'hidden'
    
    // ----------------------------------------------------------
    // ÉTAPE 3 : Désactiver le bouton (anti-double soumission)
    // ----------------------------------------------------------
    const submitBtn = document.querySelector('#registerForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;  // Sauvegarder le texte original
    
    // Désactiver le bouton et afficher un spinner de chargement
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Inscription...';
    
    // ----------------------------------------------------------
    // ÉTAPE 4 : Appeler l'API backend
    // ----------------------------------------------------------
    try {
        const result = await apiPost('/auth/register', {
            last_name,
            first_name,
            pseudo,
            email,
            password
        });
        
        // ------------------------------------------------------
        // ÉTAPE 5 : Sauvegarder le token et rediriger
        // ------------------------------------------------------
        if (result.token) {
            saveToken(result.token);           // Stocker le token
            window.location.href = 'index.html'; // Rediriger vers le dashboard
        } else {
            throw new Error('Token manquant dans la réponse');
        }
        
    } catch (error) {
        // ------------------------------------------------------
        // ÉTAPE 6 : Afficher l'erreur
        // ------------------------------------------------------
        errorDiv.textContent = error.message;
        errorDiv.classList.remove('hidden');  // Afficher le message d'erreur
        
        // Réactiver le bouton
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==============================================================
// CONNEXION (LOGIN)
// ==============================================================
// Appelée depuis login.html quand le formulaire est soumis
// ==============================================================

async function login(event) {
    event.preventDefault();
    
    const identifier = document.getElementById('identifier').value;
    const password = document.getElementById('password').value;
    
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.classList.add('hidden');
    
    const submitBtn = document.querySelector('#loginForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connexion...';
    
    try {
        const result = await apiPost('/auth/login', {
            email_ou_pseudo: identifier,
            password: password
        });
        
        if (result.token) {
            saveToken(result.token);
            window.location.href = 'index.html';
        } else {
            throw new Error('Token manquant dans la réponse');
        }
        
    } catch (error) {
        errorDiv.textContent = error.message;
        errorDiv.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==============================================================
// DÉCONNEXION (LOGOUT)
// ==============================================================
// Appelée depuis n'importe quelle page (bouton "Déconnexion")
// ==============================================================

async function logout() {
    try {
        // Informer le backend que l'utilisateur se déconnecte
        // Cela invalide le token dans la table user_sessions
        await apiPost('/auth/logout');
    } catch (error) {
        // Ignorer les erreurs (on déconnecte quand même localement)
        console.error('Erreur lors de la déconnexion:', error);
    } finally {
        // Toujours supprimer le token localement, même si l'appel backend échoue
        removeToken();
        // Rediriger vers la page de connexion
        window.location.href = 'login.html';
    }
}

// ==============================================================
// VÉRIFIER SI L'UTILISATEUR EST CONNECTÉ
// ==============================================================
// Appelée sur les pages protégées (dashboard, dépenses, etc.)
// Retourne true si connecté, sinon redirige vers login
// ==============================================================

async function checkAuth() {
    // ----------------------------------------------------------
    // ÉTAPE 1 : Vérifier si un token existe localement
    // ----------------------------------------------------------
    const token = getToken();
    if (!token) {
        window.location.href = 'login.html';
        return false;
    }
    
    // ----------------------------------------------------------
    // ÉTAPE 2 : Vérifier si le token est encore valide
    // ----------------------------------------------------------
    try {
        const result = await apiGet('/auth/verify');
        if (result.valid) {
            return true;  // Token valide, utilisateur connecté
        } else {
            // Token invalide (expiré ou révoqué)
            removeToken();
            window.location.href = 'login.html';
            return false;
        }
    } catch (error) {
        // En cas d'erreur (serveur indisponible, etc.)
        removeToken();
        window.location.href = 'login.html';
        return false;
    }
}

// ==============================================================
// ATTACHER LES ÉCOUTEURS D'ÉVÉNEMENTS AUX FORMULAIRES
// ==============================================================
// Cette partie s'exécute quand le script est chargé
// ==============================================================

// document.addEventListener('DOMContentLoaded', ...) : attend que la page soit prête
document.addEventListener('DOMContentLoaded', () => {
    
    // Si on est sur la page register.html, attacher l'écouteur au formulaire
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', register);
    }
    
    // Si on est sur la page login.html, attacher l'écouteur au formulaire
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', login);
    }
    
    // Si on est sur une page avec un bouton de déconnexion, attacher l'écouteur
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
});