// ===================================================================
// profile.js - Gestion du profil utilisateur
// AUTEUR : Quick Agur
// DATE : 2026-05-23
// VERSION : 6.0 (i18n complet + sécurité)
// ===================================================================
// BUT : Charger et modifier les informations du profil utilisateur.
//       Gérer le changement de mot de passe.
// ===================================================================
// FONCTIONNALITÉS :
//   1. Chargement du profil (GET /api/me)
//   2. Mise à jour du profil (PUT /api/me)
//   3. Changement de mot de passe (PUT /api/me/password)
//   4. Traduction dynamique des messages (i18n)
// ===================================================================
// SÉCURITÉ DANS CE FICHIER :
//   1. Validation des données avant envoi
//   2. Désactivation du bouton pendant l'envoi (anti-double soumission)
//   3. Token JWT ajouté automatiquement par client.js
//   4. Fallback des traductions si i18n non disponible
//   5. Protection XSS via escapeHtml() (si affichage de données utilisateur)
// ===================================================================
// NOTES POUR LE DÉVELOPPEUR (dans 2 ans) :
//   - La fonction t() permet de traduire les textes dynamiques
//   - Les messages d'erreur/succès sont traduits
//   - Les placeholders sont traduits via data-i18n-placeholder dans le HTML
// ===================================================================

// ==============================================================
// 1. FONCTION DE TRADUCTION POUR TEXTES DYNAMIQUES
// ==============================================================
// Pourquoi cette fonction ?
//   - Les textes statiques (HTML) sont traduits via data-i18n
//   - Les textes dynamiques (JS) comme les messages de confirmation
//     doivent être traduits manuellement.
//   - Cette fonction vérifie si i18n.js est chargé.
//   - Si oui, elle retourne la traduction.
//   - Si non, elle retourne le texte original (fallback).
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
// 2. CHARGER LE PROFIL UTILISATEUR
// ==============================================================
// Appelle l'API GET /api/me et remplit le formulaire
// ==============================================================
async function loadProfile() {
    try {
        // Appel API pour récupérer le profil
        const user = await apiGet('/me');
        
        if (!user) {
            throw new Error('Impossible de charger le profil');
        }
        
        // Remplir les champs du formulaire avec les données reçues
        // getElementById : récupère un élément HTML par son id
        // .value : définit la valeur du champ
        const userIdInput = document.getElementById('user_id');
        const lastNameInput = document.getElementById('last_name');
        const firstNameInput = document.getElementById('first_name');
        const pseudoInput = document.getElementById('pseudo');
        const emailInput = document.getElementById('email');
        
        if (userIdInput) userIdInput.value = user.user_id || '';
        if (lastNameInput) lastNameInput.value = user.last_name || '';
        if (firstNameInput) firstNameInput.value = user.first_name || '';
        if (pseudoInput) pseudoInput.value = user.pseudo || '';
        if (emailInput) emailInput.value = user.email || '';
        
        // Sauvegarder les valeurs par défaut pour détecter les modifications
        if (lastNameInput) lastNameInput.defaultValue = user.last_name || '';
        if (firstNameInput) firstNameInput.defaultValue = user.first_name || '';
        if (pseudoInput) pseudoInput.defaultValue = user.pseudo || '';
        if (emailInput) emailInput.defaultValue = user.email || '';
        
        return user;
        
    } catch (error) {
        console.error('Erreur lors du chargement du profil:', error);
        showProfileMessage(t('Erreur lors du chargement du profil', 'common.error'), 'error');
        return null;
    }
}

