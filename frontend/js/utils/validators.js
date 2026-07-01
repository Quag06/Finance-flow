// ===================================================================
// validators.js - Fonctions de validation des formulaires
// AUTEUR : Quick Agur
// DATE : 2026-05-17
// ===================================================================
// BUT : Centraliser toutes les fonctions de validation pour éviter
//       la duplication de code dans les différents modules.
// ===================================================================
// EXPLICATION  JAVASCRIPT :
//   La validation vérifie que les données saisies par l'utilisateur
//   sont correctes avant de les envoyer au backend.
//   Chaque fonction retourne un objet avec deux propriétés :
//     - valid : true si la donnée est valide, false sinon
//     - message : le message d'erreur à afficher (vide si valide)
// ===================================================================

// ==============================================================
// 1. VALIDER UN EMAIL
// ==============================================================
// Paramètre : email (string) - l'adresse email saisie par l'utilisateur
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validateEmail(email) {
    // ----------------------------------------------------------
    // Expression régulière (RegEx) pour vérifier le format email
    // Explication pas à pas :
    //   ^ : début de la chaîne
    //   [^\s@]+ : un ou plusieurs caractères qui ne sont ni espace ni @
    //   @ : le symbole @
    //   [^\s@]+ : un ou plusieurs caractères (nom de domaine)
    //   \. : un point
    //   [^\s@]+ : extension (com, fr, org, etc.)
    //   $ : fin de la chaîne
    // ----------------------------------------------------------
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    // Si l'email est vide ou n'existe pas
    if (!email) {
        return { valid: false, message: 'L\'email est obligatoire' };
    }
    
    // Si l'email ne correspond pas au format attendu
    if (!emailRegex.test(email)) {
        return { valid: false, message: 'Format d\'email invalide (ex: nom@domaine.com)' };
    }
    
    // Tout est bon
    return { valid: true, message: '' };
}

// ==============================================================
// 2. VALIDER UN PSEUDO
// ==============================================================
// Paramètre : pseudo (string) - le pseudo choisi par l'utilisateur
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validatePseudo(pseudo) {
    // ----------------------------------------------------------
    // Le pseudo peut contenir : lettres, chiffres, underscore (_), tiret (-)
    // Longueur : 3 à 50 caractères
    // Explication de l'expression régulière :
    //   ^ : début de la chaîne
    //   [a-zA-Z0-9_-] : lettres (minuscules/majuscules), chiffres, underscore, tiret
    //   {3,50} : entre 3 et 50 caractères
    //   $ : fin de la chaîne
    // ----------------------------------------------------------
    const pseudoRegex = /^[a-zA-Z0-9_-]{3,50}$/;
    
    if (!pseudo) {
        return { valid: false, message: 'Le pseudo est obligatoire' };
    }
    
    if (!pseudoRegex.test(pseudo)) {
        return { 
            valid: false, 
            message: 'Le pseudo doit contenir 3 à 50 caractères (lettres, chiffres, _, - uniquement)' 
        };
    }
    
    return { valid: true, message: '' };
}

