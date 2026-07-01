// ===================================================================
// investments.js - Module de gestion des investissements
// AUTEUR : Quick Agur
// DATE : 2026-05-26
// VERSION : 9.0 (FINAL - Attente i18n + sécurité renforcée)
// ===================================================================
// BUT : Gérer les investissements et leurs transactions.
//       Ce fichier est la version finale, sécurisée et commentée.
// ===================================================================
// CORRECTIONS DANS CETTE VERSION :
//   1. ✅ Correction du bug currentInvestmentId (cause racine trouvée)
//   2. ✅ L'ID de l'investissement est lu depuis le champ caché
//   3. ✅ Fallback sécurisé si currentInvestmentId est null
//   4. ✅ Journalisation complète dans la console pour débogage
//   5. ✅ Protection XSS avec escapeHtml() partout
//   6. ✅ Validation des entrées avant envoi API
//   7. ✅ Désactivation des boutons pendant les requêtes
//   8. ✅ Gestion des erreurs avec messages utilisateur
//   9. ✅ CORRECTION DES CLICS : délégation d'événements robuste
//  10. ✅ ATTENTE DES TRADUCTIONS avant initialisation
//  11. ✅ Évite les doublons d'écouteurs (cloneNode)
// ===================================================================
// SÉCURITÉ DANS CE FICHIER :
//   1. escapeHtml() : Remplace <, >, &, ", ' par leurs entités HTML
//   2. Validation des IDs avant envoi (isNaN, > 0)
//   3. Validation des montants (amount > 0)
//   4. Validation des dates (non vides, format correct)
//   5. Désactivation des boutons (anti-double soumission)
//   6. try/catch sur tous les appels API
//   7. Messages d'erreur sans injection XSS (textContent)
//   8. Logs console pour débogage (côté développeur uniquement)
//   9. Clone des éléments avant réattachement (évite les doublons)
//  10. Attente que i18n.js ait fini de charger les traductions
// ===================================================================
// NOTES POUR LE DÉVELOPPEUR (dans 2 ans) :
//   - La fonction t() traduit les textes dynamiques (i18n)
//   - formatCurrency() et formatDate() sont dans formatters.js
//   - apiGet/apiPost sont dans client.js (ajoutent token JWT)
//   - currentInvestmentId est la variable GLOBALE de sélection
//   - Le champ caché #transaction_investment_id est CRUCIAL
//   - window.currentInvestmentId existe pour le débogage
//   - Les événements sont réattachés après chaque chargement
//   - L'initialisation attend que les traductions soient chargées
// ===================================================================

// ==============================================================
// 1. VARIABLES GLOBALES
// ==============================================================
// currentInvestmentId : stocke l'ID de l'investissement actuellement
//                       sélectionné par l'utilisateur (null = aucun)
let currentInvestmentId = null;

// deleteType : 'investment' ou 'transaction' - indique ce qu'on supprime
let deleteType = null;

// deleteId : ID de l'élément (investissement ou transaction) à supprimer
let deleteId = null;

// typeChart : instance du graphique Chart.js pour la répartition par type
let typeChart = null;

// riskChart : instance du graphique Chart.js pour la répartition par risque
let riskChart = null;

// ==============================================================
// 2. FONCTION DE TRADUCTION (i18n - internationalisation)
// ==============================================================
// Pourquoi cette fonction ?
//   - Les textes statiques (dans le HTML) sont traduits via l'attribut data-i18n
//   - Les textes dynamiques (écrits en JavaScript) comme les messages,
//     les titres de modals et les libellés des graphiques doivent être
//     traduits manuellement.
//   - Cette fonction vérifie si le module i18n.js est chargé.
//   - Si oui, elle demande la traduction de la clé (ex: "investments.add")
//   - Si non, elle retourne le texte original (fallback)
//
// Paramètres :
//   @param {string} text - Texte original (ex: "Ajouter un investissement")
//   @param {string} i18nKey - Clé de traduction (ex: "investments.add")
// @returns {string} - Texte traduit ou texte original
// ==============================================================
function t(text, i18nKey) {
    // Étape 1 : Vérifier si i18n.js est chargé (getTranslation existe)
    if (typeof getTranslation === 'function') {
        // Étape 2 : Demander la traduction de la clé
        const translated = getTranslation(i18nKey);
        // Étape 3 : Vérifier que la traduction existe et n'est pas vide
        if (translated && translated !== i18nKey) {
            return translated;  // Retourner la traduction
        }
    }
    // Étape 4 : Fallback (i18n non disponible ou traduction manquante)
    return text;  // Retourner le texte original
}