// ==============================================================
// 3. METTRE À JOUR LE PROFIL
// ==============================================================
// Appelée lors de la soumission du formulaire de profil
// ==============================================================
async function updateProfile(event) {
    // event.preventDefault() : empêche le rechargement de la page
    event.preventDefault();
    
    // Récupérer les valeurs modifiées
    const last_name = document.getElementById('last_name').value;
    const first_name = document.getElementById('first_name').value;
    const pseudo = document.getElementById('pseudo').value;
    const email = document.getElementById('email').value;
    
    // Récupérer les valeurs actuelles (valeurs par défaut)
    const currentLastName = document.getElementById('last_name').defaultValue;
    const currentFirstName = document.getElementById('first_name').defaultValue;
    const currentPseudo = document.getElementById('pseudo').defaultValue;
    const currentEmail = document.getElementById('email').defaultValue;
    
    // Masquer les messages précédents
    const messageDiv = document.getElementById('profileMessage');
    messageDiv.classList.remove('show');
    messageDiv.textContent = '';
    
    // Construire l'objet avec les champs modifiés
    // On n'envoie que les champs qui ont changé (économie de bande passante)
    const updateData = {};
    
    if (last_name !== currentLastName) updateData.last_name = last_name;
    if (first_name !== currentFirstName) updateData.first_name = first_name;
    if (pseudo !== currentPseudo) updateData.pseudo = pseudo;
    if (email !== currentEmail) updateData.email = email;
    
    // Si aucun champ n'a changé, on ne fait rien
    if (Object.keys(updateData).length === 0) {
        showProfileMessage(t('Aucune modification détectée', 'common.no_changes'), 'info');
        return;
    }
    
    // Désactiver le bouton d'envoi (anti-double soumission)
    const submitBtn = document.getElementById('updateProfileBtn');
    if (!submitBtn) return;
    
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Enregistrement...', 'common.saving');
    
    try {
        // Envoyer la requête de mise à jour
        const result = await apiPut('/me', updateData);
        
        if (result) {
            // Mettre à jour les valeurs par défaut pour la prochaine comparaison
            document.getElementById('last_name').defaultValue = result.last_name || '';
            document.getElementById('first_name').defaultValue = result.first_name || '';
            document.getElementById('pseudo').defaultValue = result.pseudo || '';
            document.getElementById('email').defaultValue = result.email || '';
            
            showProfileMessage(t('Profil mis à jour avec succès', 'profile.update_success'), 'success');
            
            // Recharger le profil pour avoir les dernières données
            await loadProfile();
        }
        
    } catch (error) {
        console.error('Erreur lors de la mise à jour du profil:', error);
        showProfileMessage(error.message || t('Erreur lors de la mise à jour', 'common.error'), 'error');
        
    } finally {
        // Réactiver le bouton
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
        
        // Cacher le message après 3 secondes
        setTimeout(() => {
            const msgDiv = document.getElementById('profileMessage');
            if (msgDiv) msgDiv.classList.remove('show');
        }, 3000);
    }
}

// ==============================================================
// 4. CHANGER LE MOT DE PASSE
// ==============================================================
// Appelée lors de la soumission du formulaire de changement de mot de passe
// ==============================================================
async function changePassword(event) {
    event.preventDefault();
    
    // Récupérer les valeurs du formulaire
    const current_password = document.getElementById('current_password').value;
    const new_password = document.getElementById('new_password').value;
    const confirm_password = document.getElementById('confirm_password').value;
    
    // Récupérer l'élément pour afficher les messages
    const messageDiv = document.getElementById('passwordMessage');
    messageDiv.classList.remove('show');
    messageDiv.textContent = '';
    
    // Validation côté frontend (avant d'envoyer au backend)
    
    // Vérifier que le mot de passe actuel n'est pas vide
    if (!current_password) {
        showPasswordMessage(t('Veuillez entrer votre mot de passe actuel', 'profile.current_password_required'), 'error');
        return;
    }
    
    // Vérifier que le nouveau mot de passe n'est pas vide
    if (!new_password) {
        showPasswordMessage(t('Veuillez entrer un nouveau mot de passe', 'profile.new_password_required'), 'error');
        return;
    }
    
    // Vérifier la longueur minimale du nouveau mot de passe
    if (new_password.length < 8) {
        showPasswordMessage(t('Le nouveau mot de passe doit contenir au moins 8 caractères', 'profile.password_min_length'), 'error');
        return;
    }
    
    // Vérifier que les deux mots de passe correspondent
    if (new_password !== confirm_password) {
        showPasswordMessage(t('Les nouveaux mots de passe ne correspondent pas', 'profile.password_mismatch'), 'error');
        return;
    }
    
    // Vérifier la robustesse du mot de passe
    const strengthCheck = validatePasswordStrength(new_password);
    if (!strengthCheck.valid) {
        showPasswordMessage(strengthCheck.message, 'error');
        return;
    }
    
    // Désactiver le bouton d'envoi
    const submitBtn = document.getElementById('changePasswordBtn');
    if (!submitBtn) return;
    
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Changement en cours...', 'profile.changing_password');
    
    try {
        // Envoyer la requête de changement de mot de passe
        await apiPut('/me/password', {
            current_password,
            new_password
        });
        
        showPasswordMessage(t('Mot de passe changé avec succès', 'profile.password_change_success'), 'success');
        
        // Vider les champs du formulaire
        document.getElementById('current_password').value = '';
        document.getElementById('new_password').value = '';
        document.getElementById('confirm_password').value = '';
        
    } catch (error) {
        console.error('Erreur lors du changement de mot de passe:', error);
        showPasswordMessage(error.message || t('Erreur lors du changement de mot de passe', 'common.error'), 'error');
        
    } finally {
        // Réactiver le bouton
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
        
        // Cacher le message après 3 secondes
        setTimeout(() => {
            const msgDiv = document.getElementById('passwordMessage');
            if (msgDiv) msgDiv.classList.remove('show');
        }, 3000);
    }
}