// ==============================================================
// 3. VALIDER UN MOT DE PASSE (ROBUSTESSE)
// ==============================================================
// Paramètre : password (string) - le mot de passe à vérifier
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validatePasswordStrength(password) {
    // Vérifier que le mot de passe n'est pas vide
    if (!password) {
        return { valid: false, message: 'Le mot de passe est obligatoire' };
    }
    
    // ----------------------------------------------------------
    // RÈGLE 1 : Longueur minimale de 8 caractères
    // ----------------------------------------------------------
    if (password.length < 8) {
        return { valid: false, message: 'Le mot de passe doit contenir au moins 8 caractères' };
    }
    
    // ----------------------------------------------------------
    // RÈGLE 2 : Au moins une lettre majuscule (A-Z)
    // [A-Z] : recherche une lettre majuscule
    // .test(password) : retourne true si trouvé
    // ----------------------------------------------------------
    if (!/[A-Z]/.test(password)) {
        return { valid: false, message: 'Le mot de passe doit contenir au moins une lettre majuscule' };
    }
    
    // ----------------------------------------------------------
    // RÈGLE 3 : Au moins une lettre minuscule (a-z)
    // ----------------------------------------------------------
    if (!/[a-z]/.test(password)) {
        return { valid: false, message: 'Le mot de passe doit contenir au moins une lettre minuscule' };
    }
    
    // ----------------------------------------------------------
    // RÈGLE 4 : Au moins un chiffre (0-9)
    // ----------------------------------------------------------
    if (!/[0-9]/.test(password)) {
        return { valid: false, message: 'Le mot de passe doit contenir au moins un chiffre' };
    }
    
    // ----------------------------------------------------------
    // RÈGLE 5 : Au moins un caractère spécial
    // [!@#$%^&*()] : liste des caractères spéciaux autorisés
    // ----------------------------------------------------------
    if (!/[!@#$%^&*()]/.test(password)) {
        return { valid: false, message: 'Le mot de passe doit contenir au moins un caractère spécial (!@#$%^&*())' };
    }
    
    // Toutes les règles sont respectées
    return { valid: true, message: '' };
}

// ==============================================================
// 4. VALIDER UN MONTANT
// ==============================================================
// Paramètre : amount (number ou string) - le montant saisi
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validateAmount(amount) {
    // parseFloat : convertit la valeur en nombre décimal
    // Exemple : "45.90" → 45.90
    const numAmount = parseFloat(amount);
    
    // isNaN() : vérifie si la valeur n'est pas un nombre
    // NaN = Not a Number (pas un nombre)
    if (isNaN(numAmount)) {
        return { valid: false, message: 'Le montant doit être un nombre' };
    }
    
    // Vérifier que le montant est positif
    if (numAmount <= 0) {
        return { valid: false, message: 'Le montant doit être supérieur à zéro' };
    }
    
    // Vérifier que le montant n'est pas trop grand (10 millions max)
    if (numAmount > 9999999.99) {
        return { valid: false, message: 'Le montant est trop élevé (maximum 10 millions)' };
    }
    
    return { valid: true, message: '' };
}

// ==============================================================
// 5. VALIDER UNE DATE (format et non dans le futur)
// ==============================================================
// Paramètres :
//   date (string) - date au format YYYY-MM-DD
//   allowFuture (boolean) - true si on autorise les dates futures
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validateDate(date, allowFuture = false) {
    // Vérifier que la date n'est pas vide
    if (!date) {
        return { valid: false, message: 'La date est obligatoire' };
    }
    
    // ----------------------------------------------------------
    // Vérifier le format YYYY-MM-DD
    // \d{4} : 4 chiffres (année)
    // - : tiret
    // \d{2} : 2 chiffres (mois)
    // - : tiret
    // \d{2} : 2 chiffres (jour)
    // ----------------------------------------------------------
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
        return { valid: false, message: 'Format de date invalide (YYYY-MM-DD)' };
    }
    
    // Convertir la chaîne en objet Date JavaScript
    const selectedDate = new Date(date);
    
    // Obtenir la date d'aujourd'hui à minuit (00:00:00)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Si on n'autorise pas les dates futures et que la date choisie est après aujourd'hui
    if (!allowFuture && selectedDate > today) {
        return { valid: false, message: 'La date ne peut pas être dans le futur' };
    }
    
    return { valid: true, message: '' };
}

// ==============================================================
// 6. VALIDER UNE DATE LIMITE D'OBJECTIF (doit être dans le futur)
// ==============================================================
// Paramètre : deadline (string) - date limite au format YYYY-MM-DD
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validateDeadline(deadline) {
    // Vérifier que la date limite n'est pas vide
    if (!deadline) {
        return { valid: false, message: 'La date limite est obligatoire' };
    }
    
    // Vérifier le format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(deadline)) {
        return { valid: false, message: 'Format de date invalide (YYYY-MM-DD)' };
    }
    
    // Convertir en objet Date
    const selectedDate = new Date(deadline);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // La date limite doit être STRICTEMENT après aujourd'hui
    // (pas "aujourd'hui" car on ne peut pas atteindre un objectif le jour même)
    if (selectedDate <= today) {
        return { valid: false, message: 'La date limite doit être dans le futur' };
    }
    
    return { valid: true, message: '' };
}

// ==============================================================
// 7. VALIDER UN NOM (non vide, longueur raisonnable)
// ==============================================================
// Paramètres :
//   name (string) - le nom à valider
//   fieldName (string) - le nom du champ pour le message d'erreur
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validateName(name, fieldName = 'Le nom') {
    // trim() : supprime les espaces au début et à la fin
    if (!name || name.trim() === '') {
        return { valid: false, message: `${fieldName} est obligatoire` };
    }
    
    // Vérifier la longueur maximale
    if (name.length > 100) {
        return { valid: false, message: `${fieldName} est trop long (maximum 100 caractères)` };
    }
    
    return { valid: true, message: '' };
}

// ==============================================================
// 8. VALIDER LA CONFIRMATION DE MOT DE PASSE
// ==============================================================
// Paramètres :
//   password (string) - le nouveau mot de passe
//   confirmPassword (string) - la confirmation saisie
// Retourne : { valid: boolean, message: string }
// ==============================================================

function validatePasswordMatch(password, confirmPassword) {
    // Vérifier que la confirmation n'est pas vide
    if (!confirmPassword) {
        return { valid: false, message: 'Veuillez confirmer le mot de passe' };
    }
    
    // Vérifier que les deux mots de passe sont identiques
    if (password !== confirmPassword) {
        return { valid: false, message: 'Les mots de passe ne correspondent pas' };
    }
    
    return { valid: true, message: '' };
}

// ==============================================================
// 9. EXPORTER LES FONCTIONS (rendre disponibles globalement)
// ==============================================================
// window.NomFonction = NomFonction : rend la fonction accessible
// dans tous les autres scripts JavaScript de la page
// ==============================================================

window.validateEmail = validateEmail;
window.validatePseudo = validatePseudo;
window.validatePasswordStrength = validatePasswordStrength;
window.validateAmount = validateAmount;
window.validateDate = validateDate;
window.validateDeadline = validateDeadline;
window.validateName = validateName;
window.validatePasswordMatch = validatePasswordMatch;

// ===================================================================
// FIN DE validators.js
// ===================================================================