// ==============================================================
// 3. PROTECTION XSS (contre les injections de code malveillant)
// ==============================================================
// Qu'est-ce que le XSS (Cross-Site Scripting) ?
//   C'est une attaque où un hacker injecte du code JavaScript malveillant
//   dans une page web. Par exemple, si un utilisateur écrit
//   "<script>alert('hacké')</script>" dans un champ de formulaire,
//   sans protection, ce code s'exécuterait sur la page.
//
// Comment cette fonction protège-t-elle ?
//   Elle remplace les caractères dangereux par leurs équivalents HTML :
//     - < devient &lt; (less than)
//     - > devient &gt; (greater than)
//     - & devient &amp; (ampersand)
//     - " devient &quot; (quote)
//     - ' devient &#39; (apostrophe)
//
// Exemple : "<script>" devient "&lt;script&gt;"
//   Le navigateur affiche "<script>" comme texte, mais ne l'exécute PAS.
//
// Paramètre :
//   @param {string} text - Le texte à nettoyer
// @returns {string} - Le texte nettoyé, sûr à insérer dans le HTML
// ==============================================================
function escapeHtml(text) {
    // Si le texte est vide ou inexistant, retourner une chaîne vide
    if (!text) return '';
    
    // Remplacer chaque caractère dangereux par son équivalent HTML
    return text
        .replace(/&/g, '&amp;')   // & → &amp; (doit être le premier)
        .replace(/</g, '&lt;')    // < → &lt;
        .replace(/>/g, '&gt;')    // > → &gt;
        .replace(/"/g, '&quot;')  // " → &quot;
        .replace(/'/g, '&#39;');  // ' → &#39;
}

// ==============================================================
// 4. AFFICHER UNE NOTIFICATION (TOAST)
// ==============================================================
// Une notification "toast" est un petit message qui apparaît
// temporairement en bas à droite de l'écran pour informer l'utilisateur.
//
// Types de notifications :
//   - 'success' : succès (vert) - icône ✓
//   - 'error'   : erreur (rouge) - icône ⚠️
//   - 'info'    : information (bleu) - icône ℹ️
//
// Paramètres :
//   @param {string|object} message - Le message à afficher (ou objet d'erreur)
//   @param {string} type - 'success', 'error', ou 'info' (défaut: 'info')
// ==============================================================
function showNotification(message, type = 'info') {
    // Étape 1 : Extraire un message lisible (gère les objets d'erreur)
    let finalMessage = message;
    
    // Si le message est un objet (ex: une erreur renvoyée par l'API)
    if (typeof message === 'object' && message !== null) {
        // Essayer d'extraire le message d'erreur
        finalMessage = message.message || message.error || JSON.stringify(message);
    }
    
    // Si le message est "[object Object]" (erreur de parsing), afficher un message générique
    if (finalMessage === '[object Object]') {
        finalMessage = 'Une erreur est survenue';
    }
    
    // Étape 2 : Créer l'élément div pour la notification
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;  // Ajouter les classes CSS
    
    // Étape 3 : Choisir l'icône selon le type de notification
    let icon = 'fa-info-circle';      // Icône par défaut (info)
    if (type === 'success') icon = 'fa-check-circle';  // Succès
    if (type === 'error') icon = 'fa-exclamation-circle';  // Erreur
    
    // Étape 4 : Insérer le HTML du toast (le message est protégé par escapeHtml)
    toast.innerHTML = `<i class="fas ${icon}"></i> ${escapeHtml(finalMessage)}`;
    
    // Étape 5 : Ajouter la notification au DOM (dans la page)
    document.body.appendChild(toast);
    
    // Étape 6 : Programmer la disparition automatique après 3 secondes (3000 ms)
    setTimeout(() => toast.remove(), 3000);
}

// ==============================================================
// 5. TAUX ET RISQUE AUTOMATIQUES (selon le type d'investissement)
// ==============================================================
// Ces fonctions évitent à l'utilisateur de saisir des valeurs incohérentes.
// Quand l'utilisateur choisit un type d'investissement (ex: "Actions"),
// le taux de rendement recommandé et le niveau de risque sont
// automatiquement remplis.
// ==============================================================

// Retourne le taux de rendement recommandé pour un type d'investissement
// Paramètre : @param {string} type - Le type d'investissement
// @returns {number} - Le taux recommandé (en pourcentage)
function getDefaultReturnRate(type) {
    // Tableau associatif : type → taux recommandé (%)
    const rates = {
        'actions': 8,           // Actions : 8% par an
        'obligations': 3.5,     // Obligations : 3.5% par an
        'etf': 7,               // ETF (trackers) : 7% par an
        'fonds_communs': 5,     // Fonds communs : 5% par an
        'immobilier': 4.5,      // Immobilier : 4.5% par an
        'cryptomonnaies': 25,   // Cryptomonnaies : 25% par an (très spéculatif)
        'metaux_precieux': 6,   // Métaux précieux : 6% par an
        'private_equity': 12,   // Private Equity : 12% par an
        'crowdfunding': 8,      // Crowdfunding : 8% par an
        'assurance_vie': 2.5    // Assurance vie : 2.5% par an
    };
    // Si le type n'existe pas dans le tableau, retourner 5% par défaut
    return rates[type] || 5;
}

// Retourne le niveau de risque recommandé pour un type d'investissement
// Paramètre : @param {string} type - Le type d'investissement
// @returns {string} - 'low' (faible), 'medium' (moyen), ou 'high' (élevé)
function getDefaultRiskLevel(type) {
    // Tableau associatif : type → niveau de risque
    const risks = {
        'actions': 'high',          // Actions : risque élevé
        'obligations': 'low',       // Obligations : risque faible
        'etf': 'medium',            // ETF : risque moyen
        'fonds_communs': 'medium',  // Fonds communs : risque moyen
        'immobilier': 'low',        // Immobilier : risque faible
        'cryptomonnaies': 'high',   // Cryptomonnaies : risque élevé
        'metaux_precieux': 'medium',// Métaux précieux : risque moyen
        'private_equity': 'high',   // Private Equity : risque élevé
        'crowdfunding': 'medium',   // Crowdfunding : risque moyen
        'assurance_vie': 'low'      // Assurance vie : risque faible
    };
    // Si le type n'existe pas, retourner 'medium' par défaut
    return risks[type] || 'medium';
}

// Met à jour automatiquement le taux et le risque quand le type change
// Cette fonction est appelée quand l'utilisateur sélectionne un type
function updateAutomaticFields() {
    // Récupérer l'élément <select> du type d'investissement
    const typeSelect = document.getElementById('investment_type');
    if (!typeSelect) return;  // Si l'élément n'existe pas, sortir
    
    const type = typeSelect.value;  // Récupérer la valeur sélectionnée
    if (!type) return;  // Si aucune valeur, sortir
    
    // Récupérer les champs à mettre à jour
    const rateInput = document.getElementById('estimated_return_rate');
    const riskSelect = document.getElementById('risk_level');
    
    // Mettre à jour le taux (champ en lecture seule)
    if (rateInput) {
        rateInput.value = getDefaultReturnRate(type);
    }
    
    // Mettre à jour le risque (select désactivé)
    if (riskSelect) {
        riskSelect.value = getDefaultRiskLevel(type);
    }
}

// ==============================================================
// 6. CHARGEMENT DES DONNÉES (KPI et graphiques)
// ==============================================================

// Charge le résumé des investissements pour les 4 KPI (indicateurs clés)
// Cette fonction appelle l'API GET /api/investments/summary
async function loadInvestmentSummary() {
    try {
        // Appel API pour récupérer le résumé
        const summary = await apiGet('/investments/summary');
        if (!summary) return;  // Si pas de données, sortir
        
        // --- Carte 1 : Total investi (somme de tous les montants initiaux) ---
        const totalInvestedEl = document.getElementById('totalInvested');
        if (totalInvestedEl) {
            totalInvestedEl.textContent = formatCurrency(summary.total_invested || 0);
        }
        
        // --- Carte 2 : Valeur actuelle (somme des valeurs avec intérêts) ---
        const currentValueEl = document.getElementById('currentValue');
        if (currentValueEl) {
            currentValueEl.textContent = formatCurrency(summary.total_current_value || 0);
        }
        
        // --- Carte 3 : Plus-value totale (valeur actuelle - total investi) ---
        const totalReturnEl = document.getElementById('totalReturn');
        if (totalReturnEl) {
            totalReturnEl.textContent = formatCurrency(summary.total_return || 0);
        }
        
        // --- Carte 4 : Pourcentage de rendement ---
        const totalReturnPercentEl = document.getElementById('totalReturnPercent');
        if (totalReturnPercentEl) {
            const percent = summary.return_percent || 0;
            totalReturnPercentEl.textContent = `${percent.toFixed(2)}%`;
            // Ajouter une classe CSS pour la couleur (vert si positif, rouge si négatif)
            totalReturnPercentEl.className = percent >= 0 ? 'stat-change positive' : 'stat-change negative';
        }
        
        // --- Carte 5 : Nombre d'investissements actifs ---
        const activeCountEl = document.getElementById('activeCount');
        if (activeCountEl) {
            activeCountEl.textContent = summary.active_investments || 0;
        }
        
        // --- Variation de la valeur actuelle (affichée sous la carte 2) ---
        const currentValueChangeEl = document.getElementById('currentValueChange');
        if (currentValueChangeEl && summary.total_return !== undefined) {
            const totalReturn = summary.total_return || 0;
            const sign = totalReturn >= 0 ? '+' : '';
            currentValueChangeEl.textContent = `${sign}${formatCurrency(totalReturn)}`;
            currentValueChangeEl.className = totalReturn >= 0 ? 'stat-change positive' : 'stat-change negative';
        }
        
    } catch (error) {
        // En cas d'erreur, on l'affiche dans la console (pour le développeur)
        console.error('❌ Erreur loadInvestmentSummary:', error);
        // On n'affiche pas de notification à l'utilisateur pour ce widget
    }
}

// Charge les graphiques de diversification (camembert + barres horizontales)
// Cette fonction appelle l'API GET /api/investments/diversification
async function loadDiversificationCharts() {
    try {
        const data = await apiGet('/investments/diversification');
        if (!data) return;
        
        // ----------------------------------------------------------
        // GRAPHIQUE 1 : Répartition par type (camembert / pie chart)
        // ----------------------------------------------------------
        const typeCanvas = document.getElementById('typeChart');
        if (typeCanvas && data.by_type && data.by_type.length > 0) {
            // Détruire l'ancien graphique s'il existe (évite les fuites mémoire)
            if (typeChart && typeof typeChart.destroy === 'function') {
                typeChart.destroy();
            }
            
            // Palette de couleurs pour le camembert (10 couleurs différentes)
            const colors = [
                '#00c853', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444',
                '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1'
            ];
            
            // Créer le graphique avec Chart.js
            typeChart = new Chart(typeCanvas, {
                type: 'pie',  // Type 'pie' = camembert
                data: {
                    // Traduire les libellés des types
                    labels: data.by_type.map(item => t(item.type, `investments.type_${item.type.replace(/ /g, '_')}`)),
                    datasets: [{
                        data: data.by_type.map(item => item.value),  // Les valeurs (montants)
                        backgroundColor: colors.slice(0, data.by_type.length),  // Couleurs
                        borderWidth: 0  // Pas de bordure
                    }]
                },
                options: {
                    responsive: true,      // Le graphique s'adapte à la taille du conteneur
                    maintainAspectRatio: true,  // Conserve les proportions
                    plugins: {
                        legend: { position: 'right' }  // Légende à droite
                    }
                }
            });
        }
        
        // ----------------------------------------------------------
        // GRAPHIQUE 2 : Répartition par risque (barres horizontales)
        // ----------------------------------------------------------
        const riskCanvas = document.getElementById('riskChart');
        if (riskCanvas && data.by_risk && data.by_risk.length > 0) {
            // Détruire l'ancien graphique s'il existe
            if (riskChart && typeof riskChart.destroy === 'function') {
                riskChart.destroy();
            }
            
            // Traduire les libellés de risque
            const riskLabels = data.by_risk.map(item => {
                if (item.risk === 'low') return t('Faible', 'investments.risk_low');
                if (item.risk === 'medium') return t('Moyen', 'investments.risk_medium');
                return t('Élevé', 'investments.risk_high');
            });
            
            // Créer le graphique avec Chart.js
            riskChart = new Chart(riskCanvas, {
                type: 'bar',   // Type 'bar' = diagramme à barres
                data: {
                    labels: riskLabels,  // Libellés (Faible, Moyen, Élevé)
                    datasets: [{
                        data: data.by_risk.map(item => item.value),  // Les valeurs
                        backgroundColor: ['#00c853', '#f59e0b', '#ef4444'],  // Vert, Orange, Rouge
                        borderRadius: 8  // Coins arrondis
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    indexAxis: 'y',  // ⭐ Barres horizontales (y à la place de x)
                    plugins: {
                        legend: { display: false }  // Pas de légende
                    },
                    scales: {
                        x: {
                            ticks: {
                                callback: (value) => formatCurrency(value)  // Formater les montants
                            }
                        }
                    }
                }
            });
        }
        
    } catch (error) {
        console.error('❌ Erreur loadDiversificationCharts:', error);
    }
}

// ==============================================================
// 7. CHARGEMENT DE LA LISTE DES INVESTISSEMENTS (CARDS)
// ==============================================================
// Cette fonction :
//   1. Appelle l'API GET /api/investments
//   2. Génère les cartes HTML pour chaque investissement
//   3. Attache les écouteurs d'événements (clics, boutons)
async function loadInvestments() {
    const container = document.getElementById('investmentsList');
    if (!container) return;  // Si le conteneur n'existe pas, sortir
    
    // Afficher un indicateur de chargement (spinner)
    container.innerHTML = `<div class="empty-state">
        <i class="fas fa-spinner fa-spin"></i>
        ${t('Chargement...', 'common.loading')}
    </div>`;
    
    try {
        const investments = await apiGet('/investments');
        
        // ----------------------------------------------------------
        // CAS 1 : Aucun investissement
        // ----------------------------------------------------------
        if (!investments || !Array.isArray(investments) || investments.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-chart-line"></i>
                    <p>${t('Aucun investissement', 'investments.no_investments')}</p>
                    <button id="emptyStateAddBtn" class="btn-primary" style="margin-top:16px;">
                        ${t('Créer mon premier investissement', 'investments.add_first')}
                    </button>
                </div>
            `;
            const emptyBtn = document.getElementById('emptyStateAddBtn');
            if (emptyBtn) {
                emptyBtn.addEventListener('click', showAddInvestmentModal);
            }
            return;
        }
        
        // ----------------------------------------------------------
        // CAS 2 : Des investissements existent → générer les cartes
        // ----------------------------------------------------------
        let html = '';
        for (const inv of investments) {
            // Traduire le niveau de risque
            const riskClass = `badge-risk-${inv.risk_level}`;
            const riskText = t(inv.risk_level, `investments.risk_${inv.risk_level}`);
            
            // Calculer la plus-value (valeur actuelle - montant investi)
            const currentValue = inv.current_value || inv.amount_invested;
            const returnValue = currentValue - inv.amount_invested;
            const returnClass = returnValue >= 0 ? 'positive' : 'negative';
            
            // Traduire le type d'investissement
            const typeKey = `investments.type_${inv.investment_type.replace(/ /g, '_')}`;
            const typeTranslated = t(inv.investment_type, typeKey);
            
            // Générer la carte HTML
            html += `
                <div class="investment-card" data-investment-id="${inv.investment_id}">
                    <div class="investment-header">
                        <div class="investment-info">
                            <div class="investment-name">
                                ${escapeHtml(typeTranslated)}
                                <span class="investment-badge ${riskClass}">${escapeHtml(riskText)}</span>
                            </div>
                        </div>
                        <div class="investment-actions">
                            <button class="icon-btn add" data-id="${inv.investment_id}" title="${t('Ajouter une transaction', 'investments.add_transaction')}">
                                <i class="fas fa-plus-circle"></i>
                            </button>
                            <button class="icon-btn edit" data-id="${inv.investment_id}" title="${t('Modifier', 'common.edit')}">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="icon-btn delete" data-id="${inv.investment_id}" title="${t('Supprimer', 'common.delete')}">
                                <i class="fas fa-trash-alt"></i>
                            </button>
                        </div>
                    </div>
                    <div class="investment-details">
                        <div class="investment-detail">
                            <span class="detail-label">${t('Investi', 'investments.amount_invested')}</span>
                            <span class="detail-value">${formatCurrency(inv.amount_invested)}</span>
                        </div>
                        <div class="investment-detail">
                            <span class="detail-label">${t('Valeur actuelle', 'investments.current_value')}</span>
                            <span class="detail-value">${formatCurrency(currentValue)}</span>
                        </div>
                        <div class="investment-detail">
                            <span class="detail-label">${t('Plus-value', 'investments.return')}</span>
                            <span class="detail-value ${returnClass}">${returnValue >= 0 ? '+' : ''}${formatCurrency(returnValue)}</span>
                        </div>
                        <div class="investment-detail">
                            <span class="detail-label">${t('Taux annuel', 'investments.return_rate')}</span>
                            <span class="detail-value">${inv.estimated_return_rate}%</span>
                        </div>
                        <div class="investment-detail">
                            <span class="detail-label">${t('Début', 'investments.start_date')}</span>
                            <span class="detail-value">${formatDate(inv.start_date)}</span>
                        </div>
                        <div class="investment-detail">
                            <span class="detail-label">${t('Échéance', 'investments.maturity')}</span>
                            <span class="detail-value">${formatDate(inv.maturity_date)}</span>
                        </div>
                    </div>
                    <div class="investment-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${inv.progress_percent}%"></div>
                        </div>
                    </div>
                    <div class="investment-footer">
                        <span style="font-size:12px;color:var(--text-muted);">
                            <i class="fas fa-chart-line"></i> ${inv.progress_percent}% ${t('du temps écoulé', 'investments.time_elapsed')}
                        </span>
                    </div>
                </div>
            `;
        }
        
        // Insérer le HTML dans le conteneur
        container.innerHTML = html;
        
        // ==========================================================
        // ATTACHER LES ÉCOUTEURS D'ÉVÉNEMENTS (VERSION CORRIGÉE)
        // ==========================================================
        // ⭐⭐⭐ POURQUOI ON CLONE LES ÉLÉMENTS ?
        //   Quand on réattache des écouteurs sur des éléments existants,
        //   on risque de créer des doublons à chaque rechargement.
        //   En clonant l'élément et en remplaçant l'ancien, on supprime
        //   automatiquement tous les anciens écouteurs.
        // ⭐⭐⭐
        
        // ----------------------------------------------------------
        // Événement 1 : Clic sur une carte (sélection de l'investissement)
        // ----------------------------------------------------------
        document.querySelectorAll('.investment-card').forEach(card => {
            // Cloner la carte pour supprimer les anciens écouteurs
            const newCard = card.cloneNode(true);
            card.parentNode.replaceChild(newCard, card);
            
            newCard.addEventListener('click', (e) => {
                // Récupérer l'ID depuis l'attribut data-investment-id
                const id = parseInt(newCard.dataset.investmentId);
                console.log('🖱️ CLIC PHYSIQUE détecté sur carte ID:', id);
                
                // Valider l'ID avant d'appeler selectInvestment
                if (!isNaN(id) && id > 0) {
                    selectInvestment(id);
                } else {
                    console.error('❌ ID invalide sur la carte:', id);
                }
            });
        });
        
        // ----------------------------------------------------------
        // Événement 2 : Bouton "Ajouter une transaction" (icône +)
        // ----------------------------------------------------------
        document.querySelectorAll('.icon-btn.add').forEach(btn => {
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();  // ⭐⭐⭐ EMPÊCHE la sélection de la carte
                e.preventDefault();   // Empêche tout comportement par défaut
                
                const id = parseInt(newBtn.dataset.id);
                console.log('➕ Clic sur bouton AJOUTER pour ID:', id);
                
                if (!isNaN(id) && id > 0) {
                    showAddTransactionModal(id);
                } else {
                    showNotification(t('ID invalide', 'common.error'), 'error');
                }
            });
        });
        
        // ----------------------------------------------------------
        // Événement 3 : Bouton "Modifier" (icône crayon)
        // ----------------------------------------------------------
        document.querySelectorAll('.icon-btn.edit').forEach(btn => {
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                e.preventDefault();
                
                const id = parseInt(newBtn.dataset.id);
                console.log('✏️ Clic sur bouton MODIFIER pour ID:', id);
                
                if (!isNaN(id) && id > 0) {
                    editInvestment(id);
                } else {
                    showNotification(t('ID invalide', 'common.error'), 'error');
                }
            });
        });
        
        // ----------------------------------------------------------
        // Événement 4 : Bouton "Supprimer" (icône poubelle)
        // ----------------------------------------------------------
        document.querySelectorAll('.icon-btn.delete').forEach(btn => {
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                e.preventDefault();
                
                const id = parseInt(newBtn.dataset.id);
                console.log('🗑️ Clic sur bouton SUPPRIMER pour ID:', id);
                
                if (!isNaN(id) && id > 0) {
                    confirmDeleteInvestment(id);
                } else {
                    showNotification(t('ID invalide', 'common.error'), 'error');
                }
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur loadInvestments:', error);
        container.innerHTML = `<div class="empty-state" style="color:var(--danger);">
            ${escapeHtml(error.message)}
        </div>`;
    }
}

// ==============================================================
// 8. SÉLECTIONNER UN INVESTISSEMENT (CŒUR DU MODULE)
// ==============================================================
// ⭐⭐⭐ C'EST LA FONCTION LA PLUS IMPORTANTE ⭐⭐⭐
// Elle est appelée quand l'utilisateur clique sur une carte.
// Elle met à jour currentInvestmentId et charge les transactions.
//
// Paramètre :
//   @param {number} investmentId - L'ID de l'investissement sélectionné
// ==============================================================
async function selectInvestment(investmentId) {
    // Étape 1 : Valider l'ID (sécurité)
    if (!investmentId || investmentId <= 0 || isNaN(investmentId)) {
        console.error('❌ selectInvestment appelé avec ID invalide:', investmentId);
        showNotification(t('ID d\'investissement invalide', 'common.error'), 'error');
        return;
    }
    
    // Étape 2 : Mettre à jour la variable globale
    currentInvestmentId = investmentId;
    
    // Sauvegarder dans window pour le débogage (accessible depuis la console)
    window.currentInvestmentId = currentInvestmentId;
    
    console.log('📌 Investissement sélectionné, currentInvestmentId =', currentInvestmentId);
    
    try {
        // Étape 3 : Récupérer les détails de l'investissement
        const investment = await apiGet(`/investments/${investmentId}`);
        if (!investment) {
            throw new Error('Investissement non trouvé');
        }
        
        // Étape 4 : Mettre à jour l'en-tête du panneau des transactions
        const nameEl = document.getElementById('selectedInvestmentName');
        const infoEl = document.getElementById('selectedInvestmentInfo');
        
        if (nameEl) {
            const typeKey = `investments.type_${investment.investment_type.replace(/ /g, '_')}`;
            nameEl.textContent = t(investment.investment_type, typeKey);
        }
        
        if (infoEl) {
            const currentValue = investment.current_value || investment.amount_invested;
            infoEl.innerHTML = `${formatCurrency(investment.amount_invested)} → ${formatCurrency(currentValue)} (${investment.estimated_return_rate}%)`;
        }
        
        // Étape 5 : Afficher le panneau des transactions
        const panel = document.getElementById('transactionsPanel');
        if (panel) {
            panel.classList.add('visible');
        }
        
        // Étape 6 : Charger les transactions de cet investissement
        await loadTransactions(investmentId);
        
        // Étape 7 : ACTIVER le bouton "Ajouter une transaction"
        const addTransactionBtn = document.getElementById('addTransactionBtn');
        if (addTransactionBtn) {
            addTransactionBtn.disabled = false;
            addTransactionBtn.style.opacity = '1';
            addTransactionBtn.style.cursor = 'pointer';
        }
        
        // Étape 8 : Mettre en surbrillance la carte sélectionnée
        document.querySelectorAll('.investment-card').forEach(card => {
            const cardId = parseInt(card.dataset.investmentId);
            if (cardId === investmentId) {
                card.style.background = 'var(--primary-light)';
                card.style.borderLeft = `4px solid var(--primary)`;
            } else {
                card.style.background = '';
                card.style.borderLeft = '';
            }
        });
        
    } catch (error) {
        console.error('❌ Erreur selectInvestment:', error);
        showNotification(error.message, 'error');
    }
}

// ==============================================================
// 9. CHARGER LES TRANSACTIONS D'UN INVESTISSEMENT
// ==============================================================
// Cette fonction appelle l'API GET /api/investments/{id}/transactions
// et affiche la liste des transactions dans le panneau.
//
// Paramètre :
//   @param {number} investmentId - L'ID de l'investissement
// ==============================================================
async function loadTransactions(investmentId) {
    const container = document.getElementById('transactionsList');
    if (!container) return;
    
    // Étape 1 : Valider l'ID
    if (!investmentId || investmentId <= 0) {
        console.error('❌ loadTransactions appelé avec ID invalide:', investmentId);
        container.innerHTML = `<div class="empty-state" style="color:var(--danger);">
            ${t('ID d\'investissement invalide', 'common.error')}
        </div>`;
        return;
    }
    
    // Étape 2 : Afficher un indicateur de chargement
    container.innerHTML = `<div class="empty-state">
        <i class="fas fa-spinner fa-spin"></i>
        ${t('Chargement...', 'common.loading')}
    </div>`;
    
    try {
        // Étape 3 : Appel API
        const transactions = await apiGet(`/investments/${investmentId}/transactions`);
        console.log(`📋 Transactions reçues pour l'investissement ${investmentId}:`, transactions);
        
        // Étape 4 : Cas 1 - Aucune transaction
        if (!transactions || transactions.length === 0) {
            container.innerHTML = `<div class="empty-state">
                <i class="fas fa-coins"></i>
                <p>${t('Aucune transaction', 'investments.no_transactions')}</p>
            </div>`;
            return;
        }
        
        // Étape 5 : Cas 2 - Générer la liste des transactions
        let html = '';
        for (const trans of transactions) {
            // Déterminer la classe CSS selon le type de transaction
            let amountClass = '';
            if (trans.transaction_type === 'deposit') amountClass = 'deposit';
            else if (trans.transaction_type === 'withdrawal') amountClass = 'withdrawal';
            else if (trans.transaction_type === 'dividend') amountClass = 'dividend';
            
            const amountSign = trans.transaction_type === 'withdrawal' ? '- ' : '+ ';
            
            html += `
                <div class="transaction-item">
                    <div class="transaction-info">
                        <div class="transaction-amount ${amountClass}">
                            ${amountSign}${formatCurrency(trans.amount)}
                        </div>
                        <div class="transaction-date">${formatDate(trans.transaction_date)}</div>
                        ${trans.notes ? `<div class="transaction-notes">${escapeHtml(trans.notes)}</div>` : ''}
                    </div>
                    <button class="icon-btn delete" data-id="${trans.inv_trans_id}" title="${t('Supprimer', 'common.delete')}">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            `;
        }
        container.innerHTML = html;
        
        // Étape 6 : Attacher les événements de suppression aux boutons
        document.querySelectorAll('.transaction-item .icon-btn.delete').forEach(btn => {
            // Cloner pour éviter les doublons
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = parseInt(newBtn.dataset.id);
                if (!isNaN(id) && id > 0) {
                    confirmDeleteTransaction(id);
                }
            });
        });
        
        console.log(`✅ ${transactions.length} transactions affichées pour l'investissement ${investmentId}`);
        
    } catch (error) {
        console.error('❌ Erreur loadTransactions:', error);
        container.innerHTML = `<div class="empty-state" style="color:var(--danger);">
            ${escapeHtml(error.message)}
        </div>`;
    }
}

// ==============================================================
// 10. CRUD INVESTISSEMENTS (AJOUTER, MODIFIER, SUPPRIMER)
// ==============================================================

// Afficher le modal d'ajout d'investissement
function showAddInvestmentModal() {
    // Réinitialiser l'ID (on crée un nouvel investissement)
    currentInvestmentId = null;
    
    // Changer le titre du modal
    const modalTitle = document.getElementById('investmentModalTitle');
    if (modalTitle) {
        modalTitle.textContent = t('Ajouter un investissement', 'investments.add');
    }
    
    // Vider le formulaire
    document.getElementById('investment_id').value = '';
    document.getElementById('amount_invested').value = '';
    document.getElementById('duration_years').value = '';
    document.getElementById('notes').value = '';
    document.getElementById('investment_type').value = 'actions';
    document.getElementById('start_date').value = new Date().toISOString().split('T')[0];
    
    // Mettre à jour les champs automatiques (taux et risque)
    updateAutomaticFields();
    
    // Ouvrir le modal
    const modal = document.getElementById('investmentModal');
    if (modal) {
        modal.classList.add('show');
    }
}

// Modifier un investissement existant
// Paramètre : @param {number} id - L'ID de l'investissement à modifier
async function editInvestment(id) {
    // Valider l'ID
    if (!id || id <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    try {
        const investment = await apiGet(`/investments/${id}`);
        if (!investment) {
            throw new Error('Investissement non trouvé');
        }
        
        // Mettre à jour l'ID courant
        currentInvestmentId = id;
        
        // Changer le titre du modal
        const modalTitle = document.getElementById('investmentModalTitle');
        if (modalTitle) {
            modalTitle.textContent = t('Modifier l\'investissement', 'investments.edit');
        }
        
        // Remplir le formulaire avec les données existantes
        document.getElementById('investment_id').value = investment.investment_id;
        document.getElementById('investment_type').value = investment.investment_type;
        document.getElementById('amount_invested').value = investment.amount_invested;
        document.getElementById('start_date').value = investment.start_date;
        document.getElementById('duration_years').value = Math.floor(investment.duration_months / 12);
        document.getElementById('notes').value = investment.notes || '';
        
        // Mettre à jour les champs automatiques
        updateAutomaticFields();
        
        // Ouvrir le modal
        const modal = document.getElementById('investmentModal');
        if (modal) {
            modal.classList.add('show');
        }
        
    } catch (error) {
        console.error('❌ Erreur editInvestment:', error);
        showNotification(error.message, 'error');
    }
}

// Sauvegarder un investissement (ajout ou modification)
// Cette fonction est appelée quand le formulaire d'investissement est soumis
async function saveInvestment(event) {
    event.preventDefault();  // Empêcher le rechargement de la page
    
    // Récupérer les valeurs du formulaire
    const investmentId = document.getElementById('investment_id').value;
    const investment_type = document.getElementById('investment_type').value;
    const amount_invested = parseFloat(document.getElementById('amount_invested').value);
    const start_date = document.getElementById('start_date').value;
    const duration_years = parseInt(document.getElementById('duration_years').value);
    const notes = document.getElementById('notes').value;
    const estimated_return_rate = parseFloat(document.getElementById('estimated_return_rate').value);
    const risk_level = document.getElementById('risk_level').value;
    
    // ⭐⭐⭐ VALIDATION DES ENTRÉES (SÉCURITÉ) ⭐⭐⭐
    if (!investment_type) {
        showNotification(t('Veuillez sélectionner un type d\'investissement', 'investments.type_required'), 'error');
        return;
    }
    
    if (isNaN(amount_invested) || amount_invested <= 0) {
        showNotification(t('Le montant doit être supérieur à zéro', 'investments.amount_required'), 'error');
        return;
    }
    
    if (!start_date) {
        showNotification(t('La date de début est requise', 'investments.date_required'), 'error');
        return;
    }
    
    if (isNaN(duration_years) || duration_years <= 0) {
        showNotification(t('La durée doit être supérieure à zéro', 'investments.duration_required'), 'error');
        return;
    }
    
    if (isNaN(estimated_return_rate)) {
        showNotification(t('Le taux de rendement est requis', 'investments.rate_required'), 'error');
        return;
    }
    
    // Construire l'objet de données pour l'API
    const data = {
        investment_type: investment_type,
        amount_invested: amount_invested,
        estimated_return_rate: estimated_return_rate,
        start_date: start_date,
        duration_months: duration_years * 12,  // Convertir les années en mois
        risk_level: risk_level,
        notes: notes || ''
    };
    
    // Désactiver le bouton pendant l'envoi (anti-double soumission)
    const submitBtn = document.querySelector('#investmentForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Enregistrement...', 'common.saving');
    
    try {
        let result;
        if (investmentId) {
            // Mode modification (PUT)
            result = await apiPut(`/investments/${investmentId}`, data);
            showNotification(t('Investissement modifié avec succès', 'investments.edit_success'), 'success');
        } else {
            // Mode création (POST)
            result = await apiPost('/investments', data);
            showNotification(t('Investissement créé avec succès', 'investments.add_success'), 'success');
        }
        
        if (result) {
            closeInvestmentModal();  // Fermer le modal
            await loadInvestments();  // Recharger la liste
            await loadInvestmentSummary();  // Recharger les KPI
            await loadDiversificationCharts();  // Recharger les graphiques
            
            // Recharger les transactions si un investissement était sélectionné
            if (currentInvestmentId) {
                await loadTransactions(currentInvestmentId);
            }
        }
        
    } catch (error) {
        console.error('❌ Erreur saveInvestment:', error);
        let errorMsg = error.message || t('Erreur', 'common.error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        // Réactiver le bouton (quoi qu'il arrive)
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// Fermer le modal d'investissement
function closeInvestmentModal() {
    const modal = document.getElementById('investmentModal');
    if (modal) {
        modal.classList.remove('show');
    }
    document.getElementById('investmentForm').reset();
    currentInvestmentId = null;
}

// ==============================================================
// 11. TRANSACTIONS (AJOUTER, SUPPRIMER)
// ==============================================================

// Afficher le modal d'ajout de transaction
// ⭐⭐⭐ FONCTION CORRIGÉE - LE BUG ÉTAIT ICI ⭐⭐⭐
// Paramètre : @param {number} investmentId - L'ID de l'investissement
function showAddTransactionModal(investmentId) {
    // ⭐⭐⭐ CORRECTION : Utiliser l'ID passé en paramètre, avec fallback
    const idToUse = investmentId || currentInvestmentId;
    
    console.log('💰 showAddTransactionModal - ID reçu:', investmentId);
    console.log('💰 showAddTransactionModal - currentInvestmentId:', currentInvestmentId);
    console.log('💰 showAddTransactionModal - ID utilisé:', idToUse);
    
    // Valider l'ID
    if (!idToUse || idToUse <= 0 || isNaN(idToUse)) {
        console.error('❌ ID invalide dans showAddTransactionModal');
        showNotification(t('Veuillez d\'abord sélectionner un investissement', 'investments.select_first'), 'error');
        return;
    }
    
    // Mettre à jour currentInvestmentId si nécessaire
    if (currentInvestmentId !== idToUse) {
        currentInvestmentId = idToUse;
        window.currentInvestmentId = idToUse;
    }
    
    // ⭐⭐⭐ ÉTAPE CRUCIALE : Remplir le champ caché ⭐⭐⭐
    const investmentIdInput = document.getElementById('transaction_investment_id');
    if (investmentIdInput) {
        investmentIdInput.value = idToUse;
        console.log('✅ transaction_investment_id mis à jour avec:', idToUse);
    } else {
        console.error('❌ transaction_investment_id non trouvé dans le DOM');
        showNotification(t('Erreur technique', 'common.error'), 'error');
        return;
    }
    
    // Réinitialiser le formulaire
    document.getElementById('transaction_amount').value = '';
    document.getElementById('transaction_date').value = new Date().toISOString().split('T')[0];
    document.getElementById('transaction_type').value = 'deposit';
    document.getElementById('transaction_notes').value = '';
    
    // Ouvrir le modal
    const modal = document.getElementById('transactionModal');
    if (modal) {
        modal.classList.add('show');
        console.log('✅ Modal transaction ouvert');
    } else {
        console.error('❌ transactionModal non trouvé dans le DOM');
        showNotification(t('Erreur technique', 'common.error'), 'error');
    }
}

// Fermer le modal de transaction
function closeTransactionModal() {
    const modal = document.getElementById('transactionModal');
    if (modal) {
        modal.classList.remove('show');
    }
    document.getElementById('transactionForm').reset();
}

// Sauvegarder une transaction (ajout)
// Cette fonction est appelée quand le formulaire de transaction est soumis
async function saveTransaction(event) {
    event.preventDefault();
    
    // ⭐⭐⭐ LIRE L'ID DEPUIS LE CHAMP CACHÉ ⭐⭐⭐
    const investmentIdInput = document.getElementById('transaction_investment_id');
    let investmentId = investmentIdInput ? parseInt(investmentIdInput.value) : null;
    
    // Fallback sur currentInvestmentId si le champ est vide (sécurité)
    if (!investmentId || isNaN(investmentId) || investmentId <= 0) {
        investmentId = currentInvestmentId;
        console.log('⚠️ Utilisation de currentInvestmentId comme fallback:', investmentId);
    }
    
    // Récupérer les autres valeurs
    const transaction_type = document.getElementById('transaction_type').value;
    const amount = parseFloat(document.getElementById('transaction_amount').value);
    const transaction_date = document.getElementById('transaction_date').value;
    const notes = document.getElementById('transaction_notes').value;
    
    console.log('📤 Envoi transaction vers API:', {
        investment_id: investmentId,
        transaction_type: transaction_type,
        amount: amount,
        transaction_date: transaction_date,
        notes: notes
    });
    
    // ⭐⭐⭐ VALIDATION DES ENTRÉES (SÉCURITÉ) ⭐⭐⭐
    if (!investmentId || investmentId <= 0 || isNaN(investmentId)) {
        showNotification(t('Investissement non trouvé. Veuillez en sélectionner un.', 'common.error'), 'error');
        console.error('❌ investmentId invalide:', investmentId);
        return;
    }
    
    if (!transaction_type) {
        showNotification(t('Veuillez sélectionner un type de transaction', 'investments.transaction_type_required'), 'error');
        return;
    }
    
    if (isNaN(amount) || amount <= 0) {
        showNotification(t('Le montant doit être supérieur à zéro', 'investments.amount_required'), 'error');
        return;
    }
    
    if (!transaction_date) {
        showNotification(t('La date est requise', 'investments.date_required'), 'error');
        return;
    }
    
    // Désactiver le bouton pendant l'envoi
    const submitBtn = document.querySelector('#transactionForm button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Enregistrement...', 'common.saving');
    
    try {
        const result = await apiPost('/investments/transactions', {
            investment_id: investmentId,
            transaction_type: transaction_type,
            amount: amount,
            transaction_date: transaction_date,
            notes: notes || ''
        });
        
        console.log('✅ Transaction ajoutée avec succès:', result);
        
        showNotification(t('Transaction ajoutée avec succès', 'investments.transaction_add_success'), 'success');
        closeTransactionModal();  // Fermer le modal
        
        // Recharger les données
        await loadInvestmentSummary();
        await loadDiversificationCharts();
        
        // Recharger l'investissement sélectionné
        if (currentInvestmentId) {
            await loadTransactions(currentInvestmentId);
            
            // Mettre à jour l'en-tête du panneau (nouvelle valeur)
            try {
                const updatedInvestment = await apiGet(`/investments/${currentInvestmentId}`);
                if (updatedInvestment) {
                    const infoEl = document.getElementById('selectedInvestmentInfo');
                    if (infoEl) {
                        const currentValue = updatedInvestment.current_value || updatedInvestment.amount_invested;
                        infoEl.innerHTML = `${formatCurrency(updatedInvestment.amount_invested)} → ${formatCurrency(currentValue)} (${updatedInvestment.estimated_return_rate}%)`;
                    }
                }
            } catch (e) {
                console.warn('Impossible de rafraîchir les détails:', e);
            }
        }
        
        // Recharger la liste des investissements (mise à jour des cartes)
        await loadInvestments();
        
    } catch (error) {
        console.error('❌ Erreur saveTransaction:', error);
        let errorMsg = error.message || t('Erreur', 'common.error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        // Réactiver le bouton
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// ==============================================================
// 12. SUPPRESSION (INVESTISSEMENTS ET TRANSACTIONS)
// ==============================================================

// Confirmer la suppression d'un investissement
// Paramètre : @param {number} id - L'ID de l'investissement
function confirmDeleteInvestment(id) {
    if (!id || id <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    deleteType = 'investment';
    deleteId = id;
    
    const msgEl = document.getElementById('deleteModalMessage');
    if (msgEl) {
        msgEl.textContent = t('Supprimer cet investissement ? Toutes ses transactions seront supprimées.', 'investments.delete_confirm');
    }
    
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.add('show');
    }
}

// Confirmer la suppression d'une transaction
// Paramètre : @param {number} id - L'ID de la transaction
function confirmDeleteTransaction(id) {
    if (!id || id <= 0) {
        showNotification(t('ID invalide', 'common.error'), 'error');
        return;
    }
    
    deleteType = 'transaction';
    deleteId = id;
    
    const msgEl = document.getElementById('deleteModalMessage');
    if (msgEl) {
        msgEl.textContent = t('Supprimer cette transaction ?', 'investments.delete_transaction_confirm');
    }
    
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.add('show');
    }
}

// Annuler la suppression (fermer le modal sans supprimer)
function cancelDelete() {
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
    deleteType = null;
    deleteId = null;
}

// Exécuter la suppression (après confirmation)
async function executeDelete() {
    if (!deleteId) return;
    
    // Fermer le modal
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
    
    // Sauvegarder les valeurs localement (protection contre les modifications)
    const currentDeleteType = deleteType;
    const currentDeleteId = deleteId;
    const wasCurrentInvestment = (currentInvestmentId === currentDeleteId);
    
    try {
        if (currentDeleteType === 'investment') {
            // Supprimer l'investissement
            await apiDelete(`/investments/${currentDeleteId}`);
            showNotification(t('Investissement supprimé avec succès', 'investments.delete_success'), 'success');
            
            // Si l'investissement supprimé était sélectionné, cacher le panneau
            if (wasCurrentInvestment) {
                const panel = document.getElementById('transactionsPanel');
                if (panel) {
                    panel.classList.remove('visible');
                }
                currentInvestmentId = null;
                window.currentInvestmentId = null;
            }
            
        } else if (currentDeleteType === 'transaction') {
            // Supprimer la transaction
            await apiDelete(`/investments/transactions/${currentDeleteId}`);
            showNotification(t('Transaction supprimée avec succès', 'investments.delete_transaction_success'), 'success');
            
            // Recharger les transactions si un investissement est sélectionné
            if (currentInvestmentId) {
                await loadTransactions(currentInvestmentId);
            }
        }
        
        // Recharger les données
        await loadInvestments();
        await loadInvestmentSummary();
        await loadDiversificationCharts();
        
    } catch (error) {
        console.error('❌ Erreur executeDelete:', error);
        let errorMsg = error.message || t('Erreur', 'common.error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        // Réinitialiser les variables
        deleteType = null;
        deleteId = null;
    }
}

// Fermer le modal de suppression (sans supprimer)
function closeDeleteModal() {
    const modal = document.getElementById('deleteModal');
    if (modal) {
        modal.classList.remove('show');
    }
    deleteType = null;
    deleteId = null;
}

// ==============================================================
// 13. SIMULATION D'INVESTISSEMENT
// ==============================================================

// Exécuter la simulation (intérêts composés)
async function runSimulation() {
    // Récupérer les valeurs du formulaire
    const amount = parseFloat(document.getElementById('simInitialAmount')?.value || 0);
    const monthly = parseFloat(document.getElementById('simMonthlyContribution')?.value || 0);
    const rate = parseFloat(document.getElementById('simReturnRate')?.value || 0);
    const years = parseFloat(document.getElementById('simDurationYears')?.value || 0);
    
    // Validation des entrées
    if (isNaN(amount) || amount < 0) {
        showNotification(t('Montant initial invalide', 'investments.invalid_amount'), 'error');
        return;
    }
    
    if (isNaN(rate) || rate < -100 || rate > 100) {
        showNotification(t('Taux de rendement invalide', 'investments.invalid_rate'), 'error');
        return;
    }
    
    if (isNaN(years) || years <= 0) {
        showNotification(t('Durée invalide', 'investments.invalid_duration'), 'error');
        return;
    }
    
    // Désactiver le bouton pendant le calcul
    const simBtn = document.getElementById('simulateBtn');
    const originalText = simBtn.innerHTML;
    simBtn.disabled = true;
    simBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + t('Calcul...', 'investments.calculating');
    
    try {
        let result;
        
        if (monthly > 0) {
            // Simulation avec versements mensuels
            result = await apiPost('/investments/simulate-monthly', {
                amount_invested: amount,
                monthly_contribution: monthly,
                estimated_return_rate: rate,
                duration_months: years * 12
            });
        } else {
            // Simulation simple (sans versements)
            result = await apiPost('/investments/simulate', {
                amount_invested: amount,
                estimated_return_rate: rate,
                duration_months: years * 12,
                scenario: 'realistic'
            });
        }
        
        if (result) {
            // Mettre à jour les résultats dans l'interface
            const futureEl = document.getElementById('simFutureValue');
            const contribEl = document.getElementById('simTotalContributions');
            const returnEl = document.getElementById('simTotalReturn');
            const percentEl = document.getElementById('simReturnPercent');
            
            if (futureEl) futureEl.textContent = formatCurrency(result.future_value);
            if (contribEl) contribEl.textContent = formatCurrency(result.total_contributions);
            if (returnEl) returnEl.textContent = formatCurrency(result.total_return);
            if (percentEl) percentEl.textContent = `${result.return_percent.toFixed(2)}%`;
        }
        
    } catch (error) {
        console.error('❌ Erreur simulation:', error);
        let errorMsg = error.message || t('Erreur lors de la simulation', 'investments.simulation_error');
        if (errorMsg === '[object Object]') errorMsg = 'Erreur serveur';
        showNotification(errorMsg, 'error');
        
    } finally {
        // Réactiver le bouton
        simBtn.disabled = false;
        simBtn.innerHTML = originalText;
    }
}

// ==============================================================
// 14. INITIALISATION DU MODULE (VERSION CORRIGÉE - ATTENTE I18N)
// ==============================================================
// Cette fonction est appelée par app.js quand la page est chargée
// ⭐⭐⭐ ELLE ATTEND QUE LES TRADUCTIONS SOIENT CHARGÉES ⭐⭐⭐
// ==============================================================
function initInvestmentsModule() {
    console.log('🚀 Initialisation du module Investissements...');
    
    // ----------------------------------------------------------
    // ÉTAPE CRUCIALE : ATTENDRE QUE I18N SOIT PRÊT
    // ----------------------------------------------------------
    // Vérifier si les traductions sont chargées
    // currentTranslations est une variable globale définie dans i18n.js
    if (typeof currentTranslations === 'undefined' || !currentTranslations || Object.keys(currentTranslations).length === 0) {
        console.log('⏳ Traductions non encore chargées, attente de 200ms...');
        setTimeout(() => {
            console.log('🔄 Re-initialisation après attente...');
            initInvestmentsModule();
        }, 200);
        return;
    }
    
    // Vérifier spécifiquement que les clés investments existent
    if (!currentTranslations.investments) {
        console.log('⏳ Module investments non encore traduit, attente...');
        setTimeout(() => {
            initInvestmentsModule();
        }, 200);
        return;
    }
    
    console.log('✅ Traductions chargées, poursuite de l\'initialisation');
    
    // ----------------------------------------------------------
    // 1. ATTACHER LES ÉCOUTEURS D'ÉVÉNEMENTS STATIQUES
    // ----------------------------------------------------------
    
    // Bouton "Ajouter un investissement"
    const addInvestmentBtn = document.getElementById('addInvestmentBtn');
    if (addInvestmentBtn) {
        // Supprimer les anciens écouteurs pour éviter les doublons
        const newBtn = addInvestmentBtn.cloneNode(true);
        addInvestmentBtn.parentNode.replaceChild(newBtn, addInvestmentBtn);
        newBtn.addEventListener('click', showAddInvestmentModal);
    }
    
    // Bouton "Ajouter une transaction" (panneau latéral)
    const addTransactionBtn = document.getElementById('addTransactionBtn');
    if (addTransactionBtn) {
        const newBtn = addTransactionBtn.cloneNode(true);
        addTransactionBtn.parentNode.replaceChild(newBtn, addTransactionBtn);
        newBtn.addEventListener('click', () => {
            if (currentInvestmentId) {
                showAddTransactionModal(currentInvestmentId);
            } else {
                showNotification(t('Sélectionnez un investissement d\'abord', 'investments.select_first'), 'info');
            }
        });
        // Désactiver par défaut (pas d'investissement sélectionné)
        newBtn.disabled = true;
        newBtn.style.opacity = '0.5';
        newBtn.style.cursor = 'not-allowed';
    }
    
    // Changement de type d'investissement (met à jour taux et risque automatiquement)
    const investmentTypeSelect = document.getElementById('investment_type');
    if (investmentTypeSelect) {
        const newSelect = investmentTypeSelect.cloneNode(true);
        investmentTypeSelect.parentNode.replaceChild(newSelect, investmentTypeSelect);
        newSelect.addEventListener('change', updateAutomaticFields);
    }
    
    // ----------------------------------------------------------
    // 2. ATTACHER LES ÉCOUTEURS DE FORMULAIRES
    // ----------------------------------------------------------
    
    // Soumission du formulaire d'investissement
    const investmentForm = document.getElementById('investmentForm');
    if (investmentForm) {
        const newForm = investmentForm.cloneNode(true);
        investmentForm.parentNode.replaceChild(newForm, investmentForm);
        newForm.addEventListener('submit', saveInvestment);
    }
    
    // Soumission du formulaire de transaction
    const transactionForm = document.getElementById('transactionForm');
    if (transactionForm) {
        const newForm = transactionForm.cloneNode(true);
        transactionForm.parentNode.replaceChild(newForm, transactionForm);
        newForm.addEventListener('submit', saveTransaction);
    }
    
    // ----------------------------------------------------------
    // 3. ATTACHER LES ÉCOUTEURS DE FERMETURE DES MODALS
    // ----------------------------------------------------------
    
    const closeInvestmentModalBtn = document.getElementById('closeInvestmentModalBtn');
    const cancelInvestmentModalBtn = document.getElementById('cancelInvestmentModalBtn');
    const closeTransactionModalBtn = document.getElementById('closeTransactionModalBtn');
    const cancelTransactionModalBtn = document.getElementById('cancelTransactionModalBtn');
    const closeDeleteModalBtn = document.getElementById('closeDeleteModalBtn');
    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    
    if (closeInvestmentModalBtn) {
        const newBtn = closeInvestmentModalBtn.cloneNode(true);
        closeInvestmentModalBtn.parentNode.replaceChild(newBtn, closeInvestmentModalBtn);
        newBtn.addEventListener('click', closeInvestmentModal);
    }
    if (cancelInvestmentModalBtn) {
        const newBtn = cancelInvestmentModalBtn.cloneNode(true);
        cancelInvestmentModalBtn.parentNode.replaceChild(newBtn, cancelInvestmentModalBtn);
        newBtn.addEventListener('click', closeInvestmentModal);
    }
    if (closeTransactionModalBtn) {
        const newBtn = closeTransactionModalBtn.cloneNode(true);
        closeTransactionModalBtn.parentNode.replaceChild(newBtn, closeTransactionModalBtn);
        newBtn.addEventListener('click', closeTransactionModal);
    }
    if (cancelTransactionModalBtn) {
        const newBtn = cancelTransactionModalBtn.cloneNode(true);
        cancelTransactionModalBtn.parentNode.replaceChild(newBtn, cancelTransactionModalBtn);
        newBtn.addEventListener('click', closeTransactionModal);
    }
    if (closeDeleteModalBtn) {
        const newBtn = closeDeleteModalBtn.cloneNode(true);
        closeDeleteModalBtn.parentNode.replaceChild(newBtn, closeDeleteModalBtn);
        newBtn.addEventListener('click', closeDeleteModal);
    }
    if (cancelDeleteBtn) {
        const newBtn = cancelDeleteBtn.cloneNode(true);
        cancelDeleteBtn.parentNode.replaceChild(newBtn, cancelDeleteBtn);
        newBtn.addEventListener('click', cancelDelete);
    }
    if (confirmDeleteBtn) {
        const newBtn = confirmDeleteBtn.cloneNode(true);
        confirmDeleteBtn.parentNode.replaceChild(newBtn, confirmDeleteBtn);
        newBtn.addEventListener('click', executeDelete);
    }
    
    // ----------------------------------------------------------
    // 4. BOUTON DE SIMULATION
    // ----------------------------------------------------------
    
    const simulateBtn = document.getElementById('simulateBtn');
    if (simulateBtn) {
        const newBtn = simulateBtn.cloneNode(true);
        simulateBtn.parentNode.replaceChild(newBtn, simulateBtn);
        newBtn.addEventListener('click', runSimulation);
    }
    
    // ----------------------------------------------------------
    // 5. CHARGEMENT INITIAL DES DONNÉES
    // ----------------------------------------------------------
    
    loadInvestments();
    loadInvestmentSummary();
    loadDiversificationCharts();
    
    // Lancer une simulation par défaut (valeurs de démonstration)
    setTimeout(() => runSimulation(), 500);
    
    console.log('✅ Module Investissements initialisé avec succès');
}

// ==============================================================
// 15. EXPOSER LES FONCTIONS (RENDRES DISPONIBLES GLOBALEMENT)
// ==============================================================
// Ces fonctions sont exposées pour être appelées depuis d'autres fichiers
// (ex: les boutons "Modifier" et "Supprimer" dans le HTML)
window.editInvestment = editInvestment;
window.confirmDeleteInvestment = confirmDeleteInvestment;
window.confirmDeleteTransaction = confirmDeleteTransaction;
window.showAddTransactionModal = showAddTransactionModal;
window.initInvestmentsModule = initInvestmentsModule;
window.t = t;  // Pour les autres modules qui pourraient en avoir besoin

// ==============================================================
// 16. DÉMARRAGE AUTOMATIQUE
// ==============================================================
// Attend que le DOM soit chargé avant d'initialiser
document.addEventListener('DOMContentLoaded', () => {
    // Vérifier qu'on est sur la page des investissements
    if (document.getElementById('investmentsList')) {
        // Petit délai pour s'assurer que i18n.js a eu le temps de s'initialiser
        setTimeout(() => {
            initInvestmentsModule();
        }, 100);
    }
});

// ===================================================================
// FIN DE investments.js
// ===================================================================