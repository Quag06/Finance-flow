// ===================================================================
// dashboard.js - Gestion du tableau de bord (KPI et graphiques)
// AUTEUR : Quick Agur
// DATE : 2026-05-29
// VERSION : 7.0 (widget notifications intégré)
// ===================================================================
// BUT : Charger les données du tableau de bord, afficher les KPI,
//       créer les graphiques, gérer le widget investissements
//       et 🆕 le widget notifications.
// ===================================================================
// MODIFICATIONS DANS CETTE VERSION :
//   1. Ajout du widget investissements (5ème KPI)
//   2. Traduction des catégories dans le graphique camembert
//   3. 🆕 Ajout du widget notifications (5 dernières non lues)
//   4. 🆕 Fonctions de gestion des notifications (marquer comme lu, toast)
//   5. Sécurisation de toutes les fonctions (escapeHtml, fallback)
//   6. Gestion des erreurs avec notifications utilisateur
// ===================================================================
// SÉCURITÉ DANS CE FICHIER :
//   1. escapeHtml() - Protège contre les injections XSS
//   2. Validation des données avant affichage (fallback si null/undefined)
//   3. Vérification de l'existence des éléments DOM
//   4. Utilisation de textContent (pas innerHTML) pour les traductions
//   5. Gestion des erreurs API avec try/catch
// ===================================================================
// NOTES POUR LE DÉVELOPPEUR (dans 2 ans) :
//   - La fonction t() permet de traduire les textes dynamiques
//   - Les catégories sont traduites via expenses.category_XXX
//   - Les graphiques sont détruits avant recréation (évite les fuites mémoire)
//   - Toutes les fonctions sont asynchrones (async/await)
//   - Le widget investissements appelle l'API /api/investments/summary
//   - 🆕 Le widget notifications appelle l'API /api/notifications
// ===================================================================

// ==============================================================
// 0. VARIABLES GLOBALES (pour les graphiques)
// ==============================================================
let cashflowChart = null;   // Instance du graphique de flux de trésorerie
let expensesChart = null;   // Instance du graphique des dépenses par catégorie

// ==============================================================
// 1. FONCTION DE TRADUCTION POUR TEXTES DYNAMIQUES
// ==============================================================
// Pourquoi cette fonction ?
//   - Les textes statiques (HTML) sont traduits via data-i18n
//   - Les textes dynamiques (JS) comme les messages de pagination
//     doivent être traduits manuellement.
//   - Cette fonction vérifie si i18n.js est chargé.
//   - Si oui, elle demande la traduction de la clé (ex: "common.showing")
//   - Si non, elle retourne le texte original (fallback)
// ==============================================================
function t(text, i18nKey) {
    // Étape 1 : Vérifier que la fonction getTranslation existe
    if (typeof getTranslation === 'function') {
        // Étape 2 : Demander la traduction
        const translated = getTranslation(i18nKey);
        // Étape 3 : Vérifier que la traduction existe et n'est pas vide
        if (translated && translated !== i18nKey) {
            return translated;
        }
    }
    // Fallback : retourner le texte original
    return text;
}