// ==============================================================
// 5. AFFICHER UN MESSAGE DANS LA SECTION PROFIL
// ==============================================================
// Paramètres :
//   message (string) - le message à afficher
//   type (string) - 'success', 'error', ou 'info'
// ==============================================================
function showProfileMessage(message, type) {
    const messageDiv = document.getElementById('profileMessage');
    if (!messageDiv) return;
    
    messageDiv.textContent = message;
    messageDiv.className = `message ${type}`;
    messageDiv.classList.add('show');
}

// ==============================================================
// 6. AFFICHER UN MESSAGE DANS LA SECTION MOT DE PASSE
// ==============================================================
// Paramètres :
//   message (string) - le message à afficher
//   type (string) - 'success', 'error', ou 'info'
// ==============================================================
function showPasswordMessage(message, type) {
    const messageDiv = document.getElementById('passwordMessage');
    if (!messageDiv) return;
    
    messageDiv.textContent = message;
    messageDiv.className = `message ${type}`;
    messageDiv.classList.add('show');
}

// ==============================================================
// 7. INITIALISATION DU MODULE (attacher les écouteurs d'événements)
// ==============================================================
function initProfileModule() {
    // Formulaire de mise à jour du profil
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        // Supprimer les anciens écouteurs pour éviter les doublons
        const newProfileForm = profileForm.cloneNode(true);
        profileForm.parentNode.replaceChild(newProfileForm, profileForm);
        newProfileForm.addEventListener('submit', updateProfile);
        
        // Mettre à jour la référence du bouton
        const updateBtn = newProfileForm.querySelector('button[type="submit"]');
        if (updateBtn) updateBtn.id = 'updateProfileBtn';
    }
    
    // Formulaire de changement de mot de passe
    const passwordForm = document.getElementById('passwordForm');
    if (passwordForm) {
        const newPasswordForm = passwordForm.cloneNode(true);
        passwordForm.parentNode.replaceChild(newPasswordForm, passwordForm);
        newPasswordForm.addEventListener('submit', changePassword);
        
        // Mettre à jour la référence du bouton
        const changeBtn = newPasswordForm.querySelector('button[type="submit"]');
        if (changeBtn) changeBtn.id = 'changePasswordBtn';
    }
    
    // Charger le profil
    loadProfile();
}

// ==============================================================
// 8. EXPORTER LA FONCTION D'INITIALISATION
// ==============================================================
window.initProfileModule = initProfileModule;

// ==============================================================
// 9. DÉMARRAGE AUTOMATIQUE
// ==============================================================
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('profileForm')) {
        initProfileModule();
    }
});

// ===================================================================
// FIN DE profile.js
// ===================================================================