// ===================================================================
// notifications.js - Gestion centralisée des notifications (toasts)
// AUTEUR : Quick Agur
// DATE : 2026-05-17 (dernière modification)
// ===================================================================
// BUT : Afficher des notifications temporaires à l'utilisateur.
//       Version corrigée : plus jamais de "[object Object]"
// ===================================================================
// EXPLICATION POUR DÉBUTANT JAVASCRIPT :
//   Une notification "toast" est un petit message qui apparaît
//   temporairement en haut de l'écran pour informer l'utilisateur.
//   Types : success (vert), error (rouge), info (bleu)
// ===================================================================

// ==============================================================
// FONCTION POUR EXTRAIRE UN MESSAGE LISIBLE D'UNE ERREUR
// ==============================================================
// Paramètre : error - n'importe quel type d'erreur (string, object, Error)
// Retourne : string - un message lisible
// ==============================================================

function getErrorMessage(error) {
    // Cas 1 : l'erreur est une chaîne de caractères
    if (typeof error === 'string') {
        return error;
    }
    
    // Cas 2 : l'erreur est un objet Error standard
    if (error && typeof error.message === 'string' && error.message) {
        return error.message;
    }
    
    // Cas 3 : l'erreur a une propriété 'error' (format backend)
    if (error && typeof error.error === 'string' && error.error) {
        return error.error;
    }
    
    // Cas 4 : l'erreur a une propriété 'message' mais vide
    if (error && error.message) {
        return error.message;
    }
    
    // Cas 5 : l'erreur a une propriété 'statusText'
    if (error && error.statusText) {
        return `Erreur ${error.status}: ${error.statusText}`;
    }
    
    // Cas 6 : l'erreur est un objet JSON du backend
    if (error && typeof error === 'object') {
        // Essayer de récupérer le premier message trouvé
        const possibleMessages = ['message', 'error', 'msg', 'detail', 'title'];
        for (const key of possibleMessages) {
            if (error[key] && typeof error[key] === 'string') {
                return error[key];
            }
        }
        // Si aucun message trouvé, retourner la représentation JSON
        try {
            return JSON.stringify(error);
        } catch (e) {
            return 'Erreur inconnue';
        }
    }
    
    // Dernier recours
    return 'Une erreur est survenue. Veuillez réessayer.';
}

// ==============================================================
// AFFICHER UNE NOTIFICATION (TOAST)
// ==============================================================
// Paramètres :
//   messageOrError : message texte OU objet erreur
//   type : 'success', 'error', ou 'info'
// ==============================================================

function showNotification(messageOrError, type = 'info') {
    // ----------------------------------------------------------
    // ÉTAPE 1 : Extraire un message lisible
    // ----------------------------------------------------------
    const message = getErrorMessage(messageOrError);
    
    // ----------------------------------------------------------
    // ÉTAPE 2 : Créer l'élément div pour la notification
    // ----------------------------------------------------------
    const toast = document.createElement('div');
    
    // Ajouter les classes CSS :
    // - toast-notification : styles de base (définis dans style.css)
    // - toast-success, toast-error, toast-info : couleurs
    toast.className = `toast ${type}`;
    
    // Sélectionner l'icône selon le type
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    // Insérer le message dans le div
    toast.innerHTML = `<i class="fas ${icon}"></i> ${message}`;
    
    // ----------------------------------------------------------
    // ÉTAPE 3 : Ajouter la notification au DOM
    // ----------------------------------------------------------
    document.body.appendChild(toast);
    
    // ----------------------------------------------------------
    // ÉTAPE 4 : Programmer la disparition après 3 secondes
    // ----------------------------------------------------------
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// Rendre la fonction disponible globalement
window.showNotification = showNotification;

// ===================================================================
// NOTE IMPORTANTE SUR LA CORRECTION
// ===================================================================
// Avant :
//   showNotification(error, 'error') → "[object Object]"
//
// Après :
//   showNotification(error, 'error') → extrait intelligemment :
//      - Si error est une string → affiche la string
//      - Si error a error.message → affiche error.message
//      - Si error a error.error → affiche error.error
//      - Si error est un objet JSON → cherche 'message', 'error', 'msg'...
//      - Dernier recours → "Une erreur est survenue"
//
// Plus jamais de "[object Object]" !
// ===================================================================

// ===================================================================
// FIN DE notifications.js
// ===================================================================