// ==============================================================
// 2. PROTECTION XSS (contre les injections)
// ==============================================================
// Cette fonction remplace les caractères dangereux par leurs équivalents HTML
// Exemple : "<script>" devient "&lt;script&gt;"
// À utiliser TOUJOURS avant d'insérer du texte utilisateur dans le DOM
// ==============================================================
function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')   // & → &amp; (doit être le premier)
        .replace(/</g, '&lt;')    // < → &lt;
        .replace(/>/g, '&gt;')    // > → &gt;
        .replace(/"/g, '&quot;')  // " → &quot;
        .replace(/'/g, '&#39;');  // ' → &#39;
}

// ==============================================================
// 3. MAPPING DES CATÉGORIES (FRANÇAIS → CLÉS JSON)
// ==============================================================
// Ce mapping permet de convertir les noms de catégories renvoyés
// par le backend (ex: "Alimentation") en clés de traduction
// (ex: "expenses.category_alimentation")
//
// Pourquoi ce mapping ?
//   - Le backend renvoie "Alimentation" (avec majuscule)
//   - Les fichiers JSON utilisent "alimentation" (sans majuscule)
//   - Ce mapping fait la correspondance
// ==============================================================
const categoryKeyMap = {
    // Catégories de DÉPENSES
    'Alimentation': 'alimentation',
    'Transport': 'transport',
    'Logement': 'logement',
    'Loisirs': 'loisirs',
    'Santé': 'sante',
    'Habillement': 'habillement',
    'Éducation': 'education',
    'Assurances': 'assurances',
    'Impôts': 'impots',
    'Divers': 'divers',
    'Épargne': 'epargne',
    'Investissement': 'investissement',
    
    // Catégories de REVENUS (au cas où)
    'Salaire': 'salaire',
    'Freelance': 'freelance',
    'Investissements': 'investissements',
    'Cadeaux': 'cadeaux',
    'Remboursements': 'remboursements',
    'Autres revenus': 'autres'
};

// ==============================================================
// 4. FONCTION POUR TRADUIRE LE NOM D'UNE CATÉGORIE
// ==============================================================
// Paramètre : categoryName (string) - ex: "Alimentation"
// Retourne : string - le nom traduit, ou le nom original si non trouvé
// ==============================================================
function translateCategoryName(categoryName) {
    // Sécurité : si categoryName est null/undefined, retourner chaîne vide
    if (!categoryName) {
        return '';
    }
    
    // Étape 1 : Trouver la clé correspondante dans le mapping
    const key = categoryKeyMap[categoryName];
    
    // Étape 2 : Si la catégorie n'est pas dans le mapping, essayer en minuscules
    const finalKey = key || categoryName.toLowerCase();
    
    // Étape 3 : Construire la clé de traduction complète
    // Format : "expenses.category_alimentation"
    const translationKey = `expenses.category_${finalKey}`;
    
    // Étape 4 : Demander la traduction à i18n.js
    const translation = getTranslation(translationKey);
    
    // Étape 5 : Vérifier que la traduction existe
    if (translation && translation !== translationKey) {
        return translation;
    }
    
    // Fallback : retourner le nom original (déjà échappé plus tard)
    return categoryName;
}

// ==============================================================
// 5. CHARGER LES KPI (indicateurs clés dans les cartes)
// ==============================================================
// Cette fonction appelle l'API GET /api/dashboard
// et met à jour les 4 cartes de la page d'accueil
// ==============================================================
async function loadDashboard() {
    try {
        // Appel API pour récupérer les KPI
        const data = await apiGet('/dashboard');
        
        // Sécurité : si la réponse est vide, on arrête
        if (!data) return null;
        
        // --- Carte 1 : Dépenses du mois ---
        const totalExpensesEl = document.getElementById('totalExpenses');
        if (totalExpensesEl) {
            // data.current_month_expenses || 0 : fallback si la valeur est null/undefined
            const amount = data.current_month_expenses || 0;
            totalExpensesEl.textContent = formatCurrency(amount);
        }
        
        // --- Carte 2 : Total économies (épargne) ---
        const totalSavingsEl = document.getElementById('totalSavings');
        if (totalSavingsEl) {
            const amount = data.total_savings || 0;
            totalSavingsEl.textContent = formatCurrency(amount);
        }
        
        // --- Carte 3 : Investissements ---
        const totalInvestedEl = document.getElementById('totalInvested');
        if (totalInvestedEl) {
            const amount = data.total_invested || 0;
            totalInvestedEl.textContent = formatCurrency(amount);
        }
        
        // --- Carte 4 : Objectifs atteints ---
        const goalsAchievedEl = document.getElementById('goalsAchieved');
        if (goalsAchievedEl) {
            const count = data.goals_achieved || 0;
            goalsAchievedEl.textContent = count;
        }
        
        return data;
        
    } catch (error) {
        // En cas d'erreur, on l'affiche dans la console (pour débogage)
        console.error('❌ Erreur lors du chargement du dashboard:', error);
        // Afficher une notification à l'utilisateur (message traduit)
        showToastMessage(t('Erreur lors du chargement des données', 'common.error'), 'error');
        return null;
    }
}

// ==============================================================
// 6. CHARGER LE WIDGET INVESTISSEMENTS (POUR LE DASHBOARD)
// ==============================================================
// Cette fonction appelle l'API GET /api/investments/summary
// et met à jour la 5ème carte du dashboard
// ==============================================================
async function loadInvestmentsWidget() {
    // Récupérer l'élément qui contiendra la valeur des investissements
    const container = document.getElementById('investmentsValue');
    // Récupérer l'élément qui contiendra le changement (plus-value)
    const changeContainer = document.getElementById('investmentsChange');
    
    // Sécurité : si l'élément n'existe pas, on arrête (page sans widget)
    if (!container) return;
    
    try {
        // Appel API pour récupérer le résumé des investissements
        // Note : cette API a été créée dans le module investissements
        const summary = await apiGet('/investments/summary');
        
        if (summary) {
            // Afficher la valeur actuelle totale
            container.textContent = formatCurrency(summary.total_current_value || 0);
            
            // Afficher le changement (plus-value/moins-value) si l'élément existe
            if (changeContainer) {
                const returnPercent = summary.return_percent || 0;
                const returnValue = summary.total_return || 0;
                const isPositive = returnValue >= 0;
                const arrow = isPositive ? '↑' : '↓';
                const color = isPositive ? '#00c853' : '#ef4444';
                
                // Afficher le pourcentage et la valeur absolue
                changeContainer.innerHTML = `<span style="color: ${color}">${arrow} ${Math.abs(returnPercent).toFixed(1)}%</span> (${formatCurrency(Math.abs(returnValue))})`;
            }
        } else {
            // Fallback : aucune donnée
            container.textContent = formatCurrency(0);
            if (changeContainer) changeContainer.innerHTML = '';
        }
        
    } catch (error) {
        // En cas d'erreur (ex: module investissements pas encore installé)
        console.error('❌ Erreur lors du chargement du widget investissements:', error);
        container.textContent = formatCurrency(0);
        if (changeContainer) changeContainer.innerHTML = '';
    }
}

// ==============================================================
// 7. CHARGER LES DONNÉES POUR LES GRAPHIQUES
// ==============================================================
// Cette fonction appelle deux API :
//   - /dashboard/cashflow        → flux de trésorerie (courbe)
//   - /dashboard/expenses-by-category → dépenses par catégorie (camembert)
// ==============================================================
async function loadCharts() {
    try {
        // Récupérer les données du flux de trésorerie (12 derniers mois)
        const cashflowData = await apiGet('/dashboard/cashflow?months=12');
        
        // Récupérer les données des dépenses par catégorie (mois en cours)
        const expensesByCategory = await apiGet('/dashboard/expenses-by-category');
        
        // Créer les graphiques (on passe un tableau vide si pas de données)
        createCashflowChart(cashflowData || []);
        createExpensesChart(expensesByCategory || []);
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des graphiques:', error);
        showToastMessage(t('Erreur lors du chargement des graphiques', 'common.error'), 'error');
        
        // Même en cas d'erreur, on affiche des graphiques vides
        createCashflowChart([]);
        createExpensesChart([]);
    }
}

// ==============================================================
// 8. CRÉER LE GRAPHIQUE DE CASHFLOW (COURBE)
// ==============================================================
// Paramètre : data - tableau des données mensuelles
// Format attendu : [{ month: "2026-05", total_inflows: 2500, total_outflows: 500 }, ...]
// ==============================================================
function createCashflowChart(data) {
    // Récupérer l'élément canvas (zone de dessin du graphique)
    const canvas = document.getElementById('cashflowChart');
    
    // Sécurité : si le canvas n'existe pas, on arrête
    if (!canvas) {
        console.warn('⚠️ Canvas cashflowChart non trouvé');
        return;
    }
    
    // Détruire l'ancien graphique s'il existe (évite les fuites mémoire)
    if (cashflowChart && typeof cashflowChart.destroy === 'function') {
        cashflowChart.destroy();
        cashflowChart = null;
    }
    
    // Extraire les données pour Chart.js
    // .map() : transforme chaque élément du tableau
    // .filter() : filtre les éléments invalides
    const months = data.map(item => item.month || '');
    const inflows = data.map(item => item.total_inflows || 0);
    const outflows = data.map(item => item.total_outflows || 0);
    
    // Traduction des légendes
    const inflowsLabel = t('Entrées (revenus)', 'dashboard.inflows_label');
    const outflowsLabel = t('Sorties (dépenses)', 'dashboard.outflows_label');
    
    // Cas où il n'y a pas de données
    if (months.length === 0) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = '14px Arial';
        ctx.fillStyle = '#9ca3af';
        ctx.textAlign = 'center';
        
        // Message traduit
        const noDataMsg = t('Aucune donnée de trésorerie', 'dashboard.no_cashflow_data');
        ctx.fillText(noDataMsg, canvas.width / 2, canvas.height / 2);
        return;
    }
    
    // Configuration du graphique Chart.js
    const config = {
        type: 'line',  // Graphique en courbe
        data: {
            labels: months,  // Les mois sur l'axe X
            datasets: [
                {
                    // Première courbe : Entrées (revenus)
                    label: inflowsLabel,
                    data: inflows,
                    borderColor: '#00c853',           // Vert (couleur de la ligne)
                    backgroundColor: 'rgba(0, 200, 83, 0.1)', // Vert transparent
                    fill: true,                       // Remplir sous la courbe
                    tension: 0.3,                     // Arrondi des courbes
                    pointRadius: 4,                   // Taille des points
                    pointHoverRadius: 6               // Taille des points au survol
                },
                {
                    // Deuxième courbe : Sorties (dépenses)
                    label: outflowsLabel,
                    data: outflows,
                    borderColor: '#ef4444',           // Rouge
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }
            ]
        },
        options: {
            responsive: true,          // Le graphique s'adapte à la taille du conteneur
            maintainAspectRatio: true, // Conserve les proportions
            plugins: {
                // tooltip : l'infobulle qui apparaît au survol
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${formatCurrency(context.raw)}`;
                        }
                    }
                },
                // legend : la légende en haut du graphique
                legend: {
                    position: 'top'
                }
            },
            scales: {
                y: {
                    ticks: {
                        callback: function(value) {
                            return formatCurrency(value);
                        }
                    }
                }
            }
        }
    };
    
    // Créer le nouveau graphique
    cashflowChart = new Chart(canvas, config);
}

// ==============================================================
// 9. CRÉER LE GRAPHIQUE DES DÉPENSES PAR CATÉGORIE (CAMEMBERT)
// ==============================================================
// Paramètre : data - tableau des dépenses par catégorie
// Format attendu : [{ category_name: "Alimentation", actually_spent: 45.90 }, ...]
//
// ⭐⭐⭐ C'EST ICI QUE SE FAIT LA TRADUCTION DES CATÉGORIES ⭐⭐⭐
// ==============================================================
function createExpensesChart(data) {
    const canvas = document.getElementById('expensesChart');
    if (!canvas) {
        console.warn('⚠️ Canvas expensesChart non trouvé');
        return;
    }
    
    // Détruire l'ancien graphique s'il existe
    if (expensesChart && typeof expensesChart.destroy === 'function') {
        expensesChart.destroy();
        expensesChart = null;
    }
    
    // ⭐⭐⭐ ÉTAPE CRITIQUE : TRADUCTION DES NOMS DE CATÉGORIES ⭐⭐⭐
    // On transforme chaque nom de catégorie (ex: "Alimentation") en version traduite
    const categories = data.map(item => {
        const originalName = item.category_name;
        // Utiliser la fonction de traduction dédiée
        return translateCategoryName(originalName);
    });
    
    const amounts = data.map(item => item.actually_spent || 0);
    
    // Cas où il n'y a pas de données
    if (categories.length === 0 || amounts.every(a => a === 0)) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = '14px Arial';
        ctx.fillStyle = '#9ca3af';
        ctx.textAlign = 'center';
        
        // Message traduit
        const noDataMsg = t('Aucune dépense ce mois-ci', 'dashboard.no_expenses_data');
        ctx.fillText(noDataMsg, canvas.width / 2, canvas.height / 2);
        return;
    }
    
    // Palette de couleurs pour le camembert (10 couleurs différentes)
    const colors = [
        '#00c853', '#3b82f6', '#ef4444', '#f59e0b', '#8b5cf6',
        '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1'
    ];
    
    // Associer une couleur à chaque catégorie (cycle si plus de 10 catégories)
    const backgroundColors = categories.map((_, i) => colors[i % colors.length]);
    
    const config = {
        type: 'pie',  // 'pie' = camembert (graphique circulaire)
        data: {
            labels: categories,  // ⭐⭐⭐ LES CATÉGORIES SONT MAINTENANT TRADUITES ⭐⭐⭐
            datasets: [{
                data: amounts,
                backgroundColor: backgroundColors,
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.raw || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percent = total > 0 ? (value / total * 100).toFixed(1) : 0;
                            return `${label}: ${formatCurrency(value)} (${percent}%)`;
                        }
                    }
                },
                legend: {
                    position: 'right'
                }
            }
        }
    };
    
    // Créer le nouveau graphique
    expensesChart = new Chart(canvas, config);
}

// ==============================================================
// 10. CHARGER LES OBJECTIFS D'ÉPARGNE (pour le dashboard)
// ==============================================================
// Affiche les 3 premiers objectifs dans la section du dashboard
// ==============================================================
async function loadSavingsGoals() {
    const container = document.getElementById('savingsGoalsList');
    if (!container) return;
    
    try {
        // Appel API pour récupérer les objectifs
        const goals = await apiGet('/savings/goals');
        
        // Sécurité : vérifier que goals existe et est un tableau
        if (!goals || !Array.isArray(goals) || goals.length === 0) {
            const noGoalsMsg = t('Aucun objectif d\'épargne', 'savings.no_goals');
            const addGoalMsg = t('Créer mon premier objectif', 'savings.add_goal');
            
            container.innerHTML = `
                <div class="empty-state" style="text-align: center; padding: 40px;">
                    <i class="fas fa-piggy-bank" style="font-size: 48px; color: #cbd5e1;"></i>
                    <p style="margin-top: 16px;">${escapeHtml(noGoalsMsg)}</p>
                    <a href="savings.html" style="color: #00c853;">${escapeHtml(addGoalMsg)}</a>
                </div>
            `;
            return;
        }
        
        // Afficher seulement les 3 premiers objectifs (pour ne pas surcharger le dashboard)
        const displayGoals = goals.slice(0, 3);
        
        let html = '';
        for (const goal of displayGoals) {
            // Sécurité : valeurs par défaut si certaines propriétés sont manquantes
            const progressPercent = goal.progress_percent || 0;
            const statusText = goal.status === 'Atteint' 
                ? t('🎉 Atteint', 'savings.status_achieved')
                : t('🟢 En cours', 'savings.status_in_progress');
            const statusClass = goal.status === 'Atteint' ? 'badge-success' : 'badge-info';
            const deadlineLabel = t('Échéance', 'savings.deadline');
            const recommendedLabel = t('Recommandé', 'savings.monthly_recommended');
            const perMonthLabel = t('mois', 'savings.per_month');
            
            html += `
                <div style="border: 1px solid var(--border-color); border-radius: 12px; padding: 16px; margin-bottom: 12px; cursor: pointer;" 
                     onclick="window.location.href='savings.html'">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                        <div>
                            <div style="font-weight: 600;">${escapeHtml(goal.goal_name)}</div>
                            <div style="font-size: 12px; color: var(--text-gray);">${escapeHtml(goal.goal_type)}</div>
                        </div>
                        <span class="badge ${statusClass}">${escapeHtml(statusText)}</span>
                    </div>
                    <div style="margin: 12px 0;">
                        <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
                            <span>${formatCurrency(goal.current_amount)} / ${formatCurrency(goal.target_amount)}</span>
                            <span>${progressPercent.toFixed(1)}%</span>
                        </div>
                        <div style="background: var(--border-color); border-radius: 20px; height: 8px; overflow: hidden;">
                            <div style="background: #00c853; width: ${progressPercent}%; height: 100%; border-radius: 20px;"></div>
                        </div>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 12px; color: var(--text-gray);">
                        <span>${escapeHtml(deadlineLabel)} : ${formatDate(goal.deadline)}</span>
                        <span>${escapeHtml(recommendedLabel)} : ${formatCurrency(goal.monthly_recommended)}/${escapeHtml(perMonthLabel)}</span>
                    </div>
                </div>
            `;
        }
        
        container.innerHTML = html;
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des objectifs:', error);
        const errorMsg = t('Erreur lors du chargement', 'common.error');
        container.innerHTML = `<div class="empty-state">${escapeHtml(errorMsg)}</div>`;
    }
}

// ==============================================================
// 11. CHARGER LES DERNIÈRES TRANSACTIONS
// ==============================================================
// Affiche les 5 dernières transactions (dépenses + revenus mélangés)
// ==============================================================
async function loadRecentTransactions() {
    const container = document.getElementById('recentTransactions');
    if (!container) return;
    
    try {
        // Promise.all() : exécute plusieurs requêtes en parallèle (plus rapide)
        const [expenses, income] = await Promise.all([
            apiGet('/expenses?per_page=5'),
            apiGet('/income?per_page=5')
        ]);
        
        let transactions = [];
        
        // Ajouter les dépenses à la liste (avec vérification de sécurité)
        if (expenses && expenses.expenses && Array.isArray(expenses.expenses)) {
            expenses.expenses.forEach(e => {
                transactions.push({
                    type: 'expense',
                    date: e.expense_date,
                    amount: e.amount,
                    description: e.description || t('Dépense', 'expenses.title')
                });
            });
        }
        
        // Ajouter les revenus à la liste
        if (income && income.incomes && Array.isArray(income.incomes)) {
            income.incomes.forEach(i => {
                transactions.push({
                    type: 'income',
                    date: i.income_date,
                    amount: i.amount,
                    description: i.source || i.description || t('Revenu', 'income.title')
                });
            });
        }
        
        // Trier par date (du plus récent au plus ancien)
        // new Date(b.date) - new Date(a.date) : comparaison de dates
        transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        // Garder seulement les 5 plus récentes
        transactions = transactions.slice(0, 5);
        
        if (transactions.length === 0) {
            const noTransactionsMsg = t('Aucune transaction récente', 'dashboard.no_transactions');
            container.innerHTML = `<div class="empty-state">${escapeHtml(noTransactionsMsg)}</div>`;
            return;
        }
        
        let html = '';
        for (const txn of transactions) {
            const amountColor = txn.type === 'expense' ? '#ef4444' : '#00c853';
            const amountPrefix = txn.type === 'expense' ? '- ' : '+ ';
            
            html += `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--border-color);">
                    <div>
                        <div style="font-weight: 500; font-size: 14px;">${escapeHtml(txn.description)}</div>
                        <div style="font-size: 12px; color: var(--text-gray);">${formatDate(txn.date)}</div>
                    </div>
                    <div style="font-weight: 600; color: ${amountColor};">${amountPrefix}${formatCurrency(txn.amount)}</div>
                </div>
            `;
        }
        
        container.innerHTML = html;
        
    } catch (error) {
        console.error('❌ Erreur lors du chargement des transactions:', error);
        const errorMsg = t('Erreur lors du chargement', 'common.error');
        container.innerHTML = `<div class="empty-state">${escapeHtml(errorMsg)}</div>`;
    }
}

// ==============================================================
// 🆕 12. CHARGER LES DERNIÈRES NOTIFICATIONS (WIDGET DASHBOARD)
// ==============================================================
// Cette fonction appelle l'API GET /api/notifications
// pour récupérer les 5 dernières notifications non lues.
// Elle affiche :
//   - Un badge avec le nombre total de non lues
//   - La liste des notifications (avec icône, message, âge)
//   - Un bouton "Marquer comme lu" pour chaque notification
// ==============================================================
async function loadRecentNotifications() {
    // Récupérer les conteneurs HTML
    const container = document.getElementById('recentNotificationsList');
    const badge = document.getElementById('widgetUnreadBadge');
    
    // Sécurité : si le conteneur n'existe pas, on arrête
    if (!container) return;
    
    try {
        // Appel API pour récupérer les 5 dernières notifications non lues
        // Paramètres :
        //   - page=1 : première page
        //   - per_page=5 : 5 éléments par page
        //   - include_read=false : seulement les non lues
        const response = await apiGet('/notifications?page=1&per_page=5&include_read=false');
        
        // Sécurité : vérifier que la réponse est valide
        if (!response || !response.notifications) {
            throw new Error('Réponse API invalide');
        }
        
        const notifications = response.notifications;
        const unreadCount = response.unread_count || 0;
        
        // --------------------------------------------------------
        // METTRE À JOUR LE BADGE (compteur de non lues)
        // --------------------------------------------------------
        if (badge) {
            badge.textContent = unreadCount;
            // Afficher le badge seulement s'il y a des non lues
            if (unreadCount > 0) {
                badge.style.display = 'inline-block';
            } else {
                badge.style.display = 'none';
            }
        }
        
        // --------------------------------------------------------
        // AFFICHER LE BADGE DANS LE MENU (si présent)
        // --------------------------------------------------------
        // Certaines pages ont un badge dans la barre de navigation
        const menuBadge = document.getElementById('menuNotificationsBadge');
        if (menuBadge) {
            menuBadge.textContent = unreadCount;
            menuBadge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
        }
        
        // --------------------------------------------------------
        // CAS 1 : AUCUNE NOTIFICATION
        // --------------------------------------------------------
        if (notifications.length === 0) {
            // Message traduit : "Aucune notification"
            const noNotificationsMsg = t('Aucune notification', 'notifications.no_notifications');
            container.innerHTML = `
                <div class="empty-state" style="padding: 32px;">
                    <i class="fas fa-bell-slash" style="font-size: 32px; opacity: 0.5;"></i>
                    <p style="margin-top: 12px;">${escapeHtml(noNotificationsMsg)}</p>
                </div>
            `;
            return;
        }
        
        // --------------------------------------------------------
        // CAS 2 : GÉNÉRER LE HTML DES NOTIFICATIONS
        // --------------------------------------------------------
        let html = '';
        
        // Parcourir chaque notification
        for (const notif of notifications) {
            // Récupérer l'icône selon le type d'alerte
            const icon = getAlertIcon(notif.alert_type);
            
            // Formater l'âge de la notification (ex: "il y a 5 minutes")
            const ageText = formatNotificationAge(notif.age_minutes);
            
            // Protéger le message contre les injections XSS
            const message = escapeHtml(notif.message);
            
            // Classe CSS supplémentaire si la notification est non lue
            const unreadClass = !notif.is_read ? 'unread' : '';
            
            html += `
                <div class="recent-notification-item ${unreadClass}" data-id="${notif.alert_id}">
                    <div class="notification-icon">${icon}</div>
                    <div class="notification-details">
                        <div class="notification-message">${message}</div>
                        <div class="notification-time">${ageText}</div>
                    </div>
                    ${!notif.is_read ? `
                        <button class="mark-read-btn" onclick="markSingleNotificationRead(${notif.alert_id}, event)">
                            <i class="fas fa-check-circle"></i>
                        </button>
                    ` : ''}
                </div>
            `;
        }
        
        // Insérer le HTML dans le conteneur
        container.innerHTML = html;
        
    } catch (error) {
        // En cas d'erreur (réseau, API indisponible, etc.)
        console.error('❌ Erreur lors du chargement des notifications dashboard:', error);
        
        // Message d'erreur traduit
        const errorMsg = t('Erreur lors du chargement des notifications', 'common.error');
        container.innerHTML = `
            <div class="empty-state" style="padding: 32px; color: var(--danger);">
                <i class="fas fa-exclamation-circle"></i>
                <p style="margin-top: 12px;">${escapeHtml(errorMsg)}</p>
            </div>
        `;
    }
}

// ==============================================================
// 🆕 13. MARQUER UNE NOTIFICATION COMME LUE (DEPUIS LE DASHBOARD)
// ==============================================================
// Cette fonction est appelée quand l'utilisateur clique sur
// le bouton ✓ d'une notification.
//
// Paramètres :
//   - notificationId : l'ID de la notification à marquer
//   - event : l'événement JavaScript (pour arrêter la propagation)
// ==============================================================
async function markSingleNotificationRead(notificationId, event) {
    // Empêcher le clic de se propager à l'élément parent
    if (event) {
        event.stopPropagation();
    }
    
    // Trouver le bouton qui a été cliqué (pour le désactuer)
    const btn = event ? event.target.closest('.mark-read-btn') : null;
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    }
    
    try {
        // Appel API PUT pour marquer la notification comme lue
        await apiPut(`/notifications/${notificationId}/read`, {});
        
        // Recharger le widget pour mettre à jour l'affichage
        await loadRecentNotifications();
        
        // Afficher une notification de succès (toast)
        showToastMessage(
            t('Notification marquée comme lue', 'notifications.marked_read'),
            'success'
        );
        
    } catch (error) {
        console.error('❌ Erreur lors du marquage:', error);
        
        // Afficher une notification d'erreur
        showToastMessage(
            error.message || t('Erreur', 'common.error'),
            'error'
        );
        
        // Réactiver le bouton en cas d'erreur
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-check-circle"></i>';
        }
    }
}

// ==============================================================
// 🆕 14. ICÔNE SELON LE TYPE D'ALERTE
// ==============================================================
// Cette fonction retourne le HTML d'une icône FontAwesome
// adaptée au type d'alerte.
//
// Types possibles :
//   - budget_warning      → triangle orange (⚠️)
//   - goal_achieved       → trophée vert (🏆)
//   - savings_reminder    → cloche bleue (🔔)
//   - investment_maturity → courbe violette (📈)
//   - anomaly             → bouclier rouge (🛡️)
//   - default             → cercle gris (ℹ️)
// ==============================================================
function getAlertIcon(alertType) {
    switch (alertType) {
        case 'budget_warning':
            return '<i class="fas fa-exclamation-triangle" style="color: #f59e0b;"></i>';
        case 'goal_achieved':
            return '<i class="fas fa-trophy" style="color: #00c853;"></i>';
        case 'savings_reminder':
            return '<i class="fas fa-bell" style="color: #3b82f6;"></i>';
        case 'investment_maturity':
            return '<i class="fas fa-chart-line" style="color: #8b5cf6;"></i>';
        case 'anomaly':
            return '<i class="fas fa-shield-alt" style="color: #ef4444;"></i>';
        default:
            return '<i class="fas fa-info-circle" style="color: #6c757d;"></i>';
    }
}

// ==============================================================
// 🆕 15. FORMATER L'ÂGE D'UNE NOTIFICATION
// ==============================================================
// Convertit un nombre de minutes en texte lisible.
//
// Exemples :
//   - 0 minutes  → "À l'instant"
//   - 5 minutes  → "5 minutes"
//   - 90 minutes → "2 heures"
//   - 1500 minutes → "1 jour"
//
// Paramètre : ageMinutes (nombre de minutes écoulées)
// Retourne : une chaîne de caractères traduite
// ==============================================================
function formatNotificationAge(ageMinutes) {
    // Sécurité : si ageMinutes n'est pas défini
    if (ageMinutes === undefined || ageMinutes === null) {
        return '';
    }
    
    // Moins d'une minute
    if (ageMinutes < 1) {
        return t('À l\'instant', 'notifications.just_now');
    }
    
    // Entre 1 minute et 59 minutes
    if (ageMinutes < 60) {
        return `${ageMinutes} ${t('minutes', 'notifications.minutes_ago')}`;
    }
    
    // Entre 1 heure et 23 heures
    if (ageMinutes < 1440) { // 1440 minutes = 24 heures
        const hours = Math.floor(ageMinutes / 60);
        return `${hours} ${t('heures', 'notifications.hours_ago')}`;
    }
    
    // Plus d'un jour
    const days = Math.floor(ageMinutes / 1440);
    return `${days} ${t('jours', 'notifications.days_ago')}`;
}

// ==============================================================
// 🆕 16. AFFICHER UN MESSAGE TOAST (NOTIFICATION TEMPORAIRE)
// ==============================================================
// Crée une petite bulle qui apparaît en bas à droite de l'écran
// et disparaît après 3 secondes.
//
// Paramètres :
//   - message : le texte à afficher
//   - type : 'success', 'error', ou 'info' (change la couleur)
// ==============================================================
function showToastMessage(message, type = 'info') {
    // Créer l'élément toast
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Choisir l'icône selon le type
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    // Remplir le contenu
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${escapeHtml(message)}</span>
    `;
    
    // Ajouter au body
    document.body.appendChild(toast);
    
    // Supprimer après 3 secondes
    setTimeout(() => {
        if (toast && toast.remove) {
            toast.remove();
        }
    }, 3000);
}

// ==============================================================
// 🆕 17. INITIALISER LE WIDGET DASHBOARD NOTIFICATIONS
// ==============================================================
// Cette fonction attend que les traductions soient prêtes
// avant de charger les notifications.
// ==============================================================
function initDashboardWidget() {
    // Vérifier que le conteneur des notifications existe
    if (document.getElementById('recentNotificationsList')) {
        // Attendre que les traductions soient chargées
        // currentTranslations est défini dans i18n.js
        const checkInterval = setInterval(() => {
            if (typeof currentTranslations !== 'undefined' && 
                currentTranslations && 
                Object.keys(currentTranslations).length > 0) {
                clearInterval(checkInterval);
                loadRecentNotifications();
            }
        }, 100);
        
        // Timeout de sécurité (5 secondes max)
        setTimeout(() => {
            clearInterval(checkInterval);
            if (typeof loadRecentNotifications === 'function') {
                loadRecentNotifications();
            }
        }, 5000);
    }
}

// ==============================================================
// 18. INITIALISATION (point d'entrée)
// ==============================================================
// Cette fonction est appelée par app.js quand la page dashboard est chargée
// Elle charge toutes les données en parallèle pour un affichage rapide
// ==============================================================
async function initDashboard() {
    console.log('🚀 Initialisation du dashboard...');
    
    try {
        // Charger toutes les données en parallèle
        // Promise.all() exécute les promesses simultanément (plus rapide)
        await Promise.all([
            loadDashboard(),           // KPI (dépenses, épargne, investissements, objectifs)
            loadInvestmentsWidget(),   // Widget investissements (5ème KPI)
            loadCharts(),              // Graphiques (cashflow, dépenses par catégorie)
            loadSavingsGoals(),        // Objectifs d'épargne (3 premiers)
            loadRecentTransactions()   // Dernières transactions (5 dernières)
        ]);
        
        // 🆕 Initialiser le widget notifications (après les autres données)
        initDashboardWidget();
        
        console.log('✅ Dashboard initialisé avec succès');
        
    } catch (error) {
        console.error('❌ Erreur lors de l\'initialisation du dashboard:', error);
        showToastMessage(
            t('Erreur lors du chargement du tableau de bord', 'common.error'),
            'error'
        );
    }
}

// ==============================================================
// 19. EXPOSER LES FONCTIONS NÉCESSAIRES À L'EXTÉRIEUR
// ==============================================================
// window.nomFonction = nomFonction : rend la fonction accessible
// globalement pour que app.js ou d'autres scripts puissent l'appeler
// ==============================================================
window.initDashboard = initDashboard;
window.t = t;  // Exposée pour les autres modules qui pourraient en avoir besoin
window.showToastMessage = showToastMessage;  // Exposée pour les autres modules
window.markSingleNotificationRead = markSingleNotificationRead;  // Exposée pour le HTML
window.loadRecentNotifications = loadRecentNotifications;  // Exposée pour rechargement manuel

// ==============================================================
// 20. DÉMARRAGE AUTOMATIQUE (si la page est dashboard)
// ==============================================================
// Ce bloc s'exécute immédiatement quand le script est chargé
// Il vérifie si on est sur la page dashboard (présence des éléments)
// Si oui, il lance l'initialisation
// ==============================================================
if (document.getElementById('cashflowChart') || document.getElementById('expensesChart')) {
    // Petit délai pour s'assurer que le DOM est complètement chargé
    setTimeout(() => {
        initDashboard();
    }, 100);
}

// ===================================================================
// FIN DE dashboard.js
// ===================================================================