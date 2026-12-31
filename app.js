/* =========================================================
   FAMILY GUARD — LIFE OS (Édition iPhone 16)
   Application familiale intelligente en HTML5, CSS3 & JS ES6 natif
   Stockage : LocalStorage | Compatible iPhone / Safari / GitHub Pages
   ========================================================= */
(() => {
  'use strict';

  const STORAGE_KEY = 'family_guard_life_os_v2';
  const LEGACY_KEY = 'family_guard_life_os_v1';

  const ANIME_ASSETS = {
    homeHouse: './src/assets/images/anime_home_house_1798493742696.jpg',
    walidAvatar: './src/assets/images/anime_walid_avatar_1798493742617.jpg',
    mountainGoal: './src/assets/images/anime_mountain_goal_1798493743767.jpg',
    progressionTorii: './src/assets/images/anime_progression_torii_1798493744249.jpg',
    zenLotus: './src/assets/images/anime_zen_lotus_1798493743843.jpg',
  };

  const EXPENSE_TAGS = ['Nécessaire', 'Plaisir choisi', 'Évitable', 'Regrettable'];
  const OUT_OF_ENVELOPE_ID = '__hors_enveloppe__';
  const DEFAULT_FAMILY_MEMBERS = ['Famille', 'Rana', 'Walid', 'Enfant', 'Parent'];
  const AVOIDED_CATS = ['Café', 'Jus', 'Cigarettes', 'Achat impulsif', 'Autres'];
  const STOCK_CATS = ['Alimentation', 'Boissons', 'Nettoyage', 'Papier', 'Divers'];
  const STOCK_ZONES = ['Toutes', 'Frigo', 'Congélateur', 'Placard', 'Autre'];

  function normalizeMembersList(rawMembers, expenses) {
    const set = new Set(['Famille']);
    const src = Array.isArray(rawMembers) && rawMembers.length ? rawMembers : DEFAULT_FAMILY_MEMBERS;
    src.forEach((m) => {
      const clean = String(m || '').trim();
      if (clean) set.add(clean);
    });
    if (Array.isArray(expenses)) {
      expenses.forEach((e) => {
        const clean = String(e?.person || '').trim();
        if (clean) set.add(clean);
      });
    }
    return Array.from(set);
  }

  function getFamilyMembers() {
    if (!state || !Array.isArray(state.members) || !state.members.length) {
      return [...DEFAULT_FAMILY_MEMBERS];
    }
    return state.members;
  }

  // ---------------- UTILITAIRES ----------------
  const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const roundDT = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const currentMonthKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  function shiftMonth(mk, delta) {
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function advanceDueDate(isoDate, frequency) {
    const monthsMap = { mensuel: 1, trimestriel: 3, semestriel: 6, annuel: 12 };
    const addMonths = monthsMap[frequency] || 1;
    const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? new Date(`${isoDate}T12:00:00`) : new Date();
    const targetDay = base.getDate();
    base.setDate(1);
    base.setMonth(base.getMonth() + addMonths);
    const maxDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    base.setDate(Math.min(targetDay, maxDay));
    return base.toISOString().slice(0, 10);
  }

  function normalizeStockZone(raw) {
    const s = String(raw || '').toLowerCase();
    if (s.includes('cong')) return 'Congélateur';
    if (s.includes('frigo') || s.includes('réfrig') || s.includes('frais')) return 'Frigo';
    if (s.includes('placard') || s.includes('épic') || s.includes('alim') || s.includes('boiss')) return 'Placard';
    if (s.includes('autre') || s.includes('nettoy') || s.includes('papier') || s.includes('divers') || s.includes('équip')) return 'Autre';
    return 'Placard';
  }

  function formatMonthLabel(mk) {
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(n) {
    const v = roundDT(n);
    const isInt = Math.abs(v - Math.round(v)) < 0.001;
    return isInt
      ? Math.round(v).toLocaleString('en-US')
      : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  }

  function money(n) {
    if (state?.settings?.privacyMode) {
      return `•••• ${esc(state.profile.currency)}`;
    }
    return `${fmt(n)} ${esc(state.profile.currency)}`;
  }

  function daysBetween(isoTarget) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const t = new Date(isoTarget + 'T00:00:00');
    return Math.round((t - now) / 86400000);
  }

  function formatMinutes(min) {
    const m = Math.max(0, Math.round(min));
    return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
  }

  function showToast(msg) {
    const region = document.getElementById('toast-region');
    if (!region) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    region.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 2600);
  }

  function hashPin(pin) {
    const str = `fg_lifeos_v3:${String(pin || '')}`;
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `h_${(h >>> 0).toString(16)}`;
  }

  function isStandaloneMode() {
    return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function isIosSafari() {
    const ua = navigator.userAgent || '';
    return /iP(hone|ad|od)/i.test(ua) && /WebKit/i.test(ua) && !/CriOS|FxiOS/i.test(ua);
  }

  function formatBackupAge(iso) {
    if (!iso) return 'Jamais sauvegardé — pensez à exporter en JSON.';
    const d = Math.abs(daysBetween(iso.slice(0, 10)));
    if (d === 0) return 'Dernière sauvegarde : aujourd’hui ✓';
    if (d === 1) return 'Dernière sauvegarde : hier';
    return `Dernière sauvegarde : il y a ${d} jours${d >= 7 ? ' (recommandé : sauvegarder)' : ''}`;
  }

  // ---------------- DONNÉES PAR DÉFAUT ----------------
  function createDefaultState() {
    const mk = currentMonthKey();
    const nextDue = (offsetDays) => {
      const d = new Date();
      d.setDate(d.getDate() + offsetDays);
      return d.toISOString().slice(0, 10);
    };
    const pastDate = (offsetDays) => {
      const d = new Date();
      d.setDate(d.getDate() - offsetDays);
      return d.toISOString().slice(0, 10);
    };

    const prevMk = shiftMonth(mk, -1);

    return {
      schemaVersion: 3,
      profile: {
        name: 'Walid',
        tagline: 'Ensemble vers une vie équilibrée',
        currency: 'DT',
      },
      members: [...DEFAULT_FAMILY_MEMBERS],
      settings: {
        oledMode: false,
        privacyMode: false,
        pinHash: '',
      },
      lastBackupAt: null,
      activeMonth: mk,
      openingCash: 1000,
      incomes: [
        { id: 'inc-1', source: 'Salaire principal', amount: 2690, date: `${mk}-01`, monthKey: mk, note: 'Virement mensuel' },
        { id: 'inc-2', source: 'Projet freelance', amount: 500, date: `${mk}-12`, monthKey: mk, note: 'Design web' },
        { id: 'inc-prev-1', source: 'Salaire principal', amount: 2690, date: `${prevMk}-01`, monthKey: prevMk, note: 'Mois précédent' },
      ],
      envelopes: [
        { id: 'env-alim', name: 'Alimentation', icon: 'basket', budget: 800, color: '#4be86b', carryoverByMonth: { [mk]: 0 }, allocatedByMonth: { [mk]: 800, [prevMk]: 800 } },
        { id: 'env-voit', name: 'Voiture', icon: 'car', budget: 400, color: '#86e87e', carryoverByMonth: { [mk]: 140 }, allocatedByMonth: { [mk]: 260, [prevMk]: 200 } },
        { id: 'env-fam', name: 'Enfants & Famille', icon: 'family', budget: 300, color: '#67f0b2', carryoverByMonth: { [mk]: 0 }, allocatedByMonth: { [mk]: 300, [prevMk]: 300 } },
        { id: 'env-lois', name: 'Loisirs', icon: 'gamepad', budget: 200, color: '#f6d658', carryoverByMonth: { [mk]: 0 }, allocatedByMonth: { [mk]: 200, [prevMk]: 200 } },
        { id: 'env-sante', name: 'Santé', icon: 'heart', budget: 200, color: '#f4c44e', carryoverByMonth: { [mk]: 0 }, allocatedByMonth: { [mk]: 200, [prevMk]: 200 } },
        { id: 'env-mais', name: 'Maison', icon: 'home', budget: 250, color: '#60a5fa', carryoverByMonth: { [mk]: 0 }, allocatedByMonth: { [mk]: 250, [prevMk]: 250 } },
      ],
      expenses: [
        { id: 'exp-1', envelopeId: 'env-alim', description: 'Marché & épicerie', amount: 420, dateTime: `${pastDate(6)} 10:30`, monthKey: mk, category: 'Alimentation', person: 'Walid', note: 'Courses semaine', tag: 'Nécessaire' },
        { id: 'exp-2', envelopeId: 'env-alim', description: 'Fruits, légumes & lait', amount: 260, dateTime: `${pastDate(2)} 18:15`, monthKey: mk, category: 'Alimentation', person: 'Rana', note: '', tag: 'Nécessaire' },
        { id: 'exp-3', envelopeId: 'env-voit', description: 'Carburant', amount: 180, dateTime: `${pastDate(5)} 08:20`, monthKey: mk, category: 'Voiture', person: 'Walid', note: 'Plein', tag: 'Nécessaire' },
        { id: 'exp-4', envelopeId: 'env-fam', description: 'Fournitures & sortie', amount: 210, dateTime: `${pastDate(4)} 15:40`, monthKey: mk, category: 'Enfants & Famille', person: 'Famille', note: '', tag: 'Plaisir choisi' },
        { id: 'exp-5', envelopeId: 'env-lois', description: 'Café & snacks', amount: 75, dateTime: `${pastDate(3)} 16:00`, monthKey: mk, category: 'Loisirs', person: 'Walid', note: 'À réduire', tag: 'Évitable' },
        { id: 'exp-6', envelopeId: 'env-lois', description: 'Achat gadget impulsif', amount: 65, dateTime: `${pastDate(1)} 20:10`, monthKey: mk, category: 'Loisirs', person: 'Walid', note: 'Non prévu', tag: 'Regrettable' },
        { id: 'exp-7', envelopeId: 'env-sante', description: 'Pharmacie', amount: 90, dateTime: `${pastDate(7)} 11:00`, monthKey: mk, category: 'Santé', person: 'Rana', note: '', tag: 'Nécessaire' },
        { id: 'exp-p1', envelopeId: 'env-alim', description: 'Courses mois précédent', amount: 730, dateTime: `${prevMk}-18 11:00`, monthKey: prevMk, category: 'Alimentation', person: 'Famille', note: '', tag: 'Nécessaire' },
        { id: 'exp-p2', envelopeId: 'env-voit', description: 'Carburant mois précédent', amount: 140, dateTime: `${prevMk}-10 09:00`, monthKey: prevMk, category: 'Voiture', person: 'Walid', note: '', tag: 'Nécessaire' },
        { id: 'exp-p3', envelopeId: 'env-lois', description: 'Loisirs mois précédent', amount: 185, dateTime: `${prevMk}-21 19:00`, monthKey: prevMk, category: 'Loisirs', person: 'Rana', note: '', tag: 'Plaisir choisi' },
      ],
      transfers: [],
      stockItems: [
        { id: 'st-lait', name: 'Lait', qty: 2, unit: 'bouteilles', zone: 'Frigo', price: 1.5, category: 'Boissons', purchasedAt: pastDate(3), expiryDate: nextDue(4), minThreshold: 2, isMajorPurchase: false, icon: 'milk', priceHistory: [{ date: pastDate(30), price: 1.4 }, { date: pastDate(3), price: 1.5 }], history: [{ date: pastDate(3), type: 'Entrée', delta: 4, note: 'Courses' }, { date: pastDate(1), type: 'Sortie', delta: -2, note: 'Consommation' }] },
        { id: 'st-huile', name: 'Huile', qty: 1, unit: 'bouteille', zone: 'Placard', price: 12, category: 'Alimentation', purchasedAt: pastDate(10), expiryDate: nextDue(90), minThreshold: 2, isMajorPurchase: false, icon: 'oil', priceHistory: [{ date: pastDate(45), price: 11 }, { date: pastDate(10), price: 12 }], history: [{ date: pastDate(10), type: 'Entrée', delta: 2, note: 'Achat' }, { date: pastDate(2), type: 'Sortie', delta: -1, note: 'Cuisine' }] },
        { id: 'st-pain', name: 'Pain', qty: 3, unit: 'pièces', zone: 'Placard', price: 0.4, category: 'Alimentation', purchasedAt: pastDate(1), expiryDate: nextDue(2), minThreshold: 2, isMajorPurchase: false, icon: 'bread', priceHistory: [{ date: pastDate(1), price: 0.4 }], history: [{ date: pastDate(1), type: 'Entrée', delta: 3, note: 'Boulangerie' }] },
        { id: 'st-eau', name: 'Eau minérale', qty: 8, unit: 'packs', zone: 'Placard', price: 4.5, category: 'Boissons', purchasedAt: pastDate(4), expiryDate: '', minThreshold: 3, isMajorPurchase: false, icon: 'water', priceHistory: [{ date: pastDate(4), price: 4.5 }], history: [] },
        { id: 'st-cons', name: 'Conserves', qty: 6, unit: 'boîtes', zone: 'Placard', price: 3.2, category: 'Alimentation', purchasedAt: pastDate(12), expiryDate: nextDue(180), minThreshold: 2, isMajorPurchase: false, icon: 'can', priceHistory: [{ date: pastDate(12), price: 3.2 }], history: [] },
        { id: 'st-nett', name: 'Nettoyage', qty: 4, unit: 'flacons', zone: 'Autre', price: 6.5, category: 'Nettoyage', purchasedAt: pastDate(15), expiryDate: '', minThreshold: 2, isMajorPurchase: false, icon: 'spray', priceHistory: [{ date: pastDate(15), price: 6.5 }], history: [] },
        { id: 'st-pap', name: 'Papier', qty: 10, unit: 'rouleaux', zone: 'Autre', price: 8, category: 'Papier', purchasedAt: pastDate(14), expiryDate: '', minThreshold: 3, isMajorPurchase: false, icon: 'paper', priceHistory: [{ date: pastDate(14), price: 8 }], history: [] },
        { id: 'st-div', name: 'Piles & Divers', qty: 7, unit: 'articles', zone: 'Autre', price: 5, category: 'Divers', purchasedAt: pastDate(20), expiryDate: '', minThreshold: 2, isMajorPurchase: false, icon: 'battery', priceHistory: [{ date: pastDate(20), price: 5 }], history: [] },
        { id: 'st-frigo', name: 'Réfrigérateur', qty: 1, unit: 'appareil', zone: 'Autre', price: 1850, category: 'Équipement', purchasedAt: '2024-05-10', expiryDate: '', minThreshold: 0, isMajorPurchase: true, icon: 'monitor', priceHistory: [{ date: '2024-05-10', price: 1850 }], history: [] },
      ],
      shoppingList: [
        { id: 'shop-1', name: 'Huile', qty: 2, price: 12, checked: false, stockId: 'st-huile' },
        { id: 'shop-2', name: 'Lait', qty: 4, price: 1.5, checked: false, stockId: 'st-lait' },
      ],
      debtsToPay: [
        {
          id: 'debt-1',
          counterparty: 'Crédit auto banque',
          initialAmount: 1200,
          dueDate: nextDue(12),
          payments: [{ id: 'dp-1', amount: 500, date: pastDate(28), note: 'Mensualité précédente' }],
        },
      ],
      moneyToReceive: [
        {
          id: 'rec-1',
          person: 'Sami (remboursement)',
          expectedAmount: 250,
          expectedDate: nextDue(6),
          receipts: [],
        },
      ],
      savingsSpaces: [
        { id: 'sav-gen', name: 'Épargne générale', type: 'general', balance: 1500, target: 3000, history: [{ id: 'sh-1', date: pastDate(20), delta: 1500, note: 'Solde initial' }] },
        { id: 'sav-obj', name: 'Vacances famille', type: 'objective', balance: 900, target: 2500, history: [] },
        { id: 'sav-urg', name: 'Réserve d’urgence', type: 'emergency', balance: 1200, target: 3000, history: [] },
        { id: 'sav-pro', name: 'Réserve protégée (Avenir)', type: 'protected', balance: 600, target: 5000, history: [{ id: 'sh-2', date: pastDate(30), delta: 600, note: 'Hors budget disponible' }] },
      ],
      bills: [
        { id: 'bill-1', name: 'Internet fibre', amount: 65, frequency: 'mensuel', dueDate: nextDue(5), provisioned: 65, paidHistory: [] },
        { id: 'bill-2', name: 'Électricité & Gaz', amount: 180, frequency: 'trimestriel', dueDate: nextDue(18), provisioned: 120, paidHistory: [] },
        { id: 'bill-3', name: 'Assurance voiture', amount: 480, frequency: 'annuel', dueDate: nextDue(42), provisioned: 240, paidHistory: [] },
        { id: 'bill-4', name: 'Téléphone mobile', amount: 35, frequency: 'mensuel', dueDate: pastDate(2), provisioned: 0, paidHistory: [] },
      ],
      billsDirectPaidByMonth: {},
      debtPaidByMonth: {},
      savingsDirectByMonth: {},
      avoidedExpenses: [
        { id: 'av-1', category: 'Café', amount: 18, date: pastDate(4), note: 'Café fait maison' },
        { id: 'av-2', category: 'Achat impulsif', amount: 45, date: pastDate(1), note: 'Reporté et réfléchi' },
      ],
      goals: [
        { id: 'g-fin', category: 'Financier', title: 'Atteindre 10,000 DT d’épargne', current: 4200, target: 10000, unit: 'DT', done: false, isMain: true },
        { id: 'g-per', category: 'Personnel', title: 'Lire 1 livre par mois', current: 1, target: 1, unit: 'livre', done: true },
        { id: 'g-fam', category: 'Familial', title: 'Sortie famille chaque week-end', current: 3, target: 4, unit: 'sorties', done: false },
      ],
    };
  }

  function normalizeState(raw) {
    const def = createDefaultState();
    const merged = Object.assign(def, raw || {});
    merged.profile = Object.assign({ name: 'Walid', tagline: 'Ensemble vers une vie équilibrée', currency: 'DT' }, raw?.profile || {});
    merged.settings = Object.assign({ oledMode: false, privacyMode: false, pinHash: '' }, raw?.settings || {});
    merged.savingsDirectByMonth = merged.savingsDirectByMonth || {};
    if (!Array.isArray(merged.shoppingList)) merged.shoppingList = [];
    if (Array.isArray(merged.expenses)) {
      merged.expenses = merged.expenses.map((e) => ({
        ...e,
        person: e.person || 'Famille',
      }));
    }
    merged.members = normalizeMembersList(raw?.members, merged.expenses);
    if (Array.isArray(merged.stockItems)) {
      merged.stockItems = merged.stockItems.map((it) => ({
        ...it,
        unit: it.unit || 'unités',
        zone: it.zone || normalizeStockZone(it.category),
        expiryDate: it.expiryDate || '',
        priceHistory: Array.isArray(it.priceHistory) ? it.priceHistory : (it.price ? [{ date: it.purchasedAt || todayISO(), price: it.price }] : []),
        history: Array.isArray(it.history) ? it.history : [],
      }));
    }
    return merged;
  }

  function loadState() {
    try {
      const rawV2 = localStorage.getItem(STORAGE_KEY);
      if (rawV2) {
        return normalizeState(JSON.parse(rawV2));
      }
      // Migration douce depuis v1 si présent
      const rawV1 = localStorage.getItem(LEGACY_KEY);
      if (rawV1) {
        const old = JSON.parse(rawV1);
        const def = createDefaultState();
        if (old.profile?.name) def.profile.name = old.profile.name;
        if (old.profile?.currency) def.profile.currency = old.profile.currency;
        return def;
      }
    } catch (_) {
      // Fallback sécurisé
    }
    return createDefaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      showToast('Stockage plein : pensez à exporter en JSON.');
    }
  }

  // ---------------- ÉTAT UI ----------------
  let state = loadState();
  let route = 'accueil'; // accueil | finances | progression | plus
  let finTab = 'enveloppes'; // enveloppes | revenus | factures | epargne | dettes | evitees
  let finSearch = '';
  let finTagFilter = 'Toutes';
  let finPersonFilter = 'Tous';
  let plusTab = 'stock'; // stock | objectifs | assistant | parametres
  let stockFilter = 'maison'; // maison | equipement | courses
  let stockZoneFilter = 'Toutes';
  let stockSearch = '';
  let stockOnlyAlerts = false;
  let progPeriod = 'mois'; // mois | semaine | annee
  let activeChartIdx = null;
  let deferredInstallPrompt = null;
  let pinBuffer = '';
  let pinUnlocked = !state.settings?.pinHash;

  // ---------------- CALCULS FINANCIERS CENTRAUX ----------------
  function getMonthIncomes(mk = state.activeMonth) {
    return state.incomes.filter((i) => i.monthKey === mk);
  }

  function getMonthExpenses(mk = state.activeMonth) {
    return state.expenses.filter((e) => e.monthKey === mk);
  }

  function getTotalIncomeMonth(mk = state.activeMonth) {
    return roundDT(getMonthIncomes(mk).reduce((s, i) => s + Number(i.amount || 0), 0));
  }

  function getTotalExpensesMonth(mk = state.activeMonth) {
    return roundDT(getMonthExpenses(mk).reduce((s, e) => s + Number(e.amount || 0), 0));
  }

  function getOutOfEnvelopeSpentMonth(mk = state.activeMonth) {
    return roundDT(
      getMonthExpenses(mk)
        .filter((e) => e.envelopeId === OUT_OF_ENVELOPE_ID)
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    );
  }

  function getEnvelopeStats(env, mk = state.activeMonth) {
    const carryover = roundDT(env.carryoverByMonth?.[mk] || 0);
    const allocated = roundDT(env.allocatedByMonth?.[mk] ?? 0);
    const spent = roundDT(
      state.expenses
        .filter((e) => e.envelopeId === env.id && e.monthKey === mk)
        .reduce((s, e) => s + Number(e.amount || 0), 0)
    );
    const available = roundDT(carryover + allocated);
    const remaining = roundDT(available - spent);
    const pct = available > 0 ? Math.round((spent / available) * 100) : spent > 0 ? 100 : 0;
    return { carryover, allocated, spent, available, remaining, pct, isOver: remaining < 0 };
  }

  function getTotalEnvelopesRemaining(mk = state.activeMonth) {
    return roundDT(state.envelopes.reduce((s, e) => s + getEnvelopeStats(e, mk).remaining, 0));
  }

  function getTotalAllocatedMonth(mk = state.activeMonth) {
    return roundDT(state.envelopes.reduce((s, e) => s + getEnvelopeStats(e, mk).allocated, 0));
  }

  function getTotalSavingsReal() {
    return roundDT(
      state.savingsSpaces
        .filter((sp) => sp.type !== 'protected')
        .reduce((s, sp) => s + Number(sp.balance || 0), 0)
    );
  }

  function getTotalProtectedReserves() {
    return roundDT(
      state.savingsSpaces
        .filter((sp) => sp.type === 'protected')
        .reduce((s, sp) => s + Number(sp.balance || 0), 0)
    );
  }

  function getTotalDebtsRemaining() {
    return roundDT(
      state.debtsToPay.reduce((s, d) => {
        const paid = (d.payments || []).reduce((ps, p) => ps + Number(p.amount || 0), 0);
        return s + Math.max(0, d.initialAmount - paid);
      }, 0)
    );
  }

  function getTotalExpectedToReceive() {
    return roundDT(
      state.moneyToReceive.reduce((s, r) => {
        const rec = (r.receipts || []).reduce((rs, x) => rs + Number(x.amount || 0), 0);
        return s + Math.max(0, r.expectedAmount - rec);
      }, 0)
    );
  }

  function getTotalAvoidedPotential() {
    return roundDT(state.avoidedExpenses.reduce((s, a) => s + Number(a.amount || 0), 0));
  }

  // Argent disponible réel = revenus réels du mois + base - allocations du mois - dépenses hors enveloppe - paiements directs factures/dettes/épargne
  // (Les réserves protégées, l'argent à recevoir et les dépenses évitées ne sont JAMAIS inclus ici.)
  function getUnallocatedAvailable(mk = state.activeMonth) {
    const inc = getTotalIncomeMonth(mk);
    const alloc = getTotalAllocatedMonth(mk);
    const outOfEnv = getOutOfEnvelopeSpentMonth(mk);
    const billsDirect = roundDT(state.billsDirectPaidByMonth?.[mk] || 0);
    const debtsDirect = roundDT(state.debtPaidByMonth?.[mk] || 0);
    const savDirect = roundDT(state.savingsDirectByMonth?.[mk] || 0);
    return roundDT(state.openingCash + inc - alloc - outOfEnv - billsDirect - debtsDirect - savDirect);
  }

  function getBillMonthlyProvision(bill) {
    const div = { mensuel: 1, trimestriel: 3, semestriel: 6, annuel: 12 }[bill.frequency] || 1;
    return roundDT(bill.amount / div);
  }

  function getBillStatus(bill) {
    const lastPaid = (bill.paidHistory || [])[0];
    if (lastPaid && lastPaid.date.slice(0, 7) === state.activeMonth) {
      return { label: 'Payée', cls: 'status-ok' };
    }
    const diff = daysBetween(bill.dueDate);
    if (diff < 0) return { label: 'En retard', cls: 'status-danger' };
    if (diff <= 5) return { label: 'À payer', cls: 'status-warn' };
    return { label: 'À venir', cls: 'status-info' };
  }

  function getLowStockItems() {
    return state.stockItems.filter((it) => !it.isMajorPurchase && it.qty <= it.minThreshold);
  }

  function getExpiringSoonItems(withinDays = 7) {
    return state.stockItems.filter((it) => !it.isMajorPurchase && it.expiryDate && daysBetween(it.expiryDate) <= withinDays);
  }

  function exportMonthlyCSV() {
    const mk = state.activeMonth;
    const rows = [
      ['Type', 'Date', 'Description / Source', 'Catégorie / Enveloppe', 'Membre', 'Étiquette', 'Montant (' + state.profile.currency + ')', 'Note'],
    ];
    getMonthIncomes(mk).forEach((i) => {
      rows.push(['Revenu', i.date, i.source, 'Revenu', 'Famille', '', i.amount, i.note || '']);
    });
    getMonthExpenses(mk).forEach((e) => {
      const env = state.envelopes.find((x) => x.id === e.envelopeId);
      rows.push(['Dépense', e.dateTime, e.description, env ? env.name : e.category, e.person || 'Famille', e.tag, -Math.abs(e.amount), e.note || '']);
    });
    const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `family-guard-${mk}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Export CSV (${mk}) téléchargé`);
  }

  // ---------------- ASSISTANT INTELLIGENT (ANALYSE LOCALE, SANS ACTION AUTO) ----------------
  function computeAssistantInsights() {
    const insights = [];
    const mk = state.activeMonth;
    const nowDay = new Date().getDate();
    const daysInMonth = new Date(Number(mk.slice(0, 4)), Number(mk.slice(5, 7)), 0).getDate();
    const ratioElapsed = Math.max(0.1, nowDay / daysInMonth);

    // 1. Enveloppes dépassées ou à risque
    let overCount = 0;
    state.envelopes.forEach((env) => {
      const st = getEnvelopeStats(env, mk);
      if (st.isOver) {
        overCount++;
        insights.push({
          level: 'danger',
          title: `Dépassement — ${env.name}`,
          body: `Tu as dépassé ton enveloppe de ${money(Math.abs(st.remaining))}. Tu peux choisir de transférer depuis une autre enveloppe ou d'ajuster son budget.`,
        });
      } else if (env.id === 'env-alim' && st.remaining > 0) {
        const projected = st.spent / ratioElapsed;
        insights.push({
          level: projected <= st.available ? 'ok' : 'warn',
          title: `Projection — ${env.name}`,
          body:
            projected <= st.available
              ? `Ton enveloppe ${env.name} contient encore ${money(st.remaining)}. Au rythme actuel, tu devrais pouvoir terminer le mois sans dépassement.`
              : `Ton enveloppe ${env.name} contient encore ${money(st.remaining)}, mais au rythme actuel le mois pourrait dépasser de ${money(projected - st.available)}.`,
        });
      }
    });

    // 2. Dépenses évitables / regrettables
    const monthExps = getMonthExpenses(mk);
    const avoidableTotal = roundDT(
      monthExps.filter((e) => e.tag === 'Évitable' || e.tag === 'Regrettable').reduce((s, e) => s + e.amount, 0)
    );
    if (avoidableTotal > 0) {
      insights.push({
        level: 'warn',
        title: 'Dépenses évitables & regrettables',
        body: `Tu as dépensé ${money(avoidableTotal)} en achats évitables ou regrettables ce mois-ci. Réduire cette catégorie la semaine prochaine libérerait une vraie capacité d’épargne.`,
      });
    }

    // 3. Factures à venir / en retard
    const urgentBills = state.bills.filter((b) => {
      const s = getBillStatus(b).label;
      return s === 'En retard' || s === 'À payer';
    });
    if (urgentBills.length > 0) {
      const names = urgentBills.map((b) => `${b.name} (${money(Math.max(0, b.amount - (b.provisioned || 0)))})`).join(', ');
      insights.push({
        level: 'danger',
        title: `Factures prioritaires (${urgentBills.length})`,
        body: `Pense à régler ou provisionner : ${names}. Les montants déjà provisionnés ne seront jamais déduits deux fois.`,
      });
    }

    // 4. Stock faible
    const lowStock = getLowStockItems();
    if (lowStock.length > 0) {
      insights.push({
        level: 'warn',
        title: `Stock faible (${lowStock.length})`,
        body: `Articles bientôt épuisés : ${lowStock.map((i) => `${i.name} (${i.qty})`).join(', ')}.`,
      });
    }

    // 5. Répartition indicative du revenu (facultative)
    const inc = getTotalIncomeMonth(mk);
    if (inc > 0) {
      insights.push({
        level: 'info',
        title: 'Proposition indicative de répartition',
        body: `Sur ${money(inc)} de revenus réels ce mois-ci : 50% besoins (${money(inc * 0.5)}), 30% envies/famille (${money(inc * 0.3)}), 20% épargne & dettes (${money(inc * 0.2)}). Aucun transfert n'est fait automatiquement.`,
      });
    }

    // 6. Estimation besoin mois suivant
    const nextNeed = roundDT(state.envelopes.reduce((s, e) => s + e.budget, 0) + state.bills.reduce((s, b) => s + getBillMonthlyProvision(b), 0));
    insights.push({
      level: 'info',
      title: 'Estimation du mois prochain',
      body: `Besoins estimés (budgets enveloppes + provisions factures) : environ ${money(nextNeed)}.`,
    });

    if (overCount === 0 && insights.length === 0) {
      insights.push({ level: 'ok', title: 'Tout est équilibré', body: 'Aucune alerte détectée ce mois-ci.' });
    }
    return insights;
  }

  // ---------------- ICÔNES SVG ----------------
  const NAV_ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2L3.5 10.2V20a1 1 0 001 1h5.2v-5.8h4.6V21h5.2a1 1 0 001-1v-9.8L12 3.2z"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7.5A2.5 2.5 0 015.5 5h12A2.5 2.5 0 0120 7.5V9h-4.2a2.8 2.8 0 000 5.6H20v1.9A2.5 2.5 0 0117.5 19h-12A2.5 2.5 0 013 16.5v-9z"/><path d="M20 9.6h-4.2a2.2 2.2 0 100 4.4H20V9.6z" fill="currentColor" stroke="none"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="13" width="3.8" height="8" rx="1"/><rect x="9.1" y="9" width="3.8" height="12" rx="1"/><rect x="15.2" y="5" width="3.8" height="16" rx="1"/><path d="M4 10l5-3.5 4 2 6.5-5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="18.5" cy="12" r="2.2"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2.2l1.6 9.2a2 2 0 002 1.6h8.4a2 2 0 001.9-1.5L21 7H7.2"/><circle cx="10" cy="19" r="1.7" fill="currentColor"/><circle cx="17" cy="19" r="1.7" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9z"/><path d="M10 20a2 2 0 004 0" stroke-linecap="round"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>',
    chevronRight: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1L12 3z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33h.08a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v.08a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
  };

  function iconSvg(key, size = 32) {
    const s = `width="${size}" height="${size}"`;
    const map = {
      basket: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M9 18h22l-2.6 14H11.6L9 18z" fill="#d9913b" stroke="#ffd27d" stroke-width="1.5"/><path d="M12 18c1-6 4-9 8-9s7 3 8 9" stroke="#f7be55" stroke-width="2.5" stroke-linecap="round"/><circle cx="16" cy="17" r="4" fill="#ef4444"/><circle cx="22" cy="16" r="4.2" fill="#22c55e"/><circle cx="26" cy="18" r="3.4" fill="#f97316"/></svg>`,
      car: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M7 23l3.5-8.5A3 3 0 0113.3 12h13.4a3 3 0 012.8 2.5L33 23v6a1.5 1.5 0 01-1.5 1.5H8.5A1.5 1.5 0 017 29v-6z" fill="#3b82f6"/><path d="M11 21l2.4-6h13.2l2.4 6H11z" fill="#bfe0ff"/><circle cx="13" cy="29.5" r="3.6" fill="#1e293b" stroke="#94a3b8" stroke-width="1.4"/><circle cx="27" cy="29.5" r="3.6" fill="#1e293b" stroke="#94a3b8" stroke-width="1.4"/></svg>`,
      family: `<svg ${s} viewBox="0 0 40 40" fill="none"><circle cx="14" cy="13" r="4.5" fill="#fbbf24"/><circle cx="26" cy="13" r="4.5" fill="#fb7185"/><circle cx="20" cy="20" r="3.4" fill="#60a5fa"/><path d="M7 31c0-5 3.1-8.5 7-8.5s7 3.5 7 8.5" fill="#2563eb"/><path d="M19 31c0-5 3.1-8.5 7-8.5s7 3.5 7 8.5" fill="#e11d48"/><path d="M15 32c0-3.8 2.2-6.5 5-6.5s5 2.7 5 6.5" fill="#34d399"/></svg>`,
      gamepad: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M10 14h20a6 6 0 015.8 7.5l-1.5 6.2A4 4 0 0127 29l-2.6-3h-8.8L13 29a4 4 0 01-7.3-1.3l-1.5-6.2A6 6 0 0110 14z" fill="#7c3aed" stroke="#c4b5fd" stroke-width="1.3"/><path d="M12.5 19v5M10 21.5h5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="26" cy="20" r="1.5" fill="#fde047"/><circle cx="28.5" cy="22.5" r="1.5" fill="#4ade80"/></svg>`,
      heart: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M20 33.5C12 28.2 6 22.8 6 15.5 6 10.6 9.8 7 14.4 7c2.5 0 4.5 1.2 5.6 3.1C21.1 8.2 23.1 7 25.6 7 30.2 7 34 10.6 34 15.5c0 7.3-6 12.7-14 18z" fill="#f43f5e"/><path d="M10 20h5l2.2-5 3.6 9 2.4-4h6.8" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      home: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M8 19L20 9l12 10v13H8V19z" fill="#3b82f6" stroke="#93c5fd" stroke-width="1.5"/><rect x="16" y="22" width="8" height="10" fill="#fde047"/></svg>`,
      run: `<svg ${s} viewBox="0 0 40 40" fill="none"><circle cx="24" cy="9" r="3.6" fill="#4ade80"/><path d="M14 17l5-3 5 3 4 4M19 14l-2 9-6 7M17 23l6 2 3 7" stroke="#22c55e" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      dumbbell: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="6" y="13" width="5" height="14" rx="2" fill="#93c5fd"/><rect x="29" y="13" width="5" height="14" rx="2" fill="#93c5fd"/><rect x="14.5" y="18.2" width="11" height="3.6" rx="1" fill="#e2e8f0"/></svg>`,
      'book-purple': `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M7 11c5-2 9.5-.8 13 2v18c-3.5-2.8-8-4-13-2V11z" fill="#818cf8"/><path d="M33 11c-5-2-9.5-.8-13 2v18c3.5-2.8 8-4 13-2V11z" fill="#c4b5fd"/></svg>`,
      'book-blue': `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M7 11c5-2 9.5-.8 13 2v18c-3.5-2.8-8-4-13-2V11z" fill="#38bdf8"/><path d="M33 11c-5-2-9.5-.8-13 2v18c3.5-2.8 8-4 13-2V11z" fill="#bae6fd"/></svg>`,
      milk: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M13 13l3-6h8l3 6v20a2 2 0 01-2 2H15a2 2 0 01-2-2V13z" fill="#e0f2fe"/><rect x="13" y="19" width="14" height="9" fill="#3b82f6"/></svg>`,
      oil: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="16" y="6" width="8" height="4" rx="1.5" fill="#f59e0b"/><path d="M14 14l2-4h8l2 4v18a3 3 0 01-3 3h-6a3 3 0 01-3-3V14z" fill="#fbbf24"/></svg>`,
      bread: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M7 26c0-7 6-13 14.5-13 7 0 11.5 4.2 11.5 9.5 0 4.5-4.5 7.5-11 7.5H12c-3 0-5-1.5-5-4z" fill="#f59e0b"/></svg>`,
      water: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="16.5" y="5" width="7" height="4" rx="1" fill="#0284c7"/><path d="M14 14l2.5-5h7L26 14v19a2 2 0 01-2 2h-8a2 2 0 01-2-2V14z" fill="#bae6fd"/><rect x="14" y="19" width="12" height="6" fill="#0ea5e9"/></svg>`,
      can: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="11" y="9" width="18" height="24" rx="3" fill="#ef4444"/><ellipse cx="20" cy="9" rx="9" ry="2.6" fill="#cbd5e1"/><rect x="11" y="16" width="18" height="9" fill="#fde047"/></svg>`,
      spray: `<svg ${s} viewBox="0 0 40 40" fill="none"><path d="M16 11h10l2 3h-5v3h-6v-3l-1-3z" fill="#38bdf8"/><path d="M14 17h12l2 15a2 2 0 01-2 2H14a2 2 0 01-2-2l2-15z" fill="#0ea5e9"/></svg>`,
      paper: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="10" y="11" width="20" height="21" rx="3" fill="#f1f5f9"/><ellipse cx="20" cy="11" rx="10" ry="3.5" fill="#e2e8f0"/><ellipse cx="20" cy="11" rx="3.5" ry="1.4" fill="#64748b"/></svg>`,
      battery: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="9" y="14" width="10" height="17" rx="2" fill="#94a3b8" transform="rotate(-12 14 22)"/><rect x="19" y="12" width="10" height="17" rx="2" fill="#f59e0b" transform="rotate(12 24 20)"/></svg>`,
      monitor: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="6" y="8" width="28" height="19" rx="2.5" fill="#1e3a8a" stroke="#93c5fd" stroke-width="2"/><rect x="8.5" y="10.5" width="23" height="14" rx="1" fill="#38bdf8"/><path d="M16 27h8v5h-8zM12 32h16" stroke="#cbd5e1" stroke-width="2.2" stroke-linecap="round"/></svg>`,
      flame: `<svg ${s} viewBox="0 0 48 48" fill="none"><path d="M25 6c2 8 11 12 11 23a12 12 0 11-24 0c0-6 3.5-10 7-13-.5 4 1.5 6 3 6 0-7 1-11 3-16z" fill="#f97316"/><path d="M24 23c1.2 4 6 6.2 6 11.5a6 6 0 11-12 0c0-3 2-5.4 3.6-7 0 2 1 3 1.8 3 .2-3.5.3-5.2.6-7.5z" fill="#ffe680"/></svg>`,
      gift: `<svg ${s} viewBox="0 0 40 40" fill="none"><rect x="8" y="17" width="24" height="16" rx="2" fill="#f59e0b"/><rect x="6" y="12" width="28" height="6" rx="2" fill="#fbbf24"/><rect x="18" y="12" width="4" height="21" fill="#ef4444"/></svg>`,
      'wallet-gold': `<svg ${s} viewBox="0 0 44 44" fill="none"><rect x="6" y="12" width="32" height="23" rx="5" fill="#f8c84c"/><rect x="27" y="19" width="12" height="9" rx="4.5" fill="#d97706"/><circle cx="32" cy="23.5" r="2" fill="#fff7d1"/></svg>`,
      shield: `<svg ${s} viewBox="0 0 48 52" fill="none"><path d="M24 3L6 10.5V24.5C6 36.2 13.7 45.8 24 49C34.3 45.8 42 36.2 42 24.5V10.5L24 3Z" fill="#f8c84c" stroke="#ffe28a" stroke-width="1.8"/><path d="M24 8L10.5 13.6V24.5C10.5 33.4 16.2 40.9 24 43.8C31.8 40.9 37.5 33.4 37.5 24.5V13.6L24 8Z" fill="#0b1736"/><path d="M15 24.5L24 17.5L33 24.5V34.5H15V24.5Z" fill="#f8c84c"/></svg>`,
    };
    return map[key] || map.basket;
  }

  function renderRing(pct, color = '#4be86b') {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const r = 19;
    const c = 2 * Math.PI * r;
    const dash = (clamped / 100) * c;
    return `
      <div class="ring-wrap">
        <svg viewBox="0 0 46 46">
          <circle cx="23" cy="23" r="${r}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="4"/>
          <circle cx="23" cy="23" r="${r}" fill="none" stroke="${esc(color)}" stroke-width="4" stroke-linecap="round"
            stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}"/>
        </svg>
        <div class="ring-label tabular">${Math.round(pct)}%</div>
      </div>
    `;
  }

  function renderMonthSwitcher() {
    return `
      <div class="month-bar">
        <button class="month-arrow" data-action="shift-month" data-delta="-1" type="button" aria-label="Mois précédent">‹</button>
        <span class="month-label">${esc(formatMonthLabel(state.activeMonth))}</span>
        <button class="month-arrow" data-action="shift-month" data-delta="1" type="button" aria-label="Mois suivant">›</button>
      </div>
    `;
  }

  // ---------------- 1. ACCUEIL (TABLEAU DE BORD) ----------------
  function renderAccueil() {
    const inc = getTotalIncomeMonth();
    const exp = getTotalExpensesMonth();
    const available = getUnallocatedAvailable();
    const envRem = getTotalEnvelopesRemaining();
    const savReal = getTotalSavingsReal();
    const savProt = getTotalProtectedReserves();
    const debts = getTotalDebtsRemaining();
    const toRec = getTotalExpectedToReceive();
    const urgentBills = state.bills.filter((b) => getBillStatus(b).label !== 'Payée').length;
    const lowStock = getLowStockItems().length;
    const avoidedTotal = getTotalAvoidedPotential();
    const householdItemsCount = state.stockItems.filter((it) => !it.isMajorPurchase).length;
    const insights = computeAssistantInsights();
    const topInsight = insights[0];
    const isPrivacy = Boolean(state.settings?.privacyMode);

    return `
      <div class="view-panel">
        <section class="home-hero">
          <img class="hero-img" src="${ANIME_ASSETS.homeHouse}" alt="Maison familiale sous la pleine lune" referrerpolicy="no-referrer" />
          <div class="home-hero-scrim"></div>
          <div class="home-hero-top">
            <div class="home-brand">
              <span class="brand-shield">${iconSvg('shield', 38)}</span>
              <span class="brand-text">
                <span class="brand-title">FAMILY GUARD</span>
                <span class="brand-sub">LIFE OS</span>
              </span>
            </div>
            <div class="header-actions">
              <button class="icon-btn ${isPrivacy ? 'is-active' : ''}" data-action="toggle-privacy" type="button" aria-label="${isPrivacy ? 'Afficher les montants' : 'Masquer les montants'}" title="${isPrivacy ? 'Afficher les montants' : 'Mode discret'}">
                ${isPrivacy ? NAV_ICONS.eyeOff : NAV_ICONS.eye}
              </button>
              <button class="icon-btn" data-action="go-assistant" type="button" aria-label="Alertes et assistant">
                ${NAV_ICONS.bell}
                ${lowStock + urgentBills > 0 ? `<span class="notif-badge tabular">${lowStock + urgentBills}</span>` : ''}
              </button>
            </div>
          </div>
          <button class="home-greeting" data-action="open-profile-modal" type="button" title="Modifier mon nom ou les membres de la famille">
            <div class="avatar-ring">
              <div class="avatar-inner">
                <img src="${ANIME_ASSETS.walidAvatar}" alt="Portrait de ${esc(state.profile.name)}" referrerpolicy="no-referrer" />
              </div>
            </div>
            <div>
              <h1 class="greeting-title">Bonjour ${esc(state.profile.name)} 👋 <span class="greeting-edit-hint" aria-hidden="true">✎</span></h1>
              <p class="greeting-sub">${esc(state.profile.tagline)}</p>
            </div>
          </button>
        </section>

        ${renderMonthSwitcher()}

        <button class="card balance-card" data-action="go-fin" data-tab="enveloppes" type="button">
          <div class="balance-left">
            <div class="balance-wallet-icon">${iconSvg('wallet-gold', 30)}</div>
            <div>
              <div class="balance-label">Argent disponible réel</div>
              <div class="balance-amount tabular">${money(available)}</div>
            </div>
          </div>
          <div class="balance-spark" aria-hidden="true">
            <svg viewBox="0 0 120 56" width="100%" height="100%" fill="none">
              <path d="M4 46 L28 32 L52 38 L78 20 L114 8" stroke="#ffe07d" stroke-width="2.8" stroke-linecap="round"/>
              <circle cx="114" cy="8" r="3.6" fill="#ffe799"/>
            </svg>
          </div>
        </button>

        <div class="kpi-grid">
          <button class="kpi-tile revenus" data-action="go-fin" data-tab="revenus" type="button">
            <span class="kpi-icon-box">↗</span>
            <span>
              <span class="kpi-label">Revenu du mois</span>
              <span class="kpi-value tabular">${money(inc)}</span>
            </span>
          </button>
          <button class="kpi-tile depenses" data-action="go-fin" data-tab="enveloppes" type="button">
            <span class="kpi-icon-box">↘</span>
            <span>
              <span class="kpi-label">Dépenses réelles</span>
              <span class="kpi-value tabular">${money(exp)}</span>
            </span>
          </button>
          <button class="kpi-tile epargne" data-action="go-fin" data-tab="epargne" type="button">
            <span class="kpi-icon-box">★</span>
            <span>
              <span class="kpi-label">Épargne réelle</span>
              <span class="kpi-value tabular">${money(savReal)}</span>
            </span>
          </button>
          <button class="kpi-tile dettes" data-action="go-fin" data-tab="dettes" type="button">
            <span class="kpi-icon-box">⇄</span>
            <span>
              <span class="kpi-label">Dettes à payer</span>
              <span class="kpi-value tabular">${money(debts)}</span>
            </span>
          </button>
        </div>

        <div class="mini-grid-2">
          <button class="mini-stat-card" data-action="go-fin" data-tab="enveloppes" type="button">
            <div class="mini-stat-label">Solde enveloppes</div>
            <div class="mini-stat-val tabular">${money(envRem)}</div>
            <div class="mini-stat-sub">${state.envelopes.length} enveloppes actives</div>
          </button>
          <button class="mini-stat-card" data-action="go-fin" data-tab="epargne" type="button">
            <div class="mini-stat-label">Réserves protégées</div>
            <div class="mini-stat-val tabular" style="color:#c4b5fd">${money(savProt)}</div>
            <div class="mini-stat-sub">Hors budget disponible</div>
          </button>
          <button class="mini-stat-card" data-action="go-fin" data-tab="dettes" type="button">
            <div class="mini-stat-label">Argent à recevoir</div>
            <div class="mini-stat-val tabular" style="color:#7dd3fc">${money(toRec)}</div>
            <div class="mini-stat-sub">Non compté avant réception</div>
          </button>
          <button class="mini-stat-card" data-action="go-fin" data-tab="factures" type="button">
            <div class="mini-stat-label">Factures à venir</div>
            <div class="mini-stat-val tabular">${urgentBills}</div>
            <div class="mini-stat-sub">${lowStock} alerte(s) stock faible</div>
          </button>
          <button class="mini-stat-card" data-action="go-plus" data-tab="stock" type="button">
            <div class="mini-stat-label">Stock maison</div>
            <div class="mini-stat-val tabular">${householdItemsCount}</div>
            <div class="mini-stat-sub">${lowStock > 0 ? `${lowStock} produit(s) faible(s)` : 'Tous les stocks OK'}</div>
          </button>
          <button class="mini-stat-card" data-action="go-fin" data-tab="evitees" type="button">
            <div class="mini-stat-label">Dépenses évitées</div>
            <div class="mini-stat-val tabular" style="color:#7dd3fc">${money(avoidedTotal)}</div>
            <div class="mini-stat-sub">Économies potentielles</div>
          </button>
        </div>

        ${topInsight ? `
          <button class="assistant-teaser" data-action="go-assistant" type="button">
            <span class="assistant-badge-icon">${NAV_ICONS.spark}</span>
            <div style="flex:1;min-width:0">
              <div class="assistant-teaser-title">Assistant Intelligent · ${esc(topInsight.title)}</div>
              <div class="assistant-teaser-msg">${esc(topInsight.body)}</div>
            </div>
            <span class="chevron">${NAV_ICONS.chevronRight}</span>
          </button>
        ` : ''}
      </div>
    `;
  }

  // ---------------- 2. FINANCES ----------------
  function renderFinances() {
    let body = '';
    if (finTab === 'enveloppes') body = renderFinEnveloppes();
    else if (finTab === 'revenus') body = renderFinRevenus();
    else if (finTab === 'factures') body = renderFinFactures();
    else if (finTab === 'epargne') body = renderFinEpargne();
    else if (finTab === 'dettes') body = renderFinDettes();
    else if (finTab === 'evitees') body = renderFinEvitees();

    return `
      <div class="view-panel">
        <header class="page-header">
          <div class="page-title-group">
            <span class="page-title-icon">${NAV_ICONS.wallet}</span>
            <h1 class="page-title">Finances</h1>
          </div>
          <div class="header-actions">
            <button class="icon-btn" data-action="open-rollover" type="button" title="Fin de mois / Reporter soldes" aria-label="Reporter soldes">⇄</button>
            <button class="icon-btn" data-action="${finTab === 'evitees' ? 'open-add-avoided' : 'open-add-envelope'}" type="button" aria-label="${finTab === 'evitees' ? 'Nouvelle dépense évitée' : 'Nouvelle enveloppe'}">${NAV_ICONS.plus}</button>
          </div>
        </header>
        ${renderMonthSwitcher()}
        <div class="subtabs-scroll" role="tablist">
          <button class="subtab-btn ${finTab === 'enveloppes' ? 'active' : ''}" data-action="set-fin-tab" data-tab="enveloppes" type="button">Enveloppes</button>
          <button class="subtab-btn ${finTab === 'revenus' ? 'active' : ''}" data-action="set-fin-tab" data-tab="revenus" type="button">Revenus</button>
          <button class="subtab-btn ${finTab === 'factures' ? 'active' : ''}" data-action="set-fin-tab" data-tab="factures" type="button">Factures</button>
          <button class="subtab-btn ${finTab === 'epargne' ? 'active' : ''}" data-action="set-fin-tab" data-tab="epargne" type="button">Épargne</button>
          <button class="subtab-btn ${finTab === 'dettes' ? 'active' : ''}" data-action="set-fin-tab" data-tab="dettes" type="button">Dettes</button>
          <button class="subtab-btn ${finTab === 'evitees' ? 'active' : ''}" data-action="set-fin-tab" data-tab="evitees" type="button">Évitées</button>
        </div>
        ${body}
      </div>
    `;
  }

  function renderFinEnveloppes() {
    const prevMk = shiftMonth(state.activeMonth, -1);
    const cards = state.envelopes
      .map((env) => {
        const st = getEnvelopeStats(env);
        const prevSpent = getEnvelopeStats(env, prevMk).spent;
        const delta = roundDT(st.spent - prevSpent);
        const deltaHtml =
          prevSpent > 0
            ? `<span class="${delta > 0 ? 'delta-up' : 'delta-down'}">${delta > 0 ? '+' : ''}${fmt(delta)} vs mois -1</span>`
            : '';
        const ringColor = st.isOver ? '#ff5c77' : st.pct >= 85 ? '#f9ca4b' : env.color;
        return `
          <button class="envelope-card ${st.isOver ? 'over' : ''}" data-action="open-envelope" data-id="${esc(env.id)}" type="button">
            <span class="envelope-icon">${iconSvg(env.icon, 32)}</span>
            <span class="envelope-info">
              <span class="envelope-name" style="display:block">${esc(env.name)}</span>
              <span class="envelope-amounts tabular" style="display:block">
                <strong>${money(st.spent)}</strong> dépensé · Reste <strong style="color:${st.isOver ? '#ff8aa0' : '#ffe58f'}">${money(st.remaining)}</strong>
              </span>
              <span class="muted-line tabular">
                Prévu ${money(env.budget)} · Dispo ${money(st.available)}${st.carryover > 0 ? ` (+${money(st.carryover)} rep.)` : ''}
                ${deltaHtml ? ` · ${deltaHtml}` : ''}
                ${st.isOver ? ' · <span class="status-danger">Dépassement</span>' : ''}
              </span>
            </span>
            ${renderRing(st.pct, ringColor)}
            <span class="chevron">${NAV_ICONS.chevronRight}</span>
          </button>
        `;
      })
      .join('');

    const q = finSearch.trim().toLowerCase();
    const monthExps = getMonthExpenses();
    const memberSet = new Set(getFamilyMembers());
    monthExps.forEach((e) => {
      if (e.person) memberSet.add(e.person);
    });
    const memberFilters = ['Tous', ...Array.from(memberSet)];

    const filteredExps = monthExps.filter((e) => {
      if (finTagFilter !== 'Toutes' && e.tag !== finTagFilter) return false;
      if (finPersonFilter !== 'Tous' && (e.person || 'Famille') !== finPersonFilter) return false;
      if (q) {
        const env = state.envelopes.find((x) => x.id === e.envelopeId);
        const hay = `${e.description} ${e.person || ''} ${e.note || ''} ${e.category || ''} ${env ? env.name : ''} ${e.tag || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const outOfEnvSpent = getOutOfEnvelopeSpentMonth();
    const outOfEnvCount = monthExps.filter((e) => e.envelopeId === OUT_OF_ENVELOPE_ID).length;
    const outOfEnvCard = `
      <button class="list-item" style="width:100%;text-align:left;cursor:pointer;margin-bottom:10px;border-color:rgba(196,181,253,0.32)" data-action="open-add-out-of-env" type="button">
        <div style="min-width:0;flex:1">
          <div class="row-title" style="font-size:13.5px;color:#ddd6fe">Hors enveloppe (${outOfEnvCount})</div>
          <div class="muted-line">Déduit directement de l’argent disponible réel · Appuyer pour ajouter</div>
        </div>
        <strong class="tabular" style="color:${outOfEnvSpent > 0 ? '#ff9bb0' : '#c4b5fd'};white-space:nowrap">${outOfEnvSpent > 0 ? '-' : ''}${money(outOfEnvSpent)}</strong>
      </button>
    `;

    const isFiltered = Boolean(q || finTagFilter !== 'Toutes' || finPersonFilter !== 'Tous');
    const expRows = filteredExps
      .slice(0, isFiltered ? 40 : 6)
      .map((t) => {
        const isOut = t.envelopeId === OUT_OF_ENVELOPE_ID;
        const env = isOut ? null : state.envelopes.find((x) => x.id === t.envelopeId);
        const catLabel = isOut ? 'Hors enveloppe' : (env ? env.name : t.category);
        const personLabel = t.person && t.person !== 'Famille' ? ` · ${t.person}` : '';
        return `
          <button class="list-item" style="width:100%;text-align:left;cursor:pointer" data-action="edit-expense" data-id="${esc(t.id)}" type="button">
            <div style="min-width:0;flex:1">
              <div class="row-title" style="font-size:13px">${esc(t.description)}</div>
              <div class="muted-line">${isOut ? `<span style="color:#c4b5fd">${esc(catLabel)}</span>` : esc(catLabel)} · ${esc(t.tag)}${esc(personLabel)} · ${esc(t.dateTime)}</div>
            </div>
            <strong class="tabular" style="color:#ff9bb0;white-space:nowrap">-${money(t.amount)}</strong>
          </button>
        `;
      })
      .join('');

    return `
      <div class="stack-list">${cards}</div>
      ${outOfEnvCard}
      <div class="btn-row" style="margin-bottom:8px">
        <button class="btn-ghost" data-action="open-rollover" type="button">Reporter soldes</button>
        <button class="btn-gold" data-action="open-add-expense" type="button">+ Dépense</button>
      </div>
      <div class="btn-row" style="margin-bottom:12px">
        <button class="btn-ghost" data-action="export-csv" type="button">Exporter CSV</button>
        <button class="btn-ghost" data-action="print-report" type="button">Bilan / PDF</button>
      </div>

      <div class="section-header" style="margin-top:4px">
        <h2 class="section-title">Dépenses du mois (${filteredExps.length})</h2>
      </div>
      <div class="search-bar-wrap" style="margin-bottom:8px">
        <span style="color:var(--text-muted);display:inline-flex">${NAV_ICONS.search}</span>
        <input id="fin-search-input" type="search" value="${esc(finSearch)}" placeholder="Rechercher dépense, membre, note..." />
      </div>
      <div class="subtabs-scroll" style="margin-bottom:6px">
        ${['Toutes', ...EXPENSE_TAGS]
          .map((t) => `<button class="subtab-btn ${finTagFilter === t ? 'active' : ''}" data-action="set-fin-tag" data-tag="${esc(t)}" type="button">${esc(t)}</button>`)
          .join('')}
      </div>
      <div class="subtabs-scroll" style="margin-bottom:8px">
        ${memberFilters
          .map((m) => `<button class="subtab-btn ${finPersonFilter === m ? 'active' : ''}" data-action="set-fin-person" data-person="${esc(m)}" type="button">${esc(m)}</button>`)
          .join('')}
      </div>
      <div class="stack-list">${expRows || '<div class="empty-state">Aucune dépense correspondante.</div>'}</div>
    `;
  }

  function renderFinRevenus() {
    const list = getMonthIncomes();
    const total = getTotalIncomeMonth();
    return `
      <div class="card card-pad" style="margin-bottom:10px">
        <div class="muted-line">Total des revenus réels (${esc(formatMonthLabel(state.activeMonth))})</div>
        <div class="balance-amount tabular" style="margin:2px 0">${money(total)}</div>
        <div class="muted-line tabular">Non alloué disponible : <strong style="color:#fff">${money(getUnallocatedAvailable())}</strong></div>
      </div>
      <div class="stack-list">
        ${list.length
          ? list
              .map(
                (i) => `
                  <div class="row-card">
                    <div class="row-main">
                      <div class="row-title">${esc(i.source)}</div>
                      <div class="row-sub">${esc(i.date)}${i.note ? ` · ${esc(i.note)}` : ''}</div>
                    </div>
                    <div class="row-right" style="display:flex;align-items:center;gap:8px">
                      <span class="row-amount tabular" style="color:#5ef0ad">+${money(i.amount)}</span>
                      <button class="btn-danger" data-action="del-income" data-id="${esc(i.id)}" style="min-height:32px;padding:4px 8px" type="button">×</button>
                    </div>
                  </div>
                `
              )
              .join('')
          : '<div class="empty-state">Aucun revenu saisi pour ce mois.</div>'}
      </div>
      <button class="btn-gold" data-action="open-add-income" type="button">+ Ajouter une source de revenu</button>
    `;
  }

  function renderFinFactures() {
    const monthlyNeed = roundDT(state.bills.reduce((s, b) => s + getBillMonthlyProvision(b), 0));
    const list = state.bills
      .map((b) => {
        const st = getBillStatus(b);
        const prov = getBillMonthlyProvision(b);
        const remaining = Math.max(0, roundDT(b.amount - (b.provisioned || 0)));
        return `
          <button class="row-card ${st.label === 'En retard' ? 'danger' : st.label === 'À payer' ? 'warn' : ''}" data-action="open-bill" data-id="${esc(b.id)}" type="button">
            <div class="row-main">
              <div class="row-title">${esc(b.name)}</div>
              <div class="row-sub">
                ${esc(b.frequency)} · Échéance ${esc(b.dueDate)} · <span class="status-text ${st.cls}">${st.label}</span>
              </div>
              <div class="muted-line tabular">
                Provision : ${money(b.provisioned || 0)} (${money(prov)}/mois) · Reste à payer : ${money(remaining)}
              </div>
            </div>
            <div class="row-right">
              <div class="row-amount tabular">${money(b.amount)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="note-box">Provision mensuelle indicative totale : <strong class="tabular">${money(monthlyNeed)}/mois</strong>. Lors du paiement, les sommes déjà provisionnées ne sont jamais déduites deux fois.</div>
      <div class="stack-list">${list || '<div class="empty-state">Aucune facture enregistrée.</div>'}</div>
      <button class="btn-gold" data-action="open-add-bill" type="button">+ Ajouter une facture / abonnement</button>
    `;
  }

  function renderFinEpargne() {
    const typeLabels = {
      general: 'Épargne générale',
      objective: 'Épargne par objectif',
      emergency: 'Réserve d’urgence',
      protected: 'Réserve protégée (hors budget)',
    };
    const list = state.savingsSpaces
      .map((sp) => {
        const pct = sp.target > 0 ? Math.min(100, Math.round((sp.balance / sp.target) * 100)) : 0;
        return `
          <button class="card card-pad ${sp.type === 'protected' ? 'row-card protected' : ''}" style="display:block;width:100%;text-align:left" data-action="open-saving" data-id="${esc(sp.id)}" type="button">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
              <div>
                <div class="row-title">${esc(sp.name)}</div>
                <div class="muted-line">${typeLabels[sp.type] || sp.type}</div>
              </div>
              <strong class="row-amount tabular" style="color:${sp.type === 'protected' ? '#c4b5fd' : '#ffe58f'}">${money(sp.balance)}</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${sp.type === 'protected' ? 'violet' : ''}" style="width:${pct}%"></div>
            </div>
            <div class="muted-line tabular" style="margin-top:4px">Objectif : ${money(sp.target)} · ${pct}%</div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="mini-grid-2">
        <div class="mini-stat-card">
          <div class="mini-stat-label">Épargne réelle (hors protégée)</div>
          <div class="mini-stat-val tabular" style="color:#ffe58f">${money(getTotalSavingsReal())}</div>
        </div>
        <div class="mini-stat-card">
          <div class="mini-stat-label">Réserves protégées</div>
          <div class="mini-stat-val tabular" style="color:#c4b5fd">${money(getTotalProtectedReserves())}</div>
        </div>
      </div>
      <div class="stack-list">${list}</div>
      <button class="btn-gold" data-action="open-add-saving" type="button">+ Créer un espace d’épargne</button>
    `;
  }

  function renderFinDettes() {
    const debtsHtml = state.debtsToPay
      .map((d) => {
        const paid = roundDT((d.payments || []).reduce((s, p) => s + p.amount, 0));
        const rem = Math.max(0, roundDT(d.initialAmount - paid));
        return `
          <button class="row-card ${rem > 0 ? 'warn' : ''}" data-action="open-debt" data-id="${esc(d.id)}" type="button">
            <div class="row-main">
              <div class="row-title">${esc(d.counterparty)}</div>
              <div class="row-sub tabular">Initial : ${money(d.initialAmount)} · Payé : ${money(paid)} · Échéance ${esc(d.dueDate)}</div>
            </div>
            <div class="row-right">
              <div class="row-amount tabular" style="color:${rem > 0 ? '#ffd466' : '#5ef0ad'}">${money(rem)}</div>
              <div class="muted-line">${rem > 0 ? 'Restant' : 'Soldée'}</div>
            </div>
          </button>
        `;
      })
      .join('');

    const recHtml = state.moneyToReceive
      .map((r) => {
        const got = roundDT((r.receipts || []).reduce((s, x) => s + x.amount, 0));
        const rem = Math.max(0, roundDT(r.expectedAmount - got));
        return `
          <button class="row-card" data-action="open-receivable" data-id="${esc(r.id)}" type="button">
            <div class="row-main">
              <div class="row-title">${esc(r.person)}</div>
              <div class="row-sub tabular">Attendu : ${money(r.expectedAmount)} · Reçu : ${money(got)} · Prévu ${esc(r.expectedDate)}</div>
            </div>
            <div class="row-right">
              <div class="row-amount tabular" style="color:#7dd3fc">${money(rem)}</div>
              <div class="muted-line">${rem > 0 ? 'En attente' : 'Reçu ✓'}</div>
            </div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="section-header" style="margin-top:4px">
        <h2 class="section-title">Dettes à payer</h2>
        <button class="link-btn" data-action="open-add-debt" type="button">+ Ajouter</button>
      </div>
      <div class="stack-list">${debtsHtml || '<div class="empty-state">Aucune dette à payer.</div>'}</div>

      <div class="note-box">L’argent à recevoir n’est <strong>jamais</strong> inclus dans ton solde disponible avant confirmation de sa réception réelle.</div>
      <div class="section-header" style="margin-top:6px">
        <h2 class="section-title">Argent à recevoir</h2>
        <button class="link-btn" data-action="open-add-receivable" type="button">+ Ajouter</button>
      </div>
      <div class="stack-list">${recHtml || '<div class="empty-state">Aucune somme attendue.</div>'}</div>
    `;
  }

  function renderFinEvitees() {
    const pot = getTotalAvoidedPotential();
    const list = state.avoidedExpenses
      .map(
        (a) => `
          <div class="row-card">
            <div class="row-main">
              <div class="row-title">${esc(a.category)}</div>
              <div class="row-sub">${esc(a.date)}${a.note ? ` · ${esc(a.note)}` : ''}</div>
            </div>
            <div class="row-right" style="display:flex;align-items:center;gap:8px">
              <span class="row-amount tabular" style="color:#7dd3fc">${money(a.amount)}</span>
              <button class="btn-danger" data-action="del-avoided" data-id="${esc(a.id)}" style="min-height:30px;padding:3px 8px" type="button">×</button>
            </div>
          </div>
        `
      )
      .join('');

    return `
      <div class="note-box"><strong>Économies potentielles :</strong> les dépenses évitées sont suivies séparément et n'augmentent <strong>jamais</strong> automatiquement ton solde bancaire ni ton épargne réelle.</div>
      <div class="card card-pad" style="margin-bottom:10px">
        <div class="muted-line">Total des économies potentielles évitées</div>
        <div class="balance-amount tabular" style="color:#7dd3fc">${money(pot)}</div>
        <div class="muted-line tabular">Épargne réelle distincte : ${money(getTotalSavingsReal())}</div>
      </div>
      <div class="stack-list">${list || '<div class="empty-state">Aucune dépense évitée enregistrée.</div>'}</div>
      <button class="btn-gold" data-action="open-add-avoided" type="button">+ Enregistrer une dépense évitée</button>
    `;
  }

  // ---------------- 4. PROGRESSION & OBJECTIFS ----------------
  function renderProgressionChart(labels, values) {
    const W = 420;
    const H = 176;
    const padL = 22;
    const padR = 22;
    const padT = 22;
    const padB = 30;
    const maxV = Math.max(...values, 10) * 1.18;
    const stepX = (W - padL - padR) / Math.max(1, values.length - 1);
    const pts = values.map((v, i) => ({
      x: padL + i * stepX,
      y: padT + (H - padT - padB) * (1 - v / maxV),
      v,
      label: labels[i],
    }));
    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${(H - padB).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(H - padB).toFixed(1)} Z`;

    return `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe d'évolution">
        <defs>
          <linearGradient id="pgArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f8c84c" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#f8c84c" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <path d="${areaD}" fill="url(#pgArea)"/>
        <path d="${lineD}" fill="none" stroke="#ffd86b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        ${pts
          .map(
            (p, i) => `
              <g data-chart-idx="${i}" style="cursor:pointer">
                <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="13" fill="transparent"/>
                <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${activeChartIdx === i ? 5.6 : 4.2}" fill="#ffe78f" stroke="#c8860f" stroke-width="1.5"/>
                <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="${activeChartIdx === i ? '#ffe78f' : '#c6d4f2'}" font-size="11.5" font-weight="600">${esc(p.label)}</text>
              </g>
            `
          )
          .join('')}
      </svg>
    `;
  }

  function getGoalEffectiveCurrent(g) {
    if (g.linkedSavingId) {
      const sp = state.savingsSpaces.find((x) => x.id === g.linkedSavingId);
      if (sp) return roundDT(sp.balance);
    }
    return Number(g.current || 0);
  }

  function getProgressionChartData(period) {
    if (period === 'semaine') {
      const labels = [];
      const values = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const iso = d.toISOString().slice(0, 10);
        labels.push(d.toLocaleDateString('fr-FR', { weekday: 'short' }).slice(0, 3));
        const daySum = roundDT(
          state.expenses
            .filter((e) => (e.dateTime || '').slice(0, 10) === iso)
            .reduce((s, e) => s + Number(e.amount || 0), 0)
        );
        values.push(daySum);
      }
      return { title: 'Dépenses réelles (7 derniers jours)', labels, values };
    }

    if (period === 'annee') {
      const curY = Number(state.activeMonth.slice(0, 4));
      const yearsSet = new Set([curY - 2, curY - 1, curY]);
      state.expenses.forEach((e) => {
        const y = Number((e.monthKey || e.dateTime || '').slice(0, 4));
        if (y >= 2000 && y <= curY + 1) yearsSet.add(y);
      });
      const years = Array.from(yearsSet).sort((a, b) => a - b).slice(-5);
      const labels = years.map(String);
      const values = years.map((y) =>
        roundDT(
          state.expenses
            .filter((e) => Number((e.monthKey || e.dateTime || '').slice(0, 4)) === y)
            .reduce((s, e) => s + Number(e.amount || 0), 0)
        )
      );
      return { title: 'Dépenses réelles par année', labels, values };
    }

    // Mois : 6 derniers mois d'épargne réelle reconstituée depuis l'historique des espaces d'épargne
    const currentSavTotal = getTotalSavingsReal();
    const realSpaces = state.savingsSpaces.filter((sp) => sp.type !== 'protected');
    const months = [];
    for (let delta = -5; delta <= 0; delta++) {
      months.push(shiftMonth(state.activeMonth, delta));
    }
    const labels = months.map((m) => {
      const [y, mo] = m.split('-').map(Number);
      return new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');
    });
    const values = months.map((m) => {
      const futureDeltas = realSpaces.reduce(
        (sum, sp) =>
          sum +
          (sp.history || [])
            .filter((h) => (h.date || '').slice(0, 7) > m)
            .reduce((hs, h) => hs + Number(h.delta || 0), 0),
        0
      );
      return Math.max(0, roundDT(currentSavTotal - futureDeltas));
    });
    return { title: 'Évolution réelle de l’épargne (6 mois)', labels, values };
  }

  function renderProgression() {
    const savReal = getTotalSavingsReal();
    const envTotalBudget = state.envelopes.reduce((s, e) => s + getEnvelopeStats(e).available, 0);
    const totalExp = getTotalExpensesMonth();
    const budgetRespect = envTotalBudget > 0 ? Math.max(0, Math.min(100, Math.round((1 - Math.max(0, totalExp - envTotalBudget) / envTotalBudget) * 100))) : 100;
    const monthExps = getMonthExpenses();
    const avoidExp = roundDT(monthExps.filter((e) => e.tag === 'Évitable' || e.tag === 'Regrettable').reduce((s, e) => s + e.amount, 0));
    const debtPaid = roundDT(state.debtsToPay.reduce((s, d) => s + (d.payments || []).reduce((ps, p) => ps + p.amount, 0), 0));
    const doneGoals = state.goals.filter((g) => g.done || getGoalEffectiveCurrent(g) >= g.target).length;

    const chart = getProgressionChartData(progPeriod);
    const labels = chart.labels;
    const values = chart.values;
    const readout = activeChartIdx !== null && values[activeChartIdx] !== undefined ? `${labels[activeChartIdx]} · ${money(values[activeChartIdx])}` : `${labels[labels.length - 1]} · ${money(values[values.length - 1])}`;

    const byTag = EXPENSE_TAGS.map((tag) => {
      const sum = roundDT(monthExps.filter((e) => e.tag === tag).reduce((s, e) => s + e.amount, 0));
      const pct = totalExp > 0 ? Math.round((sum / totalExp) * 100) : 0;
      return `<div class="list-item"><span class="row-title" style="font-size:13px">${tag}</span><span class="muted-line tabular"><strong style="color:#fff">${money(sum)}</strong> (${pct}%)</span></div>`;
    }).join('');

    const outOfEnvSum = getOutOfEnvelopeSpentMonth();
    const byEnvelope = [
      ...state.envelopes.map((env) => {
        const st = getEnvelopeStats(env);
        return { name: env.name, spent: st.spent, pct: totalExp > 0 ? Math.round((st.spent / totalExp) * 100) : 0, color: env.color };
      }),
      ...(outOfEnvSum > 0
        ? [{ name: 'Hors enveloppe', spent: outOfEnvSum, pct: totalExp > 0 ? Math.round((outOfEnvSum / totalExp) * 100) : 0, color: '#c4b5fd' }]
        : []),
    ]
      .filter((x) => x.spent > 0)
      .sort((a, b) => b.spent - a.spent)
      .map(
        (x) => `
          <div class="list-item" style="display:block">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
              <span class="row-title" style="font-size:13px">${esc(x.name)}</span>
              <span class="muted-line tabular"><strong style="color:#fff">${money(x.spent)}</strong> (${x.pct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${x.pct}%;background:${esc(x.color)}"></div></div>
          </div>
        `
      )
      .join('');

    const memberTotals = new Map();
    monthExps.forEach((e) => {
      const m = e.person || 'Famille';
      memberTotals.set(m, roundDT((memberTotals.get(m) || 0) + Number(e.amount || 0)));
    });
    const byMember = Array.from(memberTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([m, sum]) => {
        const pct = totalExp > 0 ? Math.round((sum / totalExp) * 100) : 0;
        return `<div class="list-item"><span class="row-title" style="font-size:13px">${esc(m)}</span><span class="muted-line tabular"><strong style="color:#fff">${money(sum)}</strong> (${pct}%)</span></div>`;
      })
      .join('');

    // Heatmap 28 derniers jours (épargne versée + dépenses évitées)
    const heatCells = [];
    for (let offset = 27; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const savCount = state.savingsSpaces.reduce(
        (sum, sp) => sum + (sp.history || []).filter((h) => h.date === iso && Number(h.delta) > 0).length,
        0
      );
      const count = savCount + state.avoidedExpenses.filter((a) => a.date === iso).length;
      const lvl = count >= 3 ? 'lvl-3' : count === 2 ? 'lvl-2' : count === 1 ? 'lvl-1' : '';
      heatCells.push(`<div class="hm-cell ${lvl}" title="${iso} : ${count} action(s)">${d.getDate()}</div>`);
    }

    // Badges débloqués dynamiquement
    const overEnvs = state.envelopes.filter((e) => getEnvelopeStats(e).isOver).length;
    const unpaidUrgentBills = state.bills.filter((b) => {
      const lbl = getBillStatus(b).label;
      return lbl === 'En retard' || lbl === 'À payer';
    }).length;
    const badges = [
      { emoji: '💰', name: 'Épargnant', unlocked: savReal >= 1000 },
      { emoji: '🛡️', name: 'Budget Zen', unlocked: overEnvs === 0 },
      { emoji: '🧾', name: 'Factures OK', unlocked: unpaidUrgentBills === 0 },
      { emoji: '✨', name: 'Économe', unlocked: getTotalAvoidedPotential() >= 50 || avoidExp === 0 },
      { emoji: '🎯', name: 'Finisher', unlocked: doneGoals >= 1 },
      { emoji: '🛒', name: 'Stock Maîtrisé', unlocked: getLowStockItems().length <= 1 },
    ];

    return `
      <div class="view-panel">
        <header class="page-header">
          <div class="page-title-group">
            <span class="page-title-icon">${NAV_ICONS.chart}</span>
            <h1 class="page-title">Ma Progression</h1>
          </div>
          <button class="icon-btn" data-action="go-assistant" type="button" aria-label="Assistant">${NAV_ICONS.spark}</button>
        </header>

        <div class="segmented">
          <button class="segmented-btn ${progPeriod === 'mois' ? 'active' : ''}" data-action="set-prog-period" data-period="mois" type="button">Mois</button>
          <button class="segmented-btn ${progPeriod === 'semaine' ? 'active' : ''}" data-action="set-prog-period" data-period="semaine" type="button">Semaine</button>
          <button class="segmented-btn ${progPeriod === 'annee' ? 'active' : ''}" data-action="set-prog-period" data-period="annee" type="button">Année</button>
        </div>

        <div class="card chart-card">
          <img class="chart-bg-img" src="${ANIME_ASSETS.progressionTorii}" alt="Porte Torii au crépuscule" referrerpolicy="no-referrer" />
          <div class="chart-bg-scrim"></div>
          <div class="chart-card-head">
            <span class="chart-card-title">${esc(chart.title)}</span>
            <span class="chart-tooltip-readout tabular">${esc(readout)}</span>
          </div>
          <div class="chart-svg-wrap">${renderProgressionChart(labels, values)}</div>
        </div>

        <div class="summary-triple">
          <div class="summary-tile"><div class="summary-tile-label">Budget respecté</div><div class="summary-tile-val tabular">${budgetRespect}%</div></div>
          <div class="summary-tile"><div class="summary-tile-label">Objectifs</div><div class="summary-tile-val tabular">${doneGoals}/${state.goals.length}</div></div>
          <div class="summary-tile"><div class="summary-tile-label">Dettes payées</div><div class="summary-tile-val tabular">${fmt(debtPaid)}</div></div>
        </div>

        <div class="section-header"><h2 class="section-title">Badges (${badges.filter((b) => b.unlocked).length}/${badges.length})</h2></div>
        <div class="badge-grid">
          ${badges
            .map(
              (b) => `
                <div class="badge-card ${b.unlocked ? 'unlocked' : ''}">
                  <div class="badge-emoji">${b.emoji}</div>
                  <div class="badge-name">${esc(b.name)}</div>
                </div>
              `
            )
            .join('')}
        </div>

        <div class="card card-pad" style="margin-bottom:12px">
          <div class="row-title">Régularité — 28 derniers jours</div>
          <div class="muted-line">Versements d’épargne et dépenses évitées enregistrés</div>
          <div class="heatmap-grid">${heatCells.join('')}</div>
        </div>

        <div class="mini-grid-2">
          <div class="mini-stat-card">
            <div class="mini-stat-label">Dépenses évitables/regrettables</div>
            <div class="mini-stat-val tabular" style="color:#ffd466">${money(avoidExp)}</div>
            <div class="mini-stat-sub">À réduire progressivement</div>
          </div>
          <div class="mini-stat-card">
            <div class="mini-stat-label">Alertes stock faible</div>
            <div class="mini-stat-val tabular">${getLowStockItems().length}</div>
            <div class="mini-stat-sub">${money(getTotalAvoidedPotential())} évités</div>
          </div>
        </div>

        <div class="section-header"><h2 class="section-title">Répartition par enveloppe</h2></div>
        <div class="stack-list">${byEnvelope || '<div class="empty-state">Aucune dépense ce mois-ci.</div>'}</div>

        <div class="section-header"><h2 class="section-title">Répartition par membre</h2></div>
        <div class="stack-list">${byMember || '<div class="empty-state">Aucune dépense ce mois-ci.</div>'}</div>

        <div class="section-header"><h2 class="section-title">Répartition par étiquette</h2></div>
        <div class="stack-list">${byTag}</div>
      </div>
    `;
  }

  // ---------------- 5. PLUS : STOCK / OBJECTIFS / ASSISTANT / PARAMÈTRES ----------------
  function renderPlus() {
    let body = '';
    if (plusTab === 'stock') body = renderPlusStock();
    else if (plusTab === 'objectifs') body = renderPlusObjectifs();
    else if (plusTab === 'assistant') body = renderPlusAssistant();
    else if (plusTab === 'parametres') body = renderPlusParametres();

    return `
      <div class="view-panel">
        <header class="page-header">
          <div class="page-title-group">
            <span class="page-title-icon">${plusTab === 'stock' ? NAV_ICONS.cart : plusTab === 'objectifs' ? NAV_ICONS.target : plusTab === 'assistant' ? NAV_ICONS.spark : NAV_ICONS.settings}</span>
            <h1 class="page-title">${plusTab === 'stock' ? 'Stock Maison' : plusTab === 'objectifs' ? 'Mes Objectifs' : plusTab === 'assistant' ? 'Assistant' : 'Paramètres'}</h1>
          </div>
          ${plusTab === 'stock' ? `<button class="icon-btn" data-action="open-add-stock" type="button" aria-label="Ajouter au stock">${NAV_ICONS.plus}</button>` : plusTab === 'objectifs' ? `<button class="icon-btn" data-action="open-add-goal" type="button" aria-label="Nouvel objectif">${NAV_ICONS.plus}</button>` : ''}
        </header>
        <div class="subtabs-scroll" role="tablist">
          <button class="subtab-btn ${plusTab === 'stock' ? 'active' : ''}" data-action="set-plus-tab" data-tab="stock" type="button">Stock</button>
          <button class="subtab-btn ${plusTab === 'objectifs' ? 'active' : ''}" data-action="set-plus-tab" data-tab="objectifs" type="button">Objectifs</button>
          <button class="subtab-btn ${plusTab === 'assistant' ? 'active' : ''}" data-action="set-plus-tab" data-tab="assistant" type="button">Assistant</button>
          <button class="subtab-btn ${plusTab === 'parametres' ? 'active' : ''}" data-action="set-plus-tab" data-tab="parametres" type="button">Paramètres</button>
        </div>
        ${body}
      </div>
    `;
  }

  function renderPlusStock() {
    const q = stockSearch.trim().toLowerCase();
    const low = getLowStockItems();
    const expSoon = getExpiringSoonItems(7);
    const list = state.stockItems.filter((it) => {
      if (stockFilter === 'maison' && it.isMajorPurchase) return false;
      if (stockFilter === 'equipement' && !it.isMajorPurchase) return false;
      if (stockFilter === 'maison' && stockZoneFilter !== 'Toutes' && (it.zone || 'Placard') !== stockZoneFilter) return false;
      if (stockOnlyAlerts && it.qty > it.minThreshold && !(it.expiryDate && daysBetween(it.expiryDate) <= 7)) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.category.toLowerCase().includes(q) && !(it.zone || '').toLowerCase().includes(q)) return false;
      return true;
    });

    const shopRows = (state.shoppingList || [])
      .map(
        (s) => `
          <div class="shop-row ${s.checked ? 'checked' : ''}">
            <input type="checkbox" ${s.checked ? 'checked' : ''} data-action="toggle-shop-item" data-id="${esc(s.id)}" style="width:20px;height:20px;accent-color:#f8c84c" />
            <div class="row-main" style="min-width:0;flex:1">
              <div class="row-title" style="font-size:13.5px">${esc(s.name)} × ${s.qty}</div>
              <div class="muted-line tabular">Est. ${money(roundDT(s.qty * s.price))} (${money(s.price)}/u)</div>
            </div>
            <button class="btn-danger" data-action="del-shop-item" data-id="${esc(s.id)}" style="min-height:30px;padding:3px 8px" type="button">×</button>
          </div>
        `
      )
      .join('');

    const checkedTotal = roundDT(
      (state.shoppingList || []).filter((s) => s.checked).reduce((sum, s) => sum + s.qty * s.price, 0)
    );

    const coursesBody = `
      <div class="btn-row" style="margin-bottom:10px">
        <button class="btn-ghost" data-action="auto-fill-shop" type="button">Auto stock faible</button>
        <button class="btn-gold" data-action="open-add-shop" type="button">+ Article</button>
      </div>
      <div class="stack-list">${shopRows || '<div class="empty-state">Liste de courses vide.</div>'}</div>
      ${(state.shoppingList || []).length ? `
        <button class="btn-gold" data-action="convert-shop-expense" type="button" style="width:100%">
          Convertir cochés en dépense${checkedTotal > 0 ? ` (${money(checkedTotal)})` : ''}
        </button>
        <div class="muted-line" style="margin-top:6px;text-align:center">Déduit 1 fois de l’enveloppe Alimentation et met à jour le stock.</div>
      ` : ''}
    `;

    return `
      <div class="segmented" style="margin-bottom:10px">
        <button class="segmented-btn ${stockFilter === 'maison' ? 'active' : ''}" data-action="set-stock-filter" data-filter="maison" type="button">Stock</button>
        <button class="segmented-btn ${stockFilter === 'courses' ? 'active' : ''}" data-action="set-stock-filter" data-filter="courses" type="button">Courses (${(state.shoppingList || []).length})</button>
        <button class="segmented-btn ${stockFilter === 'equipement' ? 'active' : ''}" data-action="set-stock-filter" data-filter="equipement" type="button">Importants</button>
      </div>
      ${stockFilter === 'courses' ? coursesBody : `
        <div class="search-bar-wrap">
          <span style="color:var(--text-muted);display:inline-flex">${NAV_ICONS.search}</span>
          <input id="stock-search-input" type="search" value="${esc(stockSearch)}" placeholder="Rechercher produit, zone ou catégorie..." />
        </div>
        ${stockFilter === 'maison' ? `
          <div class="subtabs-scroll" style="margin-bottom:8px">
            ${STOCK_ZONES.map((z) => `<button class="subtab-btn ${stockZoneFilter === z ? 'active' : ''}" data-action="set-stock-zone" data-zone="${esc(z)}" type="button">${esc(z)}</button>`).join('')}
          </div>
          <button class="row-card ${low.length || expSoon.length ? 'warn' : ''}" style="margin-bottom:10px" data-action="toggle-stock-alerts" type="button">
            <div class="row-main">
              <div class="row-title">Alertes : ${low.length} faible(s) · ${expSoon.length} expiration</div>
              <div class="row-sub">
                ${expSoon.length ? `Expire bientôt : ${expSoon.map((i) => i.name).join(', ')}. ` : ''}
                ${low.length ? `Bas : ${low.map((i) => `${i.name} (${i.qty} ${i.unit || 'u'})`).join(', ')}` : !expSoon.length ? 'Tous les produits sont à niveau.' : ''}
              </div>
            </div>
            <span class="link-btn">${stockOnlyAlerts ? 'Tout voir' : 'Filtrer'}</span>
          </button>
        ` : `<div class="note-box">Les achats importants (réfrigérateur, lit, machine à laver…) sont séparés des courses alimentaires.</div>`}
        <div class="stock-grid">
          ${list.length
            ? list
                .map((it) => {
                  const expDays = !it.isMajorPurchase && it.expiryDate ? daysBetween(it.expiryDate) : null;
                  const expLabel = expDays !== null && expDays < 0 ? 'Expiré !' : expDays !== null && expDays <= 7 ? `J-${expDays}` : '';
                  const unitLabel = it.unit && it.unit !== 'unités' ? it.unit : '';
                  return `
                    <button class="stock-card ${!it.isMajorPurchase && (it.qty <= it.minThreshold || (expDays !== null && expDays <= 7)) ? 'low-stock' : ''}" data-action="open-stock-item" data-id="${esc(it.id)}" type="button">
                      ${iconSvg(it.icon || 'can', 32)}
                      <span class="stock-card-name">${esc(it.name)}</span>
                      <span class="stock-card-qty tabular">${it.qty}${unitLabel ? ` <span style="font-size:10px;font-weight:600;color:#cbd5e1">${esc(unitLabel)}</span>` : ''}</span>
                      ${it.zone && !it.isMajorPurchase ? `<span class="stock-zone-tag">${esc(it.zone)}</span>` : ''}
                      <span class="stock-card-meta tabular">${money(it.price)}${expLabel ? ` · <span style="color:#ff8aa0">${expLabel}</span>` : ''}</span>
                    </button>
                  `;
                })
                .join('')
            : '<div class="empty-state" style="grid-column:1/-1">Aucun article trouvé.</div>'}
        </div>
        <button class="btn-gold" data-action="open-add-stock" type="button">+ Ajouter un produit</button>
      `}
    `;
  }

  function renderPlusObjectifs() {
    const main = state.goals.find((g) => g.isMain) || state.goals[0];
    const mainCur = main ? getGoalEffectiveCurrent(main) : 0;
    const mainPct = main ? Math.min(100, Math.round((mainCur / Math.max(1, main.target)) * 100)) : 0;
    const list = state.goals
      .filter((g) => g !== main)
      .map((g) => {
        const cur = getGoalEffectiveCurrent(g);
        const pct = Math.min(100, Math.round((cur / Math.max(1, g.target)) * 100));
        const isDone = Boolean(g.done || cur >= g.target);
        const linkedSp = g.linkedSavingId ? state.savingsSpaces.find((s) => s.id === g.linkedSavingId) : null;
        return `
          <div class="row-card" style="cursor:pointer" data-action="open-goal" data-id="${esc(g.id)}">
            <div class="row-main">
              <div class="row-title">${esc(g.title)} ✎</div>
              <div class="row-sub">${esc(g.category)} · ${fmt(cur)}/${fmt(g.target)} ${esc(g.unit)} (${pct}%)${linkedSp ? ` · Lié : ${esc(linkedSp.name)}` : ''}</div>
            </div>
            <button class="check-circle ${isDone ? '' : 'empty'}" data-action="toggle-goal" data-id="${esc(g.id)}" type="button" aria-label="Marquer terminé">${NAV_ICONS.check}</button>
          </div>
        `;
      })
      .join('');

    return `
      ${main ? `
        <button class="card goal-hero-card clickable" data-action="open-goal" data-id="${esc(main.id)}" type="button">
          <div class="goal-mountain-art">
            <img src="${ANIME_ASSETS.mountainGoal}" alt="Sommet enneigé anime" referrerpolicy="no-referrer" />
          </div>
          <div>
            <div class="goal-kicker">Objectif Principal · ${esc(main.category)} ✎</div>
            <h2 class="goal-main-title">${esc(main.title)}</h2>
            <div class="progress-track"><div class="progress-fill" style="width:${mainPct}%"></div></div>
            <div class="muted-line tabular" style="margin-top:5px"><strong style="color:#fff">${fmt(mainCur)}</strong> / ${fmt(main.target)} ${esc(main.unit)} (${mainPct}%)</div>
          </div>
        </button>
      ` : ''}
      <div class="stack-list">${list}</div>
      <button class="btn-gold" data-action="open-add-goal" type="button">+ Ajouter un objectif</button>
      <section class="quote-banner">
        <span class="lotus-emblem">
          <img src="${ANIME_ASSETS.zenLotus}" alt="Fleur de lotus dorée anime" referrerpolicy="no-referrer" />
        </span>
        <p class="quote-text">“Une vie équilibrée est la clé du bonheur”</p>
      </section>
    `;
  }

  function renderPlusAssistant() {
    const insights = computeAssistantInsights();
    return `
      <div class="note-box">L’assistant analyse tes données réelles et propose des améliorations <strong>facultatives</strong>. Il n'effectue jamais de paiement, transfert ou modification sans ton accord.</div>
      <div class="stack-list">
        ${insights
          .map(
            (ins) => `
              <div class="insight-card ${ins.level}">
                <div class="insight-head">${esc(ins.title)}</div>
                <div class="insight-body">${esc(ins.body)}</div>
              </div>
            `
          )
          .join('')}
      </div>
    `;
  }

  function renderPlusParametres() {
    const showInstall = !isStandaloneMode() && (deferredInstallPrompt || isIosSafari());
    const hasPin = Boolean(state.settings?.pinHash);
    return `
      ${showInstall ? `
        <div class="card card-pad" style="margin-bottom:11px">
          <div class="row-title" style="margin-bottom:6px">Installer sur l’écran d’accueil</div>
          <div class="muted-line" style="margin-bottom:8px">Accès rapide plein écran et mode hors-ligne complet.</div>
          <button class="pwa-install-btn" data-action="install-pwa" type="button">📲 Installer Family Guard</button>
        </div>
      ` : ''}

      <div class="card card-pad" style="margin-bottom:11px">
        <div class="row-title" style="margin-bottom:8px">Profil & Paramètres généraux</div>
        <form class="form-stack" id="form-settings">
          <div class="field">
            <label for="set-name">Votre prénom (affiché sur l’accueil)</label>
            <input id="set-name" type="text" value="${esc(state.profile.name)}" required />
          </div>
          <div class="field">
            <label for="set-tagline">Phrase d’accueil</label>
            <input id="set-tagline" type="text" value="${esc(state.profile.tagline || '')}" placeholder="Ensemble vers une vie équilibrée" />
          </div>
          <div class="form-row">
            <div class="field">
              <label for="set-currency">Devise</label>
              <input id="set-currency" type="text" maxlength="6" value="${esc(state.profile.currency)}" required />
            </div>
            <div class="field">
              <label for="set-cash">Solde de départ</label>
              <input id="set-cash" type="number" step="0.01" value="${state.openingCash}" required />
            </div>
          </div>
          <button class="btn-gold" type="submit">Enregistrer les paramètres</button>
        </form>
      </div>

      <div class="card card-pad" style="margin-bottom:11px">
        <div class="section-head" style="margin-bottom:6px">
          <h3 class="section-title" style="margin:0;font-size:14.5px">Membres de la famille</h3>
          <button class="chip-btn" data-action="add-member" type="button">+ Ajouter un nom</button>
        </div>
        <div class="muted-line" style="margin-bottom:10px">Utilisés pour attribuer et filtrer les dépenses par personne.</div>
        <div class="list-stack">
          ${getFamilyMembers()
            .map((m) => `
              <div class="list-item" style="justify-content:space-between;gap:8px">
                <div style="min-width:0;flex:1">
                  <div class="row-title" style="font-size:13.5px">${esc(m)}</div>
                  ${m === 'Famille' ? '<div class="muted-line">Membre commun par défaut</div>' : ''}
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0">
                  ${m !== 'Famille' ? `<button class="chip-btn" data-action="rename-member" data-name="${esc(m)}" type="button">Renommer</button>` : ''}
                  ${m !== 'Famille' ? `<button class="btn-danger" style="padding:5px 9px;font-size:11.5px" data-action="del-member" data-name="${esc(m)}" type="button">Suppr.</button>` : ''}
                </div>
              </div>
            `)
            .join('')}
        </div>
      </div>

      <div class="card card-pad" style="margin-bottom:11px">
        <div class="row-title" style="margin-bottom:8px">Confort & Sécurité locale</div>
        <label class="checkbox-line" style="margin-bottom:10px">
          <input id="toggle-oled" type="checkbox" ${state.settings?.oledMode ? 'checked' : ''} />
          <span>Mode OLED ultra sombre (économie batterie iPhone)</span>
        </label>
        <div class="btn-row">
          <button class="btn-ghost" data-action="setup-pin" type="button">${hasPin ? 'Changer le PIN' : 'Activer PIN (4 chiffres)'}</button>
          ${hasPin ? `<button class="btn-danger" data-action="disable-pin" type="button">Désactiver PIN</button>` : ''}
        </div>
      </div>

      <div class="card card-pad" style="margin-bottom:11px">
        <div class="row-title" style="margin-bottom:4px">Sauvegarde, Export & Restauration</div>
        <div class="muted-line" style="margin-bottom:10px">${esc(formatBackupAge(state.lastBackupAt))}</div>
        <div class="btn-row" style="margin-bottom:8px">
          <button class="btn-ghost" data-action="export-json" type="button">Exporter JSON</button>
          <button class="btn-ghost" data-action="trigger-import-json" type="button">Importer JSON</button>
        </div>
        <div class="btn-row" style="margin-bottom:8px">
          <button class="btn-ghost" data-action="export-csv" type="button">Exporter CSV</button>
          <button class="btn-ghost" data-action="print-report" type="button">Bilan / PDF</button>
        </div>
        <input id="json-import-file" type="file" accept=".json,application/json" hidden />
        <button class="btn-danger" style="width:100%" data-action="confirm-reset" type="button">Réinitialiser les données</button>
      </div>
    `;
  }

  // ---------------- RENDU GLOBAL ----------------
  function updateAmbientBg() {
    const img = document.getElementById('ambient-bg-img');
    if (!img) return;
    if (route === 'progression') img.src = ANIME_ASSETS.progressionTorii;
    else if (route === 'plus' && plusTab === 'objectifs') img.src = ANIME_ASSETS.mountainGoal;
    else img.src = ANIME_ASSETS.homeHouse;
  }

  function render() {
    const main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML =
      route === 'accueil'
        ? renderAccueil()
        : route === 'finances'
          ? renderFinances()
          : route === 'progression'
            ? renderProgression()
            : renderPlus();

    document.body.classList.toggle('oled-mode', Boolean(state.settings?.oledMode));
    document.querySelectorAll('.bottom-nav-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-nav') === route));
    updateAmbientBg();

    // Attache listeners spéciaux après rendu
    const finSearchEl = document.getElementById('fin-search-input');
    if (finSearchEl) {
      finSearchEl.addEventListener('input', (e) => {
        finSearch = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const re = document.getElementById('fin-search-input');
        if (re) { re.focus(); re.setSelectionRange(pos, pos); }
      });
    }

    const searchEl = document.getElementById('stock-search-input');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        stockSearch = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const re = document.getElementById('stock-search-input');
        if (re) { re.focus(); re.setSelectionRange(pos, pos); }
      });
    }

    const oledToggle = document.getElementById('toggle-oled');
    if (oledToggle) {
      oledToggle.onchange = () => {
        state.settings = state.settings || {};
        state.settings.oledMode = oledToggle.checked;
        document.body.classList.toggle('oled-mode', oledToggle.checked);
        saveState();
        showToast(oledToggle.checked ? 'Mode OLED activé' : 'Mode standard activé');
      };
    }

    const setForm = document.getElementById('form-settings');
    if (setForm) {
      setForm.onsubmit = (e) => {
        e.preventDefault();
        state.profile.name = document.getElementById('set-name').value.trim() || 'Walid';
        const tagEl = document.getElementById('set-tagline');
        if (tagEl) state.profile.tagline = tagEl.value.trim() || 'Ensemble vers une vie équilibrée';
        state.profile.currency = document.getElementById('set-currency').value.trim() || 'DT';
        state.openingCash = roundDT(document.getElementById('set-cash').value);
        saveState();
        render();
        showToast('Paramètres mis à jour');
      };
    }

    const importInput = document.getElementById('json-import-file');
    if (importInput) {
      importInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            const isLegacyBundle = Boolean(parsed && (parsed.life31 || parsed.import21?.data));
            if (!parsed || (!Array.isArray(parsed.envelopes) && !isLegacyBundle)) {
              showToast('Fichier JSON invalide.');
              return;
            }
            const nextData = isLegacyBundle ? convertLegacyFamilyGuardImport(parsed) : parsed;
            const summaryMsg = isLegacyBundle
              ? `Sauvegarde Family Guard détectée : ${nextData.envelopes.length} enveloppes, ${nextData.expenses.length} dépenses, ${nextData.bills.length} factures, ${nextData.stockItems.length} produits, ${nextData.shoppingList.length} courses. Remplacer les données actuelles ?`
              : 'Les données actuelles seront remplacées par le fichier JSON importé.';
            openConfirmModal(
              'Importer la sauvegarde ?',
              summaryMsg,
              () => {
                state = normalizeState(nextData);
                saveState();
                render();
                showToast('Sauvegarde restaurée avec succès');
              }
            );
          } catch (_) {
            showToast('Impossible de lire le fichier JSON.');
          } finally {
            importInput.value = '';
          }
        };
        reader.readAsText(file);
      };
    }
  }

  function convertLegacyFamilyGuardImport(raw) {
    const l31 = raw.life31 || null;
    const d21 = raw.import21?.data || null;
    const exportDate = (raw.import21?.exportedAt || todayISO()).slice(0, 10);
    const mk = exportDate.slice(0, 7) || currentMonthKey();

    const pickIcon = (name) => {
      const n = String(name || '').toLowerCase();
      if (n.includes('alim') || n.includes('course')) return 'basket';
      if (n.includes('voiture') || n.includes('auto') || n.includes('transp')) return 'car';
      if (n.includes('sant')) return 'heart';
      if (n.includes('ménag') || n.includes('menag') || n.includes('maison')) return 'home';
      if (n.includes('enfant') || n.includes('famil')) return 'family';
      return 'gamepad';
    };

    const freqMap = { 1: 'mensuel', 3: 'trimestriel', 6: 'semestriel', 12: 'annuel' };
    const freqStrMap = { monthly: 'mensuel', quarterly: 'trimestriel', semiannual: 'semestriel', yearly: 'annuel' };

    // 1. Enveloppes (préférence life31 en millimes ÷ 1000)
    const envSource = l31?.env?.length
      ? l31.env.map((e) => ({
          id: String(e.id),
          name: String(e.name || 'Enveloppe').trim(),
          budget: roundDT(Number(e.budget || 0) / 1000),
          color: e.color || '#50d6a0',
        }))
      : (d21?.envelopes || []).map((e) => ({
          id: String(e.id),
          name: e.name === 'DePersonel' ? 'Personnel' : String(e.name || 'Enveloppe').trim(),
          budget: roundDT(Number(e.budget || 0)),
          color: e.color || '#50d6a0',
        }));

    const envelopes = envSource.map((e) => ({
      id: e.id,
      name: e.name,
      icon: pickIcon(e.name),
      budget: e.budget,
      color: e.color,
      carryoverByMonth: { [mk]: 0 },
      allocatedByMonth: { [mk]: e.budget },
    }));
    const envIds = new Set(envelopes.map((e) => e.id));

    // 2. Dépenses (fusion sans doublon de import21 + nouvelles dépenses life31)
    const expMap = new Map();
    const guessTag = (name, cat) => {
      const s = `${name} ${cat}`.toLowerCase();
      if (s.includes('tabac') || s.includes('café') || s.includes('cafe') || s.includes('express') || s.includes('jus')) return 'Évitable';
      if (s.includes('brioche') || s.includes('broche') || s.includes('bean&bounce')) return 'Plaisir choisi';
      return 'Nécessaire';
    };

    const pushExp = (item) => {
      const key = String(item.id);
      if (expMap.has(key)) return;
      expMap.set(key, item);
    };

    if (l31?.log?.length) {
      l31.log
        .filter((x) => x.type === 'dépense')
        .forEach((x) => {
          const d = x.date || exportDate;
          const time = x.time || '12:00';
          const rawEnv = x.env ? String(x.env) : null;
          pushExp({
            id: `exp-${x.id}`,
            envelopeId: rawEnv && envIds.has(rawEnv) ? rawEnv : 'env-hist-import',
            description: String(x.label || 'Dépense').trim(),
            amount: roundDT(Number(x.amount || 0) / 1000),
            dateTime: `${d} ${time}`,
            monthKey: d.slice(0, 7) || mk,
            category: String(x.cat || 'Autre').trim(),
            person: x.person ? String(x.person).trim() : 'Famille',
            note: x.note ? String(x.note).trim() : '',
            tag: guessTag(x.label || '', x.cat || ''),
          });
        });
    } else if (d21?.expenses?.length) {
      d21.expenses.forEach((x) => {
        const d = x.date || exportDate;
        const rawEnv = x.envelope ? String(x.envelope) : null;
        pushExp({
          id: `exp-${x.id}`,
          envelopeId: rawEnv && envIds.has(rawEnv) ? rawEnv : 'env-hist-import',
          description: String(x.name || 'Dépense').trim(),
          amount: roundDT(Number(x.amount || 0)),
          dateTime: `${d} 12:00`,
          monthKey: d.slice(0, 7) || mk,
          category: String(x.cat || 'Autre').trim(),
          person: x.person ? String(x.person).trim() : 'Famille',
          note: x.note ? String(x.note).trim() : '',
          tag: guessTag(x.name || '', x.cat || ''),
        });
      });
    }

    const expenses = Array.from(expMap.values()).sort((a, b) => (a.dateTime < b.dateTime ? 1 : -1));
    const legacyExps = expenses.filter((x) => x.envelopeId === 'env-hist-import' && x.monthKey === mk);
    if (legacyExps.length > 0) {
      const legacySum = roundDT(legacyExps.reduce((s, x) => s + x.amount, 0));
      envelopes.push({
        id: 'env-hist-import',
        name: 'Historique importé',
        icon: 'home',
        budget: legacySum,
        color: '#60a5fa',
        carryoverByMonth: { [mk]: 0 },
        allocatedByMonth: { [mk]: legacySum },
      });
    }

    // 3. Factures
    const billLastPaidMap = new Map((d21?.bills || []).map((b) => [String(b.id), b.lastPaid || null]));
    const bills = l31?.bills?.length
      ? l31.bills.map((b) => {
          const lp = billLastPaidMap.get(String(b.id));
          return {
            id: `bill-${b.id}`,
            name: String(b.name || 'Facture').trim(),
            amount: roundDT(Number(b.amount || 0) / 1000),
            frequency: freqMap[b.months] || 'mensuel',
            dueDate: b.date || exportDate,
            provisioned: roundDT(Number(b.prov || 0) / 1000),
            paidHistory: lp ? [{ date: lp, amount: roundDT(Number(b.amount || 0) / 1000), fromProvision: 0 }] : [],
          };
        })
      : (d21?.bills || []).map((b) => ({
          id: `bill-${b.id}`,
          name: String(b.name || 'Facture').trim(),
          amount: roundDT(Number(b.amount || 0)),
          frequency: freqStrMap[b.freq] || 'mensuel',
          dueDate: b.due || exportDate,
          provisioned: roundDT(Number(b.reserveBalance || 0)),
          paidHistory: b.lastPaid ? [{ date: b.lastPaid, amount: roundDT(Number(b.amount || 0)), fromProvision: 0 }] : [],
        }));

    // 4. Stock maison (ignore les entrées vides / "0")
    const stockIcon = (name, cat) => {
      const s = `${name} ${cat}`.toLowerCase();
      if (s.includes('eau')) return 'water';
      if (s.includes('huile')) return 'oil';
      if (s.includes('lait') || s.includes('yaourt')) return 'milk';
      if (s.includes('pain')) return 'bread';
      if (s.includes('boite') || s.includes('tomate')) return 'can';
      return 'can';
    };
    const rawStock = l31?.stock?.length ? l31.stock : (d21?.stock || []);
    const stockItems = rawStock
      .filter((s) => {
        const nm = String(s.name || '').trim();
        return nm.length > 0 && nm !== '0';
      })
      .map((s) => ({
        id: `st-${s.id}`,
        name: String(s.name).trim(),
        qty: Number(s.qty || 0),
        unit: String(s.unit || 'unités').trim() || 'unités',
        zone: normalizeStockZone(s.zone || s.cat),
        price: roundDT(Number(s.price || 0)),
        category: String(s.cat || s.zone || 'Alimentation').trim(),
        purchasedAt: exportDate,
        expiryDate: '',
        minThreshold: Number(s.min || 0),
        isMajorPurchase: false,
        icon: stockIcon(s.name, s.cat || s.zone || ''),
        priceHistory: s.price ? [{ date: exportDate, price: roundDT(Number(s.price)) }] : [],
        history: [{ date: exportDate, type: 'Entrée', delta: Number(s.qty || 0), note: 'Import Family Guard' }],
      }));

    // 5. Liste de courses
    const shoppingList = (d21?.shopping || []).map((sh) => {
      const match = stockItems.find((it) => it.name.toLowerCase() === String(sh.name || '').trim().toLowerCase());
      return {
        id: `shop-${sh.id}`,
        name: String(sh.name || '').trim(),
        qty: Number(sh.qty || 1),
        price: match ? match.price : 1,
        checked: false,
        stockId: match ? match.id : null,
      };
    });

    // 6. Épargne & réserves protégées
    const savingsSpaces = l31?.save?.length
      ? l31.save.map((s) => ({
          id: String(s.id),
          name: String(s.name || 'Épargne').trim(),
          type: String(s.kind || '').toLowerCase().includes('protég') ? 'protected' : 'general',
          balance: roundDT(Number(s.bal || 0) / 1000),
          target: Math.max(roundDT(Number(s.bal || 0) / 1000), String(s.kind || '').toLowerCase().includes('protég') ? 1000 : 3000),
          history: [{ id: uid('sh'), date: exportDate, delta: roundDT(Number(s.bal || 0) / 1000), note: 'Import Family Guard' }],
        }))
      : [
          { id: 'sav-gen', name: 'Épargne générale', type: 'general', balance: roundDT(Number(d21?.savings || 0)), target: 3000, history: [] },
          ...(d21?.reserves || []).map((r) => ({
            id: String(r.id),
            name: String(r.name || 'Réserve').trim(),
            type: 'protected',
            balance: roundDT(Number(r.amount || 0)),
            target: 1000,
            history: [],
          })),
        ];

    // 7. Dettes & argent à recevoir (jamais inclus dans le disponible)
    const moneyToReceive = (l31?.claims?.length ? l31.claims : (d21?.debts || []).filter((d) => d.type === 'receive')).map((c) => {
      const isL31 = c.total !== undefined;
      return {
        id: `rec-${c.id}`,
        person: String(c.name || c.person || 'Personne').trim(),
        expectedAmount: roundDT(isL31 ? Number(c.total || 0) / 1000 : Number(c.amount || 0)),
        expectedDate: c.date || c.due || exportDate,
        receipts: [],
      };
    });

    const debtsToPay = (l31?.debts?.length ? l31.debts : (d21?.debts || []).filter((d) => d.type !== 'receive')).map((d) => ({
      id: `debt-${d.id}`,
      counterparty: String(d.name || d.person || 'Organisme').trim(),
      initialAmount: roundDT(l31?.debts?.length ? Number(d.total || d.amount || 0) / 1000 : Number(d.amount || 0)),
      dueDate: d.date || d.due || exportDate,
      payments: [],
    }));

    // 8. Objectifs / Projets
    const rawGoals = l31?.goals?.length ? l31.goals : (d21?.projects || []);
    const goals = rawGoals.map((g, idx) => ({
      id: `g-${g.id}`,
      category: String(g.cat || 'Familial').trim(),
      title: String(g.name || 'Objectif').trim(),
      current: Number(g.cur || 0),
      target: Number(g.target || g.amount || 100),
      unit: 'DT',
      done: false,
      isMain: idx === 0,
    }));

    // 9. Calcule openingCash pour que l'argent libre non alloué corresponde EXACTEMENT à free / available
    const targetFree = l31 && typeof l31.free === 'number' ? roundDT(l31.free / 1000) : roundDT(Number(d21?.available || 0));
    const totalAllocated = roundDT(envelopes.reduce((s, e) => s + Number(e.allocatedByMonth[mk] || 0), 0));

    return {
      schemaVersion: 3,
      profile: {
        name: 'Rana',
        tagline: 'Ensemble vers une vie équilibrée',
        currency: 'DT',
      },
      members: normalizeMembersList(DEFAULT_FAMILY_MEMBERS, expenses),
      settings: { oledMode: false, privacyMode: false, pinHash: '' },
      lastBackupAt: raw.import21?.exportedAt || new Date().toISOString(),
      activeMonth: mk,
      openingCash: roundDT(targetFree + totalAllocated),
      incomes: [],
      envelopes,
      expenses,
      transfers: [],
      stockItems,
      shoppingList,
      debtsToPay,
      moneyToReceive,
      savingsSpaces,
      bills,
      billsDirectPaidByMonth: {},
      debtPaidByMonth: {},
      savingsDirectByMonth: {},
      avoidedExpenses: [],
      goals,
    };
  }

  function renderNavIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      const k = el.getAttribute('data-icon');
      if (NAV_ICONS[k]) el.innerHTML = NAV_ICONS[k];
    });
  }

  // ---------------- MODALES ----------------
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');

  function openModal(title, html) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalBackdrop.hidden = false;
  }

  function closeModal() {
    modalBackdrop.hidden = true;
  }

  function openConfirmModal(title, message, onConfirm) {
    openModal(
      title,
      `
        <p style="color:#dbe6fc;font-size:13.5px;margin:0 0 16px">${esc(message)}</p>
        <div class="btn-row">
          <button class="btn-ghost" id="cf-no" type="button">Annuler</button>
          <button class="btn-gold" id="cf-yes" type="button">Confirmer</button>
        </div>
      `
    );
    document.getElementById('cf-no').onclick = closeModal;
    document.getElementById('cf-yes').onclick = () => {
      closeModal();
      onConfirm();
    };
  }

  // Détail complet d'une enveloppe
  function openEnvelopeModal(envId) {
    const env = state.envelopes.find((e) => e.id === envId);
    if (!env) return;
    const st = getEnvelopeStats(env);
    const txs = state.expenses.filter((x) => x.envelopeId === env.id && x.monthKey === state.activeMonth);

    openModal(
      env.name,
      `
        <div class="mini-grid-2">
          <div class="mini-stat-card"><div class="mini-stat-label">Disponible</div><div class="mini-stat-val tabular">${money(st.available)}</div><div class="mini-stat-sub">Report +${money(st.carryover)}</div></div>
          <div class="mini-stat-card"><div class="mini-stat-label">Restant</div><div class="mini-stat-val tabular" style="color:${st.isOver ? '#ff8aa0' : '#ffe58f'}">${money(st.remaining)}</div><div class="mini-stat-sub">Dépensé ${money(st.spent)}</div></div>
        </div>
        <div class="btn-row" style="margin-bottom:8px">
          <button class="btn-gold" id="ev-add-exp" type="button">+ Dépense</button>
          <button class="btn-ghost" id="ev-add-money" type="button">+ Argent</button>
        </div>
        <div class="btn-row" style="margin-bottom:8px">
          <button class="btn-ghost" id="ev-transfer" type="button">Transférer</button>
          <button class="btn-ghost" id="ev-budget" type="button">Budget (${fmt(env.budget)})</button>
        </div>
        <button class="btn-ghost" id="ev-edit-env" style="width:100%;margin-bottom:12px" type="button">Modifier / Supprimer l’enveloppe</button>
        <div class="row-title" style="font-size:13px;margin-bottom:6px">Historique (${txs.length})</div>
        <div class="stack-list">
          ${txs.length
            ? txs
                .map(
                  (t) => `
                    <div class="list-item">
                      <button type="button" data-edit-exp="${esc(t.id)}" style="min-width:0;flex:1;text-align:left;background:none;border:0;color:inherit;padding:0;cursor:pointer">
                        <div class="row-title" style="font-size:13px">${esc(t.description)} ✎</div>
                        <div class="muted-line">${esc(t.dateTime)} · ${esc(t.person || 'Famille')} · ${esc(t.tag)}${t.note ? ` · ${esc(t.note)}` : ''}</div>
                      </button>
                      <div style="display:flex;align-items:center;gap:6px">
                        <strong class="tabular" style="color:#ff9bb0">-${money(t.amount)}</strong>
                        <button class="btn-danger" data-del-exp="${esc(t.id)}" style="min-height:28px;padding:2px 7px;font-size:12px" type="button">×</button>
                      </div>
                    </div>
                  `
                )
                .join('')
            : '<div class="empty-state">Aucune dépense ce mois-ci.</div>'}
        </div>
      `
    );

    document.getElementById('ev-add-exp').onclick = () => openAddExpenseModal(env.id);
    document.getElementById('ev-add-money').onclick = () => {
      openModal(
        `Ajouter à ${env.name}`,
        `
          <form class="form-stack" id="f-alloc">
            <div class="muted-line tabular">Argent libre non alloué : ${money(getUnallocatedAvailable())}</div>
            <div class="field"><label for="al-amt">Montant (${esc(state.profile.currency)})</label><input id="al-amt" type="number" min="0.1" step="0.1" value="100" required /></div>
            <button class="btn-gold" type="submit">Ajouter à l’enveloppe</button>
          </form>
        `
      );
      document.getElementById('f-alloc').onsubmit = (e) => {
        e.preventDefault();
        const amt = roundDT(document.getElementById('al-amt').value);
        if (amt <= 0) return;
        env.allocatedByMonth = env.allocatedByMonth || {};
        env.allocatedByMonth[state.activeMonth] = roundDT((env.allocatedByMonth[state.activeMonth] || 0) + amt);
        saveState();
        closeModal();
        render();
        showToast(`+${money(amt)} ajoutés à ${env.name}`);
      };
    };

    document.getElementById('ev-transfer').onclick = () => openTransferModal(env.id);
    document.getElementById('ev-budget').onclick = () => {
      openModal(
        `Modifier budget — ${env.name}`,
        `
          <form class="form-stack" id="f-bud">
            <div class="field"><label for="bd-val">Budget mensuel prévu</label><input id="bd-val" type="number" min="1" step="1" value="${env.budget}" required /></div>
            <button class="btn-gold" type="submit">Enregistrer</button>
          </form>
        `
      );
      document.getElementById('f-bud').onsubmit = (e) => {
        e.preventDefault();
        env.budget = roundDT(document.getElementById('bd-val').value);
        saveState();
        closeModal();
        render();
        showToast(`Budget de ${env.name} mis à jour`);
      };
    };

    document.getElementById('ev-edit-env').onclick = () => {
      const envExpCount = state.expenses.filter((x) => x.envelopeId === env.id).length;
      const iconChoices = [
        ['basket', 'Courses / Alimentation'],
        ['car', 'Voiture'],
        ['family', 'Famille / Enfants'],
        ['home', 'Maison'],
        ['gamepad', 'Loisirs'],
        ['heart', 'Santé'],
      ];
      openModal(
        `Modifier — ${env.name}`,
        `
          <form class="form-stack" id="f-edit-env">
            <div class="field"><label for="ed-env-name">Nom de l’enveloppe</label><input id="ed-env-name" type="text" value="${esc(env.name)}" required /></div>
            <div class="form-row">
              <div class="field"><label for="ed-env-bud">Budget mensuel</label><input id="ed-env-bud" type="number" min="1" step="1" value="${env.budget}" required /></div>
              <div class="field"><label for="ed-env-icon">Icône</label><select id="ed-env-icon">${iconChoices.map(([v, lbl]) => `<option value="${v}" ${env.icon === v ? 'selected' : ''}>${lbl}</option>`).join('')}</select></div>
            </div>
            <div class="btn-row">
              <button class="btn-danger" id="ed-env-del" type="button">Supprimer</button>
              <button class="btn-gold" type="submit">Enregistrer</button>
            </div>
          </form>
        `
      );
      document.getElementById('f-edit-env').onsubmit = (e) => {
        e.preventDefault();
        const newName = document.getElementById('ed-env-name').value.trim();
        const newBudget = roundDT(document.getElementById('ed-env-bud').value);
        if (!newName || newBudget <= 0) return;
        env.name = newName;
        env.budget = newBudget;
        env.icon = document.getElementById('ed-env-icon').value;
        state.expenses.forEach((x) => {
          if (x.envelopeId === env.id) x.category = newName;
        });
        saveState();
        closeModal();
        render();
        showToast(`Enveloppe "${newName}" mise à jour`);
      };
      document.getElementById('ed-env-del').onclick = () => {
        if (state.envelopes.length <= 1) {
          showToast('Conserve au moins une enveloppe.');
          return;
        }
        openConfirmModal(
          'Supprimer cette enveloppe ?',
          `Supprimer définitivement « ${env.name} »${envExpCount > 0 ? ` et ses ${envExpCount} dépense(s) associée(s)` : ''} ?`,
          () => {
            state.envelopes = state.envelopes.filter((x) => x.id !== env.id);
            state.expenses = state.expenses.filter((x) => x.envelopeId !== env.id);
            saveState();
            render();
            showToast(`Enveloppe « ${env.name} » supprimée`);
          }
        );
      };
    };

    modalBody.querySelectorAll('[data-edit-exp]').forEach((b) => {
      b.onclick = () => openEditExpenseModal(b.getAttribute('data-edit-exp'));
    });

    modalBody.querySelectorAll('[data-del-exp]').forEach((b) => {
      b.onclick = () => {
        const expId = b.getAttribute('data-del-exp');
        openConfirmModal('Annuler la dépense ?', 'Le montant sera automatiquement recrédité à l’enveloppe.', () => {
          state.expenses = state.expenses.filter((x) => x.id !== expId);
          saveState();
          render();
          openEnvelopeModal(env.id);
          showToast('Dépense annulée et solde corrigé');
        });
      };
    });
  }

  function openEditExpenseModal(expId) {
    const exp = state.expenses.find((x) => x.id === expId);
    if (!exp) return;
    let selectedTag = exp.tag || 'Nécessaire';
    const currentPerson = exp.person || 'Famille';
    const baseMembers = getFamilyMembers();
    const memberSet = baseMembers.includes(currentPerson) ? baseMembers : [currentPerson, ...baseMembers];
    const personOpts = memberSet.map((m) => `<option value="${esc(m)}" ${m === currentPerson ? 'selected' : ''}>${esc(m)}</option>`).join('');
    const isCurrentOut = exp.envelopeId === OUT_OF_ENVELOPE_ID;
    const envOpts =
      state.envelopes.map((e) => `<option value="${esc(e.id)}" ${e.id === exp.envelopeId ? 'selected' : ''}>${esc(e.name)}</option>`).join('') +
      `<option value="${OUT_OF_ENVELOPE_ID}" ${isCurrentOut ? 'selected' : ''}>Hors enveloppe (Argent disponible réel)</option>`;
    openModal(
      'Modifier la dépense',
      `
        <form class="form-stack" id="f-ed-exp">
          <div class="form-row">
            <div class="field"><label for="ee-env">Enveloppe</label><select id="ee-env" required>${envOpts}</select></div>
            <div class="field"><label for="ee-person">Membre</label><select id="ee-person">${personOpts}</select></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="ee-desc">Description</label><input id="ee-desc" type="text" value="${esc(exp.description)}" required /></div>
            <div class="field"><label for="ee-amt">Montant (${esc(state.profile.currency)})</label><input id="ee-amt" type="number" min="0.01" step="0.01" value="${exp.amount}" required /></div>
          </div>
          <div class="field"><label for="ee-dt">Date et heure</label><input id="ee-dt" type="text" value="${esc(exp.dateTime)}" required /></div>
          <div class="field"><label for="ee-note">Note facultative</label><input id="ee-note" type="text" value="${esc(exp.note || '')}" /></div>
          <div class="field">
            <label>Étiquette</label>
            <div class="tag-selector">
              ${EXPENSE_TAGS.map((t) => `<button type="button" class="tag-opt ${t === selectedTag ? 'selected' : ''}" data-pick-tag="${esc(t)}">${esc(t)}</button>`).join('')}
            </div>
          </div>
          <div class="btn-row">
            <button class="btn-danger" id="ee-del" type="button">Annuler dépense</button>
            <button class="btn-gold" type="submit">Enregistrer</button>
          </div>
        </form>
      `
    );
    modalBody.querySelectorAll('[data-pick-tag]').forEach((btn) => {
      btn.onclick = () => {
        selectedTag = btn.getAttribute('data-pick-tag');
        modalBody.querySelectorAll('[data-pick-tag]').forEach((x) => x.classList.toggle('selected', x === btn));
      };
    });
    document.getElementById('ee-del').onclick = () => {
      const creditMsg = isCurrentOut
        ? 'Le montant sera automatiquement recrédité à votre argent disponible réel.'
        : 'Le montant sera automatiquement recrédité à l’enveloppe.';
      openConfirmModal('Annuler la dépense ?', creditMsg, () => {
        state.expenses = state.expenses.filter((x) => x.id !== expId);
        saveState();
        render();
        showToast('Dépense annulée et solde corrigé');
      });
    };
    document.getElementById('f-ed-exp').onsubmit = (e) => {
      e.preventDefault();
      const pickedEnvId = document.getElementById('ee-env').value;
      const isOut = pickedEnvId === OUT_OF_ENVELOPE_ID;
      const newEnv = isOut ? null : state.envelopes.find((x) => x.id === pickedEnvId);
      const amount = roundDT(document.getElementById('ee-amt').value);
      if ((!isOut && !newEnv) || amount <= 0) return;
      exp.envelopeId = isOut ? OUT_OF_ENVELOPE_ID : newEnv.id;
      exp.category = isOut ? 'Hors enveloppe' : newEnv.name;
      exp.person = document.getElementById('ee-person').value || 'Famille';
      exp.description = document.getElementById('ee-desc').value.trim();
      exp.amount = amount;
      exp.dateTime = document.getElementById('ee-dt').value.trim() || exp.dateTime;
      exp.note = document.getElementById('ee-note').value.trim();
      exp.tag = selectedTag;
      saveState();
      closeModal();
      render();
      showToast('Dépense mise à jour');
    };
  }

  function openProfileModal() {
    const members = getFamilyMembers();
    openModal(
      'Profil & Membres de la famille',
      `
        <form class="form-stack" id="f-profile-quick" style="margin-bottom:14px">
          <div class="field">
            <label for="pq-name">Votre prénom (Bonjour ...)</label>
            <input id="pq-name" type="text" value="${esc(state.profile.name)}" required />
          </div>
          <div class="field">
            <label for="pq-tagline">Phrase d’accueil</label>
            <input id="pq-tagline" type="text" value="${esc(state.profile.tagline || '')}" placeholder="Ensemble vers une vie équilibrée" />
          </div>
          <button class="btn-gold" type="submit">Enregistrer mon nom</button>
        </form>
        <div class="section-head" style="margin-bottom:6px">
          <h3 class="section-title" style="margin:0;font-size:14px">Membres de la famille</h3>
          <button class="chip-btn" id="pq-add-member" type="button">+ Ajouter</button>
        </div>
        <div class="list-stack">
          ${members
            .map((m) => `
              <div class="list-item" style="justify-content:space-between;gap:8px">
                <div class="row-title" style="font-size:13.5px">${esc(m)}</div>
                <div style="display:flex;gap:6px">
                  ${m !== 'Famille' ? `<button class="chip-btn" data-pq-rename="${esc(m)}" type="button">Renommer</button>` : '<span class="muted-line">Défaut</span>'}
                  ${m !== 'Famille' ? `<button class="btn-danger" style="padding:4px 8px;font-size:11px" data-pq-del="${esc(m)}" type="button">Suppr.</button>` : ''}
                </div>
              </div>
            `)
            .join('')}
        </div>
      `
    );
    document.getElementById('f-profile-quick').onsubmit = (ev) => {
      ev.preventDefault();
      state.profile.name = document.getElementById('pq-name').value.trim() || 'Walid';
      state.profile.tagline = document.getElementById('pq-tagline').value.trim() || 'Ensemble vers une vie équilibrée';
      saveState();
      closeModal();
      render();
      showToast('Profil mis à jour');
    };
    document.getElementById('pq-add-member').onclick = () => openAddMemberModal(openProfileModal);
    modalBody.querySelectorAll('[data-pq-rename]').forEach((btn) => {
      btn.onclick = () => openRenameMemberModal(btn.getAttribute('data-pq-rename'), openProfileModal);
    });
    modalBody.querySelectorAll('[data-pq-del]').forEach((btn) => {
      btn.onclick = () => deleteMemberWithConfirm(btn.getAttribute('data-pq-del'), openProfileModal);
    });
  }

  function openAddMemberModal(onDone) {
    openModal(
      'Ajouter un membre',
      `
        <form class="form-stack" id="f-add-member">
          <div class="field">
            <label for="am-name">Prénom ou nom du membre</label>
            <input id="am-name" type="text" placeholder="Ex: Youssef, Maman..." required />
          </div>
          <button class="btn-gold" type="submit">Ajouter à la famille</button>
        </form>
      `
    );
    document.getElementById('f-add-member').onsubmit = (ev) => {
      ev.preventDefault();
      const name = document.getElementById('am-name').value.trim();
      if (!name) return;
      const list = getFamilyMembers();
      if (list.some((m) => m.toLowerCase() === name.toLowerCase())) {
        showToast('Ce nom existe déjà.');
        return;
      }
      state.members = [...list, name];
      saveState();
      closeModal();
      render();
      showToast(`${name} ajouté à la famille`);
      if (typeof onDone === 'function') onDone();
    };
  }

  function openRenameMemberModal(oldName, onDone) {
    if (!oldName || oldName === 'Famille') return;
    openModal(
      `Renommer — ${oldName}`,
      `
        <form class="form-stack" id="f-ren-member">
          <div class="field">
            <label for="rm-name">Nouveau nom</label>
            <input id="rm-name" type="text" value="${esc(oldName)}" required />
          </div>
          <button class="btn-gold" type="submit">Enregistrer</button>
        </form>
      `
    );
    document.getElementById('f-ren-member').onsubmit = (ev) => {
      ev.preventDefault();
      const nextName = document.getElementById('rm-name').value.trim();
      if (!nextName) return;
      const list = getFamilyMembers();
      if (nextName !== oldName && list.some((m) => m.toLowerCase() === nextName.toLowerCase())) {
        showToast('Ce nom existe déjà.');
        return;
      }
      state.members = list.map((m) => (m === oldName ? nextName : m));
      state.expenses.forEach((e) => {
        if (e.person === oldName) e.person = nextName;
      });
      if (finPersonFilter === oldName) finPersonFilter = nextName;
      saveState();
      closeModal();
      render();
      showToast(`"${oldName}" renommé en "${nextName}"`);
      if (typeof onDone === 'function') onDone();
    };
  }

  function deleteMemberWithConfirm(name, onDone) {
    if (!name || name === 'Famille') return;
    openConfirmModal(
      `Supprimer « ${name} » ?`,
      'Les dépenses déjà enregistrées sous ce nom seront rattachées à « Famille ».',
      () => {
        state.members = getFamilyMembers().filter((m) => m !== name);
        state.expenses.forEach((e) => {
          if (e.person === name) e.person = 'Famille';
        });
        if (finPersonFilter === name) finPersonFilter = 'Tous';
        saveState();
        render();
        showToast(`${name} supprimé`);
        if (typeof onDone === 'function') onDone();
      }
    );
  }

  function openAddExpenseModal(defaultEnvId) {
    let selectedTag = 'Nécessaire';
    const envOpts =
      state.envelopes.map((e) => `<option value="${esc(e.id)}" ${e.id === defaultEnvId ? 'selected' : ''}>${esc(e.name)} (reste ${money(getEnvelopeStats(e).remaining)})</option>`).join('') +
      `<option value="${OUT_OF_ENVELOPE_ID}" ${defaultEnvId === OUT_OF_ENVELOPE_ID ? 'selected' : ''}>Hors enveloppe (dispo ${money(getUnallocatedAvailable())})</option>`;
    const personOpts = getFamilyMembers().map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    const zoneOpts = STOCK_ZONES.filter((z) => z !== 'Toutes').map((z) => `<option value="${esc(z)}" ${z === 'Placard' ? 'selected' : ''}>${esc(z)}</option>`).join('');
    openModal(
      defaultEnvId === OUT_OF_ENVELOPE_ID ? 'Dépense hors enveloppe' : 'Nouvelle Dépense',
      `
        <form class="form-stack" id="f-exp">
          <div class="form-row">
            <div class="field"><label for="ex-env">Enveloppe</label><select id="ex-env" required>${envOpts}</select></div>
            <div class="field"><label for="ex-person">Membre</label><select id="ex-person">${personOpts}</select></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="ex-desc">Description</label><input id="ex-desc" type="text" placeholder="Ex: Courses" required /></div>
            <div class="field"><label for="ex-amt">Montant (${esc(state.profile.currency)})</label><input id="ex-amt" type="number" min="0.01" step="0.01" required /></div>
          </div>
          <div class="quick-amounts">
            ${[5, 10, 20, 50].map((v) => `<button class="quick-amt-btn" type="button" data-quick-amt="${v}">${v} ${esc(state.profile.currency)}</button>`).join('')}
          </div>
          <div class="field"><label for="ex-note">Note facultative</label><input id="ex-note" type="text" placeholder="Détail..." /></div>
          <div class="field">
            <label>Étiquette</label>
            <div class="tag-selector">
              ${EXPENSE_TAGS.map((t) => `<button type="button" class="tag-opt ${t === selectedTag ? 'selected' : ''}" data-pick-tag="${esc(t)}">${esc(t)}</button>`).join('')}
            </div>
          </div>
          <label class="checkbox-line">
            <input id="ex-add-stock" type="checkbox" />
            <span>Ajouter aussi un produit au stock maison (déduit 1 fois)</span>
          </label>
          <div id="ex-stock-fields" hidden class="form-stack">
            <div class="form-row">
              <div class="field"><label for="ex-st-name">Produit</label><input id="ex-st-name" type="text" placeholder="Lait" /></div>
              <div class="field"><label for="ex-st-qty">Quantité</label><input id="ex-st-qty" type="number" min="1" value="1" /></div>
            </div>
            <div class="field"><label for="ex-st-zone">Zone de stockage</label><select id="ex-st-zone">${zoneOpts}</select></div>
          </div>
          <button class="btn-gold" type="submit">Enregistrer la dépense</button>
        </form>
      `
    );

    const chk = document.getElementById('ex-add-stock');
    const stBox = document.getElementById('ex-stock-fields');
    chk.onchange = () => { stBox.hidden = !chk.checked; };

    modalBody.querySelectorAll('[data-quick-amt]').forEach((btn) => {
      btn.onclick = () => {
        document.getElementById('ex-amt').value = btn.getAttribute('data-quick-amt');
      };
    });

    modalBody.querySelectorAll('[data-pick-tag]').forEach((btn) => {
      btn.onclick = () => {
        selectedTag = btn.getAttribute('data-pick-tag');
        modalBody.querySelectorAll('[data-pick-tag]').forEach((x) => x.classList.toggle('selected', x === btn));
      };
    });

    document.getElementById('f-exp').onsubmit = (e) => {
      e.preventDefault();
      const envId = document.getElementById('ex-env').value;
      const isOut = envId === OUT_OF_ENVELOPE_ID;
      const env = isOut ? null : state.envelopes.find((x) => x.id === envId);
      const targetName = isOut ? 'Hors enveloppe' : env?.name;
      const description = document.getElementById('ex-desc').value.trim();
      const amount = roundDT(document.getElementById('ex-amt').value);
      const person = document.getElementById('ex-person').value || 'Famille';
      const note = document.getElementById('ex-note').value.trim();
      if ((!isOut && !env) || !description || amount <= 0) return;

      const now = new Date();
      state.expenses.unshift({
        id: uid('exp'),
        envelopeId: isOut ? OUT_OF_ENVELOPE_ID : env.id,
        description,
        amount,
        dateTime: `${todayISO()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        monthKey: state.activeMonth,
        category: targetName,
        person,
        note,
        tag: selectedTag,
      });

      if (chk.checked) {
        const sName = document.getElementById('ex-st-name').value.trim() || description;
        const sQty = Math.max(1, Number(document.getElementById('ex-st-qty').value) || 1);
        const sZone = document.getElementById('ex-st-zone').value || 'Placard';
        const unitPrice = roundDT(amount / sQty);
        const existing = state.stockItems.find((i) => !i.isMajorPurchase && i.name.toLowerCase() === sName.toLowerCase());
        if (existing) {
          existing.qty += sQty;
          existing.purchasedAt = todayISO();
          existing.zone = sZone;
          existing.priceHistory = existing.priceHistory || [];
          if (unitPrice > 0 && unitPrice !== existing.price) existing.priceHistory.unshift({ date: todayISO(), price: unitPrice });
          existing.history.unshift({ date: todayISO(), type: 'Entrée', delta: sQty, note: `Achat (${targetName})` });
        } else {
          state.stockItems.push({
            id: uid('st'),
            name: sName,
            qty: sQty,
            unit: 'unités',
            zone: sZone,
            price: unitPrice,
            category: 'Alimentation',
            purchasedAt: todayISO(),
            expiryDate: '',
            minThreshold: 1,
            isMajorPurchase: false,
            icon: 'can',
            priceHistory: unitPrice > 0 ? [{ date: todayISO(), price: unitPrice }] : [],
            history: [{ date: todayISO(), type: 'Entrée', delta: sQty, note: `Achat (${targetName})` }],
          });
        }
      }

      saveState();
      closeModal();
      render();
      showToast(
        isOut
          ? `-${money(amount)} déduit de l’argent disponible réel${chk.checked ? ' + stock mis à jour' : ''}`
          : `-${money(amount)} déduit de ${targetName}${chk.checked ? ' + stock mis à jour' : ''}`
      );
    };
  }

  function openTransferModal(fromEnvId) {
    const fromEnv = state.envelopes.find((e) => e.id === fromEnvId);
    if (!fromEnv) return;
    const maxAmt = Math.max(0, getEnvelopeStats(fromEnv).remaining);
    if (maxAmt <= 0) {
      openModal(
        `Transférer depuis ${fromEnv.name}`,
        `<div class="note-box">Aucun solde restant transférable dans « ${esc(fromEnv.name)} ».</div><button class="btn-gold" id="tr-empty-ok" type="button" style="width:100%">Compris</button>`
      );
      document.getElementById('tr-empty-ok').onclick = closeModal;
      return;
    }
    const destOpts = [
      `<option value="hors:${OUT_OF_ENVELOPE_ID}">Hors enveloppe (Argent disponible réel)</option>`,
      ...state.envelopes.filter((e) => e.id !== fromEnvId).map((e) => `<option value="env:${esc(e.id)}">Enveloppe · ${esc(e.name)}</option>`),
      ...state.savingsSpaces.map((s) => `<option value="sav:${esc(s.id)}">Épargne · ${esc(s.name)}</option>`),
    ].join('');

    openModal(
      `Transférer depuis ${fromEnv.name}`,
      `
        <form class="form-stack" id="f-tr">
          <div class="muted-line tabular">Solde restant transférable : ${money(maxAmt)}</div>
          <div class="field"><label for="tr-dest">Destination</label><select id="tr-dest">${destOpts}</select></div>
          <div class="field"><label for="tr-amt">Montant (${esc(state.profile.currency)})</label><input id="tr-amt" type="number" min="0.01" step="0.01" max="${maxAmt}" value="${roundDT(Math.min(50, maxAmt))}" required /></div>
          <button class="btn-gold" type="submit">Confirmer le transfert</button>
        </form>
      `
    );

    document.getElementById('f-tr').onsubmit = (e) => {
      e.preventDefault();
      const amt = roundDT(document.getElementById('tr-amt').value);
      const [kind, destId] = document.getElementById('tr-dest').value.split(':');
      if (amt <= 0 || amt > maxAmt) {
        showToast('Montant supérieur au solde disponible.');
        return;
      }
      fromEnv.allocatedByMonth = fromEnv.allocatedByMonth || {};
      fromEnv.allocatedByMonth[state.activeMonth] = roundDT((fromEnv.allocatedByMonth[state.activeMonth] || 0) - amt);
      let toastMsg = `Transfert de ${money(amt)} effectué`;
      if (kind === 'hors') {
        toastMsg = `${money(amt)} transféré vers hors enveloppe (disponible réel)`;
      } else if (kind === 'env') {
        const dest = state.envelopes.find((x) => x.id === destId);
        if (dest) {
          dest.allocatedByMonth = dest.allocatedByMonth || {};
          dest.allocatedByMonth[state.activeMonth] = roundDT((dest.allocatedByMonth[state.activeMonth] || 0) + amt);
          toastMsg = `${money(amt)} transféré vers ${dest.name}`;
        }
      } else {
        const sav = state.savingsSpaces.find((x) => x.id === destId);
        if (sav) {
          sav.balance = roundDT(sav.balance + amt);
          sav.history.unshift({ id: uid('sh'), date: todayISO(), delta: amt, note: `Transfert depuis ${fromEnv.name}` });
          toastMsg = `${money(amt)} transféré vers ${sav.name}`;
        }
      }
      state.transfers.unshift({ id: uid('tr'), fromId: fromEnvId, toType: kind, toId: destId, amount: amt, monthKey: state.activeMonth, date: todayISO() });
      saveState();
      closeModal();
      render();
      showToast(toastMsg);
    };
  }

  function openRolloverModal() {
    const nextMk = shiftMonth(state.activeMonth, 1);
    const positiveEnvs = state.envelopes
      .map((env) => ({ env, rem: Math.max(0, getEnvelopeStats(env, state.activeMonth).remaining) }))
      .filter((x) => x.rem > 0);

    const rows = positiveEnvs
      .map(({ env, rem }) => {
        const destOpts = [
          `<option value="carry">Conserver & reporter</option>`,
          ...state.envelopes.filter((e) => e.id !== env.id).map((e) => `<option value="env:${esc(e.id)}">→ Enveloppe ${esc(e.name)}</option>`),
          ...state.savingsSpaces.map((s) => `<option value="sav:${esc(s.id)}">→ Épargne ${esc(s.name)}</option>`),
        ].join('');
        return `
          <div class="card card-pad" style="padding:10px 12px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <div class="row-title" style="font-size:13.5px">${esc(env.name)}</div>
              <strong class="tabular" style="color:#ffe58f">${money(rem)}</strong>
            </div>
            <select data-roll-choice="${esc(env.id)}" style="width:100%;min-height:38px;border-radius:10px;background:#0a1533;border:1px solid rgba(164,198,255,0.28);color:#fff;padding:0 10px;font-size:12.5px">
              ${destOpts}
            </select>
          </div>
        `;
      })
      .join('');

    openModal(
      'Clôturer & Reporter les soldes',
      `
        <div class="note-box">Aucun solde restant ne sera supprimé. Choisis la destination de chaque solde positif avant de passer à <strong>${esc(formatMonthLabel(nextMk))}</strong>.</div>
        <div class="stack-list">${rows || '<div class="empty-state">Aucun solde positif à reporter.</div>'}</div>
        <div class="btn-row">
          <button class="btn-ghost" id="rl-cancel" type="button">Annuler</button>
          <button class="btn-gold" id="rl-go" type="button">Valider & Passer</button>
        </div>
      `
    );

    document.getElementById('rl-cancel').onclick = closeModal;
    document.getElementById('rl-go').onclick = () => {
      state.envelopes.forEach((env) => {
        env.carryoverByMonth = env.carryoverByMonth || {};
        env.allocatedByMonth = env.allocatedByMonth || {};
        if (env.allocatedByMonth[nextMk] === undefined) env.allocatedByMonth[nextMk] = env.budget;
      });
      positiveEnvs.forEach(({ env, rem }) => {
        const sel = modalBody.querySelector(`[data-roll-choice="${env.id}"]`);
        const choice = sel ? sel.value : 'carry';
        if (choice === 'carry') {
          env.carryoverByMonth[nextMk] = roundDT((env.carryoverByMonth[nextMk] || 0) + rem);
        } else if (choice.startsWith('env:')) {
          const dest = state.envelopes.find((x) => x.id === choice.slice(4));
          if (dest) dest.carryoverByMonth[nextMk] = roundDT((dest.carryoverByMonth[nextMk] || 0) + rem);
        } else if (choice.startsWith('sav:')) {
          const sav = state.savingsSpaces.find((x) => x.id === choice.slice(4));
          if (sav) {
            sav.balance = roundDT(sav.balance + rem);
            sav.history.unshift({ id: uid('sh'), date: todayISO(), delta: rem, note: `Reliquat ${env.name} (${state.activeMonth})` });
          }
        }
      });
      state.activeMonth = nextMk;
      saveState();
      closeModal();
      render();
      showToast(`Soldes traités · Mois actif : ${formatMonthLabel(nextMk)}`);
    };
  }

  function openAddEnvelopeModal() {
    openModal(
      'Nouvelle Enveloppe',
      `
        <form class="form-stack" id="f-nenv">
          <div class="field"><label for="ne-name">Nom</label><input id="ne-name" type="text" placeholder="Transport, Enfants..." required /></div>
          <div class="form-row">
            <div class="field"><label for="ne-bud">Budget prévu</label><input id="ne-bud" type="number" min="1" value="200" required /></div>
            <div class="field"><label for="ne-icon">Icône</label><select id="ne-icon"><option value="basket">Courses</option><option value="car">Voiture</option><option value="family">Famille</option><option value="home">Maison</option><option value="gamepad">Loisirs</option><option value="heart">Santé</option></select></div>
          </div>
          <button class="btn-gold" type="submit">Créer l’enveloppe</button>
        </form>
      `
    );
    document.getElementById('f-nenv').onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('ne-name').value.trim();
      const budget = roundDT(document.getElementById('ne-bud').value);
      const icon = document.getElementById('ne-icon').value;
      if (!name || budget <= 0) return;
      state.envelopes.push({
        id: uid('env'),
        name,
        icon,
        budget,
        color: '#67e8f9',
        carryoverByMonth: { [state.activeMonth]: 0 },
        allocatedByMonth: { [state.activeMonth]: budget },
      });
      saveState();
      closeModal();
      render();
      showToast(`Enveloppe "${name}" créée`);
    };
  }

  function openAddIncomeModal() {
    openModal(
      'Ajouter un Revenu réel',
      `
        <form class="form-stack" id="f-inc">
          <div class="field"><label for="in-src">Origine</label><input id="in-src" type="text" placeholder="Salaire, Prime, Freelance..." required /></div>
          <div class="form-row">
            <div class="field"><label for="in-amt">Montant (${esc(state.profile.currency)})</label><input id="in-amt" type="number" min="0.1" step="0.1" required /></div>
            <div class="field"><label for="in-date">Date</label><input id="in-date" type="date" value="${todayISO()}" required /></div>
          </div>
          <div class="field"><label for="in-note">Note</label><input id="in-note" type="text" placeholder="Facultatif" /></div>
          <button class="btn-gold" type="submit">Enregistrer</button>
        </form>
      `
    );
    document.getElementById('f-inc').onsubmit = (e) => {
      e.preventDefault();
      const amount = roundDT(document.getElementById('in-amt').value);
      const source = document.getElementById('in-src').value.trim();
      if (!source || amount <= 0) return;
      state.incomes.unshift({ id: uid('inc'), source, amount, date: document.getElementById('in-date').value, monthKey: state.activeMonth, note: document.getElementById('in-note').value.trim() });
      saveState();
      closeModal();
      render();
      showToast(`+${money(amount)} ajouté aux revenus`);
    };
  }

  function openBillModal(billId) {
    const b = state.bills.find((x) => x.id === billId);
    if (!b) return;
    const rem = Math.max(0, roundDT(b.amount - (b.provisioned || 0)));
    const histHtml = (b.paidHistory || []).slice(0, 8)
      .map(
        (p) => `
          <div class="list-item">
            <span class="muted-line">${esc(p.date)}</span>
            <span class="muted-line tabular">Provision ${money(p.fromProvision || 0)} · Libre ${money(p.fromCash || 0)}</span>
          </div>
        `
      )
      .join('');

    openModal(
      b.name,
      `
        <div class="note-box">Montant : <strong>${money(b.amount)}</strong> (${esc(b.frequency)}) · Échéance : <strong>${esc(b.dueDate)}</strong><br/>Provisionné : <strong>${money(b.provisioned || 0)}</strong> · Reste réel à déduire : <strong>${money(rem)}</strong>.</div>
        <form class="form-stack" id="f-bill-prov" style="margin-bottom:10px">
          <div class="field"><label for="bp-amt">Ajouter à la provision</label><input id="bp-amt" type="number" min="1" step="0.1" value="${getBillMonthlyProvision(b)}" required /></div>
          <button class="btn-ghost" type="submit">Provisionner</button>
        </form>
        <div class="btn-row" style="margin-bottom:12px">
          <button class="btn-ghost" id="bl-edit" type="button">Modifier</button>
          <button class="btn-gold" id="bl-pay" type="button">Payer la facture</button>
        </div>
        ${histHtml ? `<div class="row-title" style="font-size:12.5px;margin-bottom:6px">Historique des paiements (${b.paidHistory.length})</div><div class="stack-list" style="margin-bottom:10px">${histHtml}</div>` : ''}
        <button class="btn-danger" id="bl-del" style="width:100%" type="button">Supprimer la facture</button>
      `
    );

    document.getElementById('f-bill-prov').onsubmit = (e) => {
      e.preventDefault();
      const amt = roundDT(document.getElementById('bp-amt').value);
      if (amt <= 0) return;
      b.provisioned = roundDT((b.provisioned || 0) + amt);
      state.billsDirectPaidByMonth[state.activeMonth] = roundDT((state.billsDirectPaidByMonth[state.activeMonth] || 0) + amt);
      saveState();
      closeModal();
      render();
      showToast(`+${money(amt)} provisionné pour ${b.name}`);
    };
    document.getElementById('bl-pay').onclick = () => {
      const nextDue = advanceDueDate(b.dueDate, b.frequency);
      openConfirmModal(
        'Payer cette facture ?',
        `Seuls ${money(rem)} seront déduits du solde libre (les ${money(b.provisioned || 0)} déjà provisionnés ne seront pas redéduits). Prochaine échéance : ${nextDue}.`,
        () => {
          const fromProv = Math.min(b.amount, b.provisioned || 0);
          const fromCash = Math.max(0, roundDT(b.amount - fromProv));
          b.paidHistory = b.paidHistory || [];
          b.paidHistory.unshift({ id: uid('bp'), date: todayISO(), fromProvision: fromProv, fromCash });
          b.provisioned = Math.max(0, roundDT((b.provisioned || 0) - fromProv));
          b.dueDate = nextDue;
          state.billsDirectPaidByMonth[state.activeMonth] = roundDT((state.billsDirectPaidByMonth[state.activeMonth] || 0) + fromCash);
          saveState();
          render();
          showToast(`${b.name} payée · Prochaine échéance : ${nextDue}`);
        }
      );
    };
    document.getElementById('bl-edit').onclick = () => {
      openModal(
        `Modifier — ${b.name}`,
        `
          <form class="form-stack" id="f-ebill">
            <div class="field"><label for="eb-name">Nom</label><input id="eb-name" type="text" value="${esc(b.name)}" required /></div>
            <div class="form-row">
              <div class="field"><label for="eb-amt">Montant</label><input id="eb-amt" type="number" min="0.1" step="0.1" value="${b.amount}" required /></div>
              <div class="field"><label for="eb-freq">Fréquence</label><select id="eb-freq"><option value="mensuel" ${b.frequency === 'mensuel' ? 'selected' : ''}>Mensuel</option><option value="trimestriel" ${b.frequency === 'trimestriel' ? 'selected' : ''}>Trimestriel</option><option value="semestriel" ${b.frequency === 'semestriel' ? 'selected' : ''}>Semestriel</option><option value="annuel" ${b.frequency === 'annuel' ? 'selected' : ''}>Annuel</option></select></div>
            </div>
            <div class="field"><label for="eb-due">Échéance</label><input id="eb-due" type="date" value="${esc(b.dueDate)}" required /></div>
            <button class="btn-gold" type="submit">Enregistrer</button>
          </form>
        `
      );
      document.getElementById('f-ebill').onsubmit = (ev) => {
        ev.preventDefault();
        b.name = document.getElementById('eb-name').value.trim();
        b.amount = roundDT(document.getElementById('eb-amt').value);
        b.frequency = document.getElementById('eb-freq').value;
        b.dueDate = document.getElementById('eb-due').value;
        saveState();
        closeModal();
        render();
        showToast('Facture mise à jour');
      };
    };
    document.getElementById('bl-del').onclick = () => {
      openConfirmModal('Supprimer la facture ?', `Supprimer définitivement « ${b.name} » ?`, () => {
        state.bills = state.bills.filter((x) => x.id !== b.id);
        saveState();
        render();
        showToast('Facture supprimée');
      });
    };
  }

  function openAddBillModal() {
    openModal(
      'Nouvelle facture / abonnement',
      `
        <form class="form-stack" id="f-nbill">
          <div class="field"><label for="nb-name">Nom</label><input id="nb-name" type="text" placeholder="Eau, Internet, Assurance..." required /></div>
          <div class="form-row">
            <div class="field"><label for="nb-amt">Montant</label><input id="nb-amt" type="number" min="1" step="0.1" required /></div>
            <div class="field"><label for="nb-freq">Fréquence</label><select id="nb-freq"><option value="mensuel">Mensuel</option><option value="trimestriel">Trimestriel</option><option value="semestriel">Semestriel</option><option value="annuel">Annuel</option></select></div>
          </div>
          <div class="field"><label for="nb-due">Date d’échéance</label><input id="nb-due" type="date" value="${todayISO()}" required /></div>
          <button class="btn-gold" type="submit">Ajouter</button>
        </form>
      `
    );
    document.getElementById('f-nbill').onsubmit = (e) => {
      e.preventDefault();
      state.bills.push({
        id: uid('bill'),
        name: document.getElementById('nb-name').value.trim(),
        amount: roundDT(document.getElementById('nb-amt').value),
        frequency: document.getElementById('nb-freq').value,
        dueDate: document.getElementById('nb-due').value,
        provisioned: 0,
        paidHistory: [],
      });
      saveState();
      closeModal();
      render();
      showToast('Facture ajoutée');
    };
  }

  function openSavingModal(savId) {
    const sp = state.savingsSpaces.find((x) => x.id === savId);
    if (!sp) return;
    const histHtml = (sp.history || []).slice(0, 10)
      .map(
        (h) => `
          <div class="list-item">
            <div style="min-width:0;flex:1">
              <div class="row-title" style="font-size:12.5px">${esc(h.note || 'Mouvement')}</div>
              <div class="muted-line">${esc(h.date)}</div>
            </div>
            <strong class="tabular" style="color:${h.delta >= 0 ? '#5ef0ad' : '#ff9bb0'}">${h.delta >= 0 ? '+' : ''}${money(h.delta)}</strong>
          </div>
        `
      )
      .join('');

    openModal(
      sp.name,
      `
        <div class="note-box">${sp.type === 'protected' ? 'Réserve protégée : exclue du budget disponible.' : 'Espace suivi dans ton épargne réelle.'} Solde actuel : <strong>${money(sp.balance)}</strong>.</div>
        <form class="form-stack" id="f-sav-move" style="margin-bottom:10px">
          <div class="form-row">
            <div class="field"><label for="sv-amt">Montant</label><input id="sv-amt" type="number" min="0.5" step="0.5" value="100" required /></div>
            <div class="field"><label for="sv-tar">Objectif</label><input id="sv-tar" type="number" min="1" value="${sp.target}" required /></div>
          </div>
          <label class="checkbox-line">
            <input id="sv-deduct-cash" type="checkbox" />
            <span>Déduire aussi du solde disponible du mois (${money(getUnallocatedAvailable())})</span>
          </label>
          <div class="btn-row">
            <button class="btn-danger" id="sv-with" type="button">Retirer</button>
            <button class="btn-gold" type="submit">Ajouter +</button>
          </div>
        </form>
        <div class="btn-row" style="margin-bottom:12px">
          <button class="btn-ghost" id="sv-edit" type="button">Modifier l’espace</button>
          <button class="btn-danger" id="sv-del" type="button">Supprimer</button>
        </div>
        ${histHtml ? `<div class="row-title" style="font-size:12.5px;margin-bottom:6px">Historique (${sp.history.length})</div><div class="stack-list">${histHtml}</div>` : '<div class="empty-state">Aucun mouvement enregistré.</div>'}
      `
    );

    document.getElementById('f-sav-move').onsubmit = (e) => {
      e.preventDefault();
      const amt = roundDT(document.getElementById('sv-amt').value);
      const deductCash = document.getElementById('sv-deduct-cash').checked;
      sp.target = roundDT(document.getElementById('sv-tar').value);
      sp.balance = roundDT(sp.balance + amt);
      sp.history = sp.history || [];
      sp.history.unshift({ id: uid('sh'), date: todayISO(), delta: amt, note: deductCash ? 'Versement (depuis disponible)' : 'Versement' });
      if (deductCash) {
        state.savingsDirectByMonth = state.savingsDirectByMonth || {};
        state.savingsDirectByMonth[state.activeMonth] = roundDT((state.savingsDirectByMonth[state.activeMonth] || 0) + amt);
      }
      saveState();
      closeModal();
      render();
      showToast(`+${money(amt)} versé sur ${sp.name}`);
    };
    document.getElementById('sv-with').onclick = () => {
      const amt = roundDT(document.getElementById('sv-amt').value);
      if (amt <= 0 || amt > sp.balance) {
        showToast('Montant supérieur au solde.');
        return;
      }
      openConfirmModal('Confirmer le retrait ?', `Retirer ${money(amt)} de « ${sp.name} » ?`, () => {
        sp.balance = roundDT(sp.balance - amt);
        sp.history = sp.history || [];
        sp.history.unshift({ id: uid('sh'), date: todayISO(), delta: -amt, note: 'Retrait confirmé' });
        saveState();
        render();
        showToast(`-${money(amt)} retiré`);
      });
    };
    document.getElementById('sv-edit').onclick = () => {
      openModal(
        `Modifier — ${sp.name}`,
        `
          <form class="form-stack" id="f-esav">
            <div class="field"><label for="esv-name">Nom</label><input id="esv-name" type="text" value="${esc(sp.name)}" required /></div>
            <div class="form-row">
              <div class="field"><label for="esv-type">Type</label><select id="esv-type"><option value="general" ${sp.type === 'general' ? 'selected' : ''}>Épargne générale</option><option value="objective" ${sp.type === 'objective' ? 'selected' : ''}>Objectif</option><option value="emergency" ${sp.type === 'emergency' ? 'selected' : ''}>Urgence</option><option value="protected" ${sp.type === 'protected' ? 'selected' : ''}>Réserve protégée</option></select></div>
              <div class="field"><label for="esv-tar">Objectif</label><input id="esv-tar" type="number" min="1" value="${sp.target}" required /></div>
            </div>
            <button class="btn-gold" type="submit">Enregistrer</button>
          </form>
        `
      );
      document.getElementById('f-esav').onsubmit = (ev) => {
        ev.preventDefault();
        sp.name = document.getElementById('esv-name').value.trim();
        sp.type = document.getElementById('esv-type').value;
        sp.target = roundDT(document.getElementById('esv-tar').value);
        saveState();
        closeModal();
        render();
        showToast('Espace d’épargne mis à jour');
      };
    };
    document.getElementById('sv-del').onclick = () => {
      openConfirmModal('Supprimer cet espace ?', `Supprimer définitivement « ${sp.name} » (${money(sp.balance)}) ?`, () => {
        state.savingsSpaces = state.savingsSpaces.filter((x) => x.id !== sp.id);
        state.goals.forEach((g) => {
          if (g.linkedSavingId === sp.id) delete g.linkedSavingId;
        });
        saveState();
        render();
        showToast('Espace d’épargne supprimé');
      });
    };
  }

  function openDebtModal(debtId) {
    const d = state.debtsToPay.find((x) => x.id === debtId);
    if (!d) return;
    const paid = roundDT((d.payments || []).reduce((s, p) => s + p.amount, 0));
    const rem = Math.max(0, roundDT(d.initialAmount - paid));
    const histHtml = (d.payments || []).slice(0, 10)
      .map(
        (p) => `
          <div class="list-item">
            <div style="min-width:0;flex:1">
              <div class="row-title" style="font-size:12.5px">${esc(p.note || 'Remboursement')}</div>
              <div class="muted-line">${esc(p.date)}</div>
            </div>
            <strong class="tabular" style="color:#5ef0ad">${money(p.amount)}</strong>
          </div>
        `
      )
      .join('');

    openModal(
      d.counterparty,
      `
        <div class="muted-line tabular" style="margin-bottom:10px">Restant : <strong style="color:#ffd466">${money(rem)}</strong> / ${money(d.initialAmount)} · Échéance ${esc(d.dueDate)}</div>
        ${rem > 0 ? `
          <form class="form-stack" id="f-pay-debt" style="margin-bottom:10px">
            <div class="field"><label for="pd-amt">Enregistrer un paiement</label><input id="pd-amt" type="number" min="0.5" max="${rem}" step="0.1" value="${Math.min(100, rem)}" required /></div>
            <button class="btn-gold" type="submit">Confirmer le paiement</button>
          </form>
        ` : '<div class="note-box">Dette intégralement remboursée ✓</div>'}
        <div class="btn-row" style="margin-bottom:12px">
          <button class="btn-ghost" id="db-edit" type="button">Modifier</button>
          <button class="btn-danger" id="db-del" type="button">Supprimer</button>
        </div>
        ${histHtml ? `<div class="row-title" style="font-size:12.5px;margin-bottom:6px">Historique des paiements (${d.payments.length})</div><div class="stack-list">${histHtml}</div>` : '<div class="empty-state">Aucun paiement effectué.</div>'}
      `
    );

    const payForm = document.getElementById('f-pay-debt');
    if (payForm) {
      payForm.onsubmit = (e) => {
        e.preventDefault();
        const amt = roundDT(document.getElementById('pd-amt').value);
        if (amt <= 0 || amt > rem) return;
        d.payments = d.payments || [];
        d.payments.unshift({ id: uid('dp'), amount: amt, date: todayISO(), note: 'Remboursement' });
        state.debtPaidByMonth[state.activeMonth] = roundDT((state.debtPaidByMonth[state.activeMonth] || 0) + amt);
        saveState();
        closeModal();
        render();
        showToast(`Paiement de ${money(amt)} enregistré`);
      };
    }
    document.getElementById('db-edit').onclick = () => {
      openModal(
        `Modifier — ${d.counterparty}`,
        `
          <form class="form-stack" id="f-edebt">
            <div class="field"><label for="ed-cp">Personne ou organisme</label><input id="ed-cp" type="text" value="${esc(d.counterparty)}" required /></div>
            <div class="form-row">
              <div class="field"><label for="ed-amt">Montant initial</label><input id="ed-amt" type="number" min="1" step="0.1" value="${d.initialAmount}" required /></div>
              <div class="field"><label for="ed-due">Échéance</label><input id="ed-due" type="date" value="${esc(d.dueDate)}" required /></div>
            </div>
            <button class="btn-gold" type="submit">Enregistrer</button>
          </form>
        `
      );
      document.getElementById('f-edebt').onsubmit = (ev) => {
        ev.preventDefault();
        d.counterparty = document.getElementById('ed-cp').value.trim();
        d.initialAmount = roundDT(document.getElementById('ed-amt').value);
        d.dueDate = document.getElementById('ed-due').value;
        saveState();
        closeModal();
        render();
        showToast('Dette mise à jour');
      };
    };
    document.getElementById('db-del').onclick = () => {
      openConfirmModal('Supprimer cette dette ?', `Supprimer définitivement « ${d.counterparty} » ?`, () => {
        state.debtsToPay = state.debtsToPay.filter((x) => x.id !== d.id);
        saveState();
        render();
        showToast('Dette supprimée');
      });
    };
  }

  function openReceivableModal(recId) {
    const r = state.moneyToReceive.find((x) => x.id === recId);
    if (!r) return;
    const got = roundDT((r.receipts || []).reduce((s, x) => s + x.amount, 0));
    const rem = Math.max(0, roundDT(r.expectedAmount - got));
    const histHtml = (r.receipts || []).slice(0, 10)
      .map(
        (x) => `
          <div class="list-item">
            <span class="muted-line">${esc(x.date)} · Reçu</span>
            <strong class="tabular" style="color:#5ef0ad">+${money(x.amount)}</strong>
          </div>
        `
      )
      .join('');

    openModal(
      r.person,
      `
        <div class="note-box">En attente : <strong>${money(rem)}</strong> / ${money(r.expectedAmount)} · Date prévue : <strong>${esc(r.expectedDate)}</strong>.<br/>En confirmant la réception, la somme sera ajoutée comme revenu réel du mois.</div>
        ${rem > 0 ? `
          <form class="form-stack" id="f-rec-get" style="margin-bottom:10px">
            <div class="field"><label for="rg-amt">Montant réellement reçu</label><input id="rg-amt" type="number" min="0.5" max="${rem}" step="0.1" value="${rem}" required /></div>
            <button class="btn-gold" type="submit">Confirmer la réception</button>
          </form>
        ` : '<div class="note-box">Créance entièrement encaissée ✓</div>'}
        <div class="btn-row" style="margin-bottom:12px">
          <button class="btn-ghost" id="rc-edit" type="button">Modifier</button>
          <button class="btn-danger" id="rc-del" type="button">Supprimer</button>
        </div>
        ${histHtml ? `<div class="row-title" style="font-size:12.5px;margin-bottom:6px">Historique des encaissements (${r.receipts.length})</div><div class="stack-list">${histHtml}</div>` : '<div class="empty-state">Aucun encaissement reçu.</div>'}
      `
    );

    const recForm = document.getElementById('f-rec-get');
    if (recForm) {
      recForm.onsubmit = (e) => {
        e.preventDefault();
        const amt = roundDT(document.getElementById('rg-amt').value);
        if (amt <= 0 || amt > rem) return;
        const incId = uid('inc');
        state.incomes.unshift({ id: incId, source: `Reçu : ${r.person}`, amount: amt, date: todayISO(), monthKey: state.activeMonth, note: 'Créance encaissée' });
        r.receipts = r.receipts || [];
        r.receipts.unshift({ id: uid('rc'), amount: amt, date: todayISO(), incomeId: incId });
        saveState();
        closeModal();
        render();
        showToast(`+${money(amt)} reçu et ajouté aux revenus réels`);
      };
    }
    document.getElementById('rc-edit').onclick = () => {
      openModal(
        `Modifier — ${r.person}`,
        `
          <form class="form-stack" id="f-erec">
            <div class="field"><label for="er-p">Personne</label><input id="er-p" type="text" value="${esc(r.person)}" required /></div>
            <div class="form-row">
              <div class="field"><label for="er-amt">Montant attendu</label><input id="er-amt" type="number" min="1" step="0.1" value="${r.expectedAmount}" required /></div>
              <div class="field"><label for="er-dt">Date prévue</label><input id="er-dt" type="date" value="${esc(r.expectedDate)}" required /></div>
            </div>
            <button class="btn-gold" type="submit">Enregistrer</button>
          </form>
        `
      );
      document.getElementById('f-erec').onsubmit = (ev) => {
        ev.preventDefault();
        r.person = document.getElementById('er-p').value.trim();
        r.expectedAmount = roundDT(document.getElementById('er-amt').value);
        r.expectedDate = document.getElementById('er-dt').value;
        saveState();
        closeModal();
        render();
        showToast('Créance mise à jour');
      };
    };
    document.getElementById('rc-del').onclick = () => {
      openConfirmModal('Supprimer cette créance ?', `Supprimer définitivement « ${r.person} » ?`, () => {
        state.moneyToReceive = state.moneyToReceive.filter((x) => x.id !== r.id);
        saveState();
        render();
        showToast('Créance supprimée');
      });
    };
  }

  function openStockItemModal(id) {
    const it = state.stockItems.find((x) => x.id === id);
    if (!it) return;
    let qty = it.qty;
    const zoneOpts = STOCK_ZONES.filter((z) => z !== 'Toutes').map((z) => `<option value="${esc(z)}" ${(it.zone || 'Placard') === z ? 'selected' : ''}>${esc(z)}</option>`).join('');
    const catOpts = [...STOCK_CATS, 'Équipement'].map((c) => `<option value="${esc(c)}" ${it.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('');
    const movHistHtml = (it.history || []).slice(0, 8)
      .map(
        (h) => `
          <div class="list-item">
            <div style="min-width:0;flex:1">
              <div class="row-title" style="font-size:12.5px">${esc(h.type || 'Mouvement')}${h.note ? ` · ${esc(h.note)}` : ''}</div>
              <div class="muted-line">${esc(h.date)}</div>
            </div>
            <strong class="tabular" style="color:${Number(h.delta) >= 0 ? '#5ef0ad' : '#ff9bb0'}">${Number(h.delta) >= 0 ? '+' : ''}${h.delta}</strong>
          </div>
        `
      )
      .join('');
    const priceHistHtml = (it.priceHistory || []).slice(0, 5)
      .map((ph) => `<div class="list-item"><span class="muted-line">${esc(ph.date)}</span><strong class="tabular">${money(ph.price)}</strong></div>`)
      .join('');

    openModal(
      it.name,
      `
        <div style="text-align:center">
          <div style="display:flex;justify-content:center;margin-bottom:6px">${iconSvg(it.icon || 'can', 50)}</div>
          <div class="muted-line">${esc(it.category)} · ${esc(it.zone || 'Placard')} · Seuil ${it.minThreshold}</div>
          <div class="qty-stepper">
            <button class="qty-btn" id="q-m" type="button">−</button>
            <span class="qty-big tabular" id="q-v">${qty}</span>
            <button class="qty-btn" id="q-p" type="button">+</button>
          </div>
        </div>
        <div class="form-row" style="margin-bottom:8px">
          <div class="field"><label for="q-name">Nom</label><input id="q-name" type="text" value="${esc(it.name)}" /></div>
          <div class="field"><label for="q-unit">Unité</label><input id="q-unit" type="text" value="${esc(it.unit || 'unités')}" placeholder="unités, kg, L..." /></div>
        </div>
        <div class="form-row" style="margin-bottom:8px">
          <div class="field"><label for="q-zone">Zone</label><select id="q-zone">${zoneOpts}</select></div>
          <div class="field"><label for="q-cat">Catégorie</label><select id="q-cat">${catOpts}</select></div>
        </div>
        <div class="form-row" style="margin-bottom:8px">
          <div class="field"><label for="q-price">Prix unitaire</label><input id="q-price" type="number" min="0" step="0.05" value="${it.price}" /></div>
          <div class="field"><label for="q-thr">Seuil min</label><input id="q-thr" type="number" min="0" value="${it.minThreshold}" /></div>
        </div>
        <div class="field" style="margin-bottom:10px"><label for="q-exp">Expiration</label><input id="q-exp" type="date" value="${esc(it.expiryDate || '')}" /></div>
        ${movHistHtml ? `<div class="row-title" style="font-size:12.5px;margin-bottom:5px">Entrées / Sorties (${it.history.length})</div><div class="stack-list" style="margin-bottom:10px">${movHistHtml}</div>` : ''}
        ${priceHistHtml ? `<div class="row-title" style="font-size:12.5px;margin-bottom:5px">Historique des prix</div><div class="stack-list" style="margin-bottom:12px">${priceHistHtml}</div>` : ''}
        <div class="btn-row">
          <button class="btn-danger" id="q-del" type="button">Supprimer</button>
          <button class="btn-gold" id="q-save" type="button">Valider</button>
        </div>
      `
    );
    const vEl = document.getElementById('q-v');
    document.getElementById('q-m').onclick = () => { qty = Math.max(0, qty - 1); vEl.textContent = qty; };
    document.getElementById('q-p').onclick = () => { qty += 1; vEl.textContent = qty; };
    document.getElementById('q-save').onclick = () => {
      const delta = qty - it.qty;
      it.history = it.history || [];
      if (delta !== 0) it.history.unshift({ date: todayISO(), type: delta > 0 ? 'Entrée' : 'Sortie', delta, note: 'Ajustement manuel' });
      it.qty = qty;
      const newName = document.getElementById('q-name').value.trim();
      if (newName) it.name = newName;
      it.unit = document.getElementById('q-unit').value.trim() || 'unités';
      it.zone = document.getElementById('q-zone').value || 'Placard';
      it.category = document.getElementById('q-cat').value || it.category;
      it.minThreshold = Math.max(0, Number(document.getElementById('q-thr').value) || 0);
      const newPrice = roundDT(document.getElementById('q-price').value);
      if (newPrice >= 0 && newPrice !== it.price) {
        it.price = newPrice;
        it.priceHistory = it.priceHistory || [];
        if (newPrice > 0) it.priceHistory.unshift({ date: todayISO(), price: newPrice });
      }
      it.expiryDate = document.getElementById('q-exp').value || '';
      saveState();
      closeModal();
      render();
      showToast(`${it.name} mis à jour (${it.qty} ${it.unit})`);
    };
    document.getElementById('q-del').onclick = () => {
      openConfirmModal('Supprimer ce produit ?', `Retirer « ${it.name} » du stock ?`, () => {
        state.stockItems = state.stockItems.filter((x) => x.id !== id);
        saveState();
        render();
        showToast('Produit retiré');
      });
    };
  }

  function openAddStockModal() {
    const zoneOpts = STOCK_ZONES.filter((z) => z !== 'Toutes').map((z) => `<option value="${esc(z)}" ${z === 'Placard' ? 'selected' : ''}>${esc(z)}</option>`).join('');
    openModal(
      'Ajouter au Stock',
      `
        <form class="form-stack" id="f-nst">
          <div class="field"><label for="ns-name">Nom</label><input id="ns-name" type="text" placeholder="Pâtes, Sucre, Frigo..." required /></div>
          <div class="form-row">
            <div class="field"><label for="ns-qty">Quantité</label><input id="ns-qty" type="number" min="0" value="2" required /></div>
            <div class="field"><label for="ns-unit">Unité</label><input id="ns-unit" type="text" value="unités" placeholder="kg, L, boîtes..." /></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="ns-price">Prix unitaire</label><input id="ns-price" type="number" min="0" step="0.1" value="3" /></div>
            <div class="field"><label for="ns-thr">Seuil min</label><input id="ns-thr" type="number" min="0" value="1" /></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="ns-cat">Catégorie</label><select id="ns-cat">${STOCK_CATS.map((c) => `<option>${c}</option>`).join('')}<option>Équipement</option></select></div>
            <div class="field"><label for="ns-zone">Zone</label><select id="ns-zone">${zoneOpts}</select></div>
          </div>
          <div class="field"><label for="ns-exp">Date d’expiration (facultatif)</label><input id="ns-exp" type="date" /></div>
          <label class="checkbox-line"><input id="ns-major" type="checkbox" /><span>Achat important / équipement durable</span></label>
          <button class="btn-gold" type="submit">Enregistrer</button>
        </form>
      `
    );
    document.getElementById('f-nst').onsubmit = (e) => {
      e.preventDefault();
      const qty = Math.max(0, Number(document.getElementById('ns-qty').value));
      const price = roundDT(document.getElementById('ns-price').value);
      state.stockItems.push({
        id: uid('st'),
        name: document.getElementById('ns-name').value.trim(),
        qty,
        unit: document.getElementById('ns-unit').value.trim() || 'unités',
        zone: document.getElementById('ns-zone').value || 'Placard',
        price,
        category: document.getElementById('ns-cat').value,
        purchasedAt: todayISO(),
        expiryDate: document.getElementById('ns-exp').value || '',
        minThreshold: Number(document.getElementById('ns-thr').value) || 0,
        isMajorPurchase: document.getElementById('ns-major').checked,
        icon: document.getElementById('ns-major').checked ? 'monitor' : 'can',
        priceHistory: price > 0 ? [{ date: todayISO(), price }] : [],
        history: [{ date: todayISO(), type: 'Entrée', delta: qty, note: 'Ajout' }],
      });
      saveState();
      closeModal();
      render();
      showToast('Article ajouté au stock');
    };
  }

  function openQuickAddModal() {
    openModal(
      'Saisie express',
      `
        <div class="stack-list">
          <button class="row-card" id="qa-exp" type="button">
            <div class="row-main"><div class="row-title">Dépense express</div><div class="row-sub">Avec membre et raccourcis 5, 10, 20, 50 DT</div></div>
            <span class="chevron">${NAV_ICONS.chevronRight}</span>
          </button>
          <button class="row-card" id="qa-av" type="button">
            <div class="row-main"><div class="row-title">Dépense évitée</div><div class="row-sub">Économie potentielle (hors solde réel)</div></div>
            <span class="chevron">${NAV_ICONS.chevronRight}</span>
          </button>
          <button class="row-card" id="qa-st" type="button">
            <div class="row-main"><div class="row-title">Ajout stock rapide</div><div class="row-sub">Produit, zone, prix et date d’expiration</div></div>
            <span class="chevron">${NAV_ICONS.chevronRight}</span>
          </button>
        </div>
      `
    );
    document.getElementById('qa-exp').onclick = () => openAddExpenseModal();
    document.getElementById('qa-av').onclick = () => {
      const trigger = document.createElement('button');
      trigger.setAttribute('data-action', 'open-add-avoided');
      trigger.hidden = true;
      document.body.appendChild(trigger);
      trigger.click();
      trigger.remove();
    };
    document.getElementById('qa-st').onclick = () => openAddStockModal();
  }

  function renderPinLockOverlay() {
    const overlay = document.getElementById('pin-lock-overlay');
    if (!overlay) return;
    if (pinUnlocked || !state.settings?.pinHash) {
      overlay.hidden = true;
      overlay.innerHTML = '';
      return;
    }
    overlay.hidden = false;
    const dots = [0, 1, 2, 3].map((i) => `<span class="pin-dot ${i < pinBuffer.length ? 'filled' : ''}"></span>`).join('');
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
    overlay.innerHTML = `
      <div style="margin-bottom:8px">${iconSvg('shield', 56)}</div>
      <h2 class="page-title" style="margin-bottom:4px">Family Guard verrouillé</h2>
      <div class="muted-line">Entre ton code PIN à 4 chiffres</div>
      <div class="pin-dots">${dots}</div>
      <div class="pin-pad">
        ${keys
          .map((k) =>
            k === ''
              ? '<div></div>'
              : `<button class="pin-key" type="button" data-pin-key="${k}">${k}</button>`
          )
          .join('')}
      </div>
    `;
    overlay.querySelectorAll('[data-pin-key]').forEach((btn) => {
      btn.onclick = () => {
        const k = btn.getAttribute('data-pin-key');
        if (k === '⌫') {
          pinBuffer = pinBuffer.slice(0, -1);
          renderPinLockOverlay();
          return;
        }
        if (pinBuffer.length >= 4) return;
        pinBuffer += k;
        if (pinBuffer.length === 4) {
          if (hashPin(pinBuffer) === state.settings.pinHash) {
            pinUnlocked = true;
            pinBuffer = '';
            renderPinLockOverlay();
            showToast('Déverrouillé');
          } else {
            pinBuffer = '';
            showToast('Code PIN incorrect');
            renderPinLockOverlay();
          }
        } else {
          renderPinLockOverlay();
        }
      };
    });
  }

  function openGoalModal(goalId) {
    const g = state.goals.find((x) => x.id === goalId);
    if (!g) return;
    const savOpts = [
      `<option value="">Aucun (suivi manuel)</option>`,
      ...state.savingsSpaces.map((s) => `<option value="${esc(s.id)}" ${g.linkedSavingId === s.id ? 'selected' : ''}>Épargne · ${esc(s.name)} (${money(s.balance)})</option>`),
    ].join('');
    openModal(
      'Modifier l’objectif',
      `
        <form class="form-stack" id="f-eg">
          <div class="field"><label for="eg-t">Titre</label><input id="eg-t" type="text" value="${esc(g.title)}" required /></div>
          <div class="form-row">
            <div class="field"><label for="eg-c">Catégorie</label><select id="eg-c">${['Financier', 'Familial', 'Maison', 'Personnel'].map((c) => `<option ${g.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
            <div class="field"><label for="eg-u">Unité</label><input id="eg-u" type="text" value="${esc(g.unit)}" required /></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="eg-cur">Progression actuelle</label><input id="eg-cur" type="number" min="0" step="0.1" value="${g.current || 0}" required /></div>
            <div class="field"><label for="eg-tar">Cible</label><input id="eg-tar" type="number" min="1" step="0.1" value="${g.target}" required /></div>
          </div>
          <div class="field"><label for="eg-link">Lier à un espace d’épargne (auto-sync)</label><select id="eg-link">${savOpts}</select></div>
          <label class="checkbox-line"><input id="eg-main" type="checkbox" ${g.isMain ? 'checked' : ''} /><span>Objectif principal (mis en avant)</span></label>
          <label class="checkbox-line"><input id="eg-done" type="checkbox" ${g.done ? 'checked' : ''} /><span>Marquer comme atteint</span></label>
          <div class="btn-row">
            <button class="btn-danger" id="eg-del" type="button">Supprimer</button>
            <button class="btn-gold" type="submit">Enregistrer</button>
          </div>
        </form>
      `
    );
    document.getElementById('f-eg').onsubmit = (e) => {
      e.preventDefault();
      g.title = document.getElementById('eg-t').value.trim();
      g.category = document.getElementById('eg-c').value;
      g.unit = document.getElementById('eg-u').value.trim();
      g.current = roundDT(document.getElementById('eg-cur').value);
      g.target = roundDT(document.getElementById('eg-tar').value);
      const linkVal = document.getElementById('eg-link').value;
      if (linkVal) g.linkedSavingId = linkVal;
      else delete g.linkedSavingId;
      const isMain = document.getElementById('eg-main').checked;
      if (isMain) {
        state.goals.forEach((x) => { x.isMain = x.id === g.id; });
      } else {
        g.isMain = false;
      }
      g.done = document.getElementById('eg-done').checked;
      saveState();
      closeModal();
      render();
      showToast('Objectif mis à jour');
    };
    document.getElementById('eg-del').onclick = () => {
      openConfirmModal('Supprimer cet objectif ?', `Supprimer définitivement « ${g.title} » ?`, () => {
        state.goals = state.goals.filter((x) => x.id !== g.id);
        saveState();
        render();
        showToast('Objectif supprimé');
      });
    };
  }

  // ---------------- DÉLÉGATION D'ÉVÉNEMENTS ----------------
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      route = navBtn.getAttribute('data-nav');
      activeChartIdx = null;
      render();
      return;
    }

    const chartPt = e.target.closest('[data-chart-idx]');
    if (chartPt) {
      activeChartIdx = Number(chartPt.getAttribute('data-chart-idx'));
      render();
      return;
    }

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const act = el.getAttribute('data-action');
    const id = el.getAttribute('data-id');

    switch (act) {
      case 'shift-month':
        state.activeMonth = shiftMonth(state.activeMonth, Number(el.getAttribute('data-delta')));
        saveState();
        render();
        break;
      case 'open-profile-modal':
        openProfileModal();
        break;
      case 'add-member':
        openAddMemberModal();
        break;
      case 'rename-member':
        openRenameMemberModal(el.getAttribute('data-name'));
        break;
      case 'del-member':
        deleteMemberWithConfirm(el.getAttribute('data-name'));
        break;
      case 'toggle-privacy':
        state.settings = state.settings || {};
        state.settings.privacyMode = !state.settings.privacyMode;
        saveState();
        render();
        showToast(state.settings.privacyMode ? 'Mode discret activé' : 'Montants visibles');
        break;
      case 'go-fin':
        route = 'finances';
        finTab = el.getAttribute('data-tab') || 'enveloppes';
        render();
        break;
      case 'go-plus':
        route = 'plus';
        plusTab = el.getAttribute('data-tab') || 'stock';
        render();
        break;
      case 'go-assistant':
        route = 'plus';
        plusTab = 'assistant';
        render();
        break;
      case 'set-fin-tab':
        finTab = el.getAttribute('data-tab');
        render();
        break;
      case 'set-fin-tag':
        finTagFilter = el.getAttribute('data-tag');
        render();
        break;
      case 'set-fin-person':
        finPersonFilter = el.getAttribute('data-person');
        render();
        break;
      case 'edit-expense':
        openEditExpenseModal(id);
        break;
      case 'export-csv':
        exportMonthlyCSV();
        break;
      case 'print-report':
        window.print();
        break;
      case 'set-plus-tab':
        plusTab = el.getAttribute('data-tab');
        render();
        break;
      case 'set-prog-period':
        progPeriod = el.getAttribute('data-period');
        activeChartIdx = null;
        render();
        break;
      case 'set-stock-filter':
        stockFilter = el.getAttribute('data-filter');
        stockOnlyAlerts = false;
        render();
        break;
      case 'set-stock-zone':
        stockZoneFilter = el.getAttribute('data-zone');
        render();
        break;
      case 'toggle-stock-alerts':
        stockOnlyAlerts = !stockOnlyAlerts;
        render();
        break;
      case 'auto-fill-shop': {
        state.shoppingList = state.shoppingList || [];
        let added = 0;
        getLowStockItems().forEach((it) => {
          if (!state.shoppingList.some((s) => s.stockId === it.id || s.name.toLowerCase() === it.name.toLowerCase())) {
            const need = Math.max(1, it.minThreshold * 2 - it.qty);
            state.shoppingList.push({ id: uid('shop'), name: it.name, qty: need, price: it.price || 1, checked: false, stockId: it.id });
            added++;
          }
        });
        saveState();
        render();
        showToast(added ? `${added} produit(s) ajouté(s) depuis le stock faible` : 'Déjà à jour');
        break;
      }
      case 'open-add-shop':
        openModal(
          'Ajouter à la liste de courses',
          `
            <form class="form-stack" id="f-nshop">
              <div class="field"><label for="sh-name">Produit</label><input id="sh-name" type="text" placeholder="Ex: Tomates, Yaourts..." required /></div>
              <div class="form-row">
                <div class="field"><label for="sh-qty">Quantité</label><input id="sh-qty" type="number" min="1" value="1" required /></div>
                <div class="field"><label for="sh-price">Prix unitaire est.</label><input id="sh-price" type="number" min="0.1" step="0.1" value="2" required /></div>
              </div>
              <button class="btn-gold" type="submit">Ajouter</button>
            </form>
          `
        );
        document.getElementById('f-nshop').onsubmit = (ev) => {
          ev.preventDefault();
          state.shoppingList = state.shoppingList || [];
          state.shoppingList.push({
            id: uid('shop'),
            name: document.getElementById('sh-name').value.trim(),
            qty: Math.max(1, Number(document.getElementById('sh-qty').value) || 1),
            price: roundDT(document.getElementById('sh-price').value),
            checked: false,
            stockId: null,
          });
          saveState();
          closeModal();
          render();
          showToast('Article ajouté aux courses');
        };
        break;
      case 'toggle-shop-item': {
        const sItem = (state.shoppingList || []).find((x) => x.id === id);
        if (sItem) {
          sItem.checked = !sItem.checked;
          saveState();
          render();
        }
        break;
      }
      case 'del-shop-item':
        state.shoppingList = (state.shoppingList || []).filter((x) => x.id !== id);
        saveState();
        render();
        break;
      case 'convert-shop-expense': {
        const checked = (state.shoppingList || []).filter((s) => s.checked);
        if (!checked.length) {
          showToast('Coche au moins un article acheté.');
          break;
        }
        const total = roundDT(checked.reduce((sum, s) => sum + s.qty * s.price, 0));
        const alimEnv = state.envelopes.find((e) => e.id === 'env-alim') || state.envelopes[0];
        if (!alimEnv) break;
        openConfirmModal(
          'Valider les courses ?',
          `Déduire ${money(total)} une seule fois de « ${alimEnv.name} » et ajouter ${checked.length} article(s) au stock ?`,
          () => {
            const now = new Date();
            state.expenses.unshift({
              id: uid('exp'),
              envelopeId: alimEnv.id,
              description: `Courses (${checked.map((c) => c.name).slice(0, 3).join(', ')})`,
              amount: total,
              dateTime: `${todayISO()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
              monthKey: state.activeMonth,
              category: alimEnv.name,
              person: 'Famille',
              note: 'Converti depuis la liste de courses',
              tag: 'Nécessaire',
            });
            checked.forEach((c) => {
              const ex = state.stockItems.find((i) => !i.isMajorPurchase && (i.id === c.stockId || i.name.toLowerCase() === c.name.toLowerCase()));
              if (ex) {
                ex.qty += c.qty;
                ex.purchasedAt = todayISO();
                ex.priceHistory = ex.priceHistory || [];
                if (c.price > 0 && c.price !== ex.price) ex.priceHistory.unshift({ date: todayISO(), price: c.price });
                ex.price = c.price || ex.price;
                ex.history.unshift({ date: todayISO(), type: 'Entrée', delta: c.qty, note: 'Courses' });
              } else {
                state.stockItems.push({
                  id: uid('st'),
                  name: c.name,
                  qty: c.qty,
                  unit: 'unités',
                  zone: 'Placard',
                  price: c.price,
                  category: 'Alimentation',
                  purchasedAt: todayISO(),
                  expiryDate: '',
                  minThreshold: 1,
                  isMajorPurchase: false,
                  icon: 'can',
                  priceHistory: [{ date: todayISO(), price: c.price }],
                  history: [{ date: todayISO(), type: 'Entrée', delta: c.qty, note: 'Courses' }],
                });
              }
            });
            state.shoppingList = (state.shoppingList || []).filter((s) => !s.checked);
            saveState();
            render();
            showToast(`-${money(total)} déduit & stock mis à jour`);
          }
        );
        break;
      }
      case 'install-pwa':
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          deferredInstallPrompt.userChoice.finally(() => {
            deferredInstallPrompt = null;
            render();
          });
        } else {
          openModal(
            'Installer sur iPhone',
            `<div class="note-box">1. Touche le bouton <strong>Partager</strong> en bas de Safari.<br/>2. Choisis <strong>Sur l’écran d’accueil</strong>.<br/>3. Touche <strong>Ajouter</strong> pour utiliser Family Guard en plein écran !</div><button class="btn-gold" id="pwa-ok" type="button" style="width:100%">Compris</button>`
          );
          document.getElementById('pwa-ok').onclick = closeModal;
        }
        break;
      case 'setup-pin':
        openModal(
          'Configurer le code PIN',
          `
            <form class="form-stack" id="f-pin">
              <div class="field"><label for="pin-in">Nouveau code PIN (4 chiffres)</label><input id="pin-in" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="••••" required /></div>
              <div class="field"><label for="pin-cf">Confirmer le code PIN</label><input id="pin-cf" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="••••" required /></div>
              <div class="muted-line">Stocké localement sous forme d’empreinte (non lisible).</div>
              <button class="btn-gold" type="submit">Activer le verrouillage</button>
            </form>
          `
        );
        document.getElementById('f-pin').onsubmit = (ev) => {
          ev.preventDefault();
          const p1 = document.getElementById('pin-in').value.trim();
          const p2 = document.getElementById('pin-cf').value.trim();
          if (!/^\d{4}$/.test(p1) || p1 !== p2) {
            showToast('Les deux codes doivent contenir 4 chiffres identiques.');
            return;
          }
          state.settings = state.settings || {};
          state.settings.pinHash = hashPin(p1);
          pinUnlocked = true;
          saveState();
          closeModal();
          render();
          showToast('Code PIN local activé');
        };
        break;
      case 'disable-pin':
        openConfirmModal('Désactiver le code PIN ?', 'L’application s’ouvrira directement sans verrouillage.', () => {
          state.settings = state.settings || {};
          state.settings.pinHash = '';
          pinUnlocked = true;
          saveState();
          render();
          showToast('Code PIN désactivé');
        });
        break;
      case 'open-envelope':
        openEnvelopeModal(id);
        break;
      case 'open-add-envelope':
        openAddEnvelopeModal();
        break;
      case 'open-add-expense':
        openAddExpenseModal();
        break;
      case 'open-add-out-of-env':
        openAddExpenseModal(OUT_OF_ENVELOPE_ID);
        break;
      case 'open-rollover':
        openRolloverModal();
        break;
      case 'open-add-income':
        openAddIncomeModal();
        break;
      case 'del-income':
        openConfirmModal('Supprimer ce revenu ?', 'Le solde disponible sera recalculé automatiquement.', () => {
          state.incomes = state.incomes.filter((x) => x.id !== id);
          saveState();
          render();
          showToast('Revenu supprimé');
        });
        break;
      case 'open-bill':
        openBillModal(id);
        break;
      case 'open-add-bill':
        openAddBillModal();
        break;
      case 'open-saving':
        openSavingModal(id);
        break;
      case 'open-add-saving':
        openModal(
          'Nouvel espace d’épargne',
          `
            <form class="form-stack" id="f-nsav">
              <div class="field"><label for="nsv-name">Nom</label><input id="nsv-name" type="text" required /></div>
              <div class="form-row">
                <div class="field"><label for="nsv-type">Type</label><select id="nsv-type"><option value="general">Épargne générale</option><option value="objective">Objectif</option><option value="emergency">Urgence</option><option value="protected">Réserve protégée</option></select></div>
                <div class="field"><label for="nsv-tar">Objectif</label><input id="nsv-tar" type="number" min="1" value="1500" required /></div>
              </div>
              <button class="btn-gold" type="submit">Créer</button>
            </form>
          `
        );
        document.getElementById('f-nsav').onsubmit = (ev) => {
          ev.preventDefault();
          state.savingsSpaces.push({ id: uid('sav'), name: document.getElementById('nsv-name').value.trim(), type: document.getElementById('nsv-type').value, balance: 0, target: roundDT(document.getElementById('nsv-tar').value), history: [] });
          saveState();
          closeModal();
          render();
          showToast('Espace d’épargne créé');
        };
        break;
      case 'open-debt':
        openDebtModal(id);
        break;
      case 'open-add-debt':
        openModal(
          'Nouvelle dette à payer',
          `
            <form class="form-stack" id="f-ndebt">
              <div class="field"><label for="nd-cp">Personne ou organisme</label><input id="nd-cp" type="text" required /></div>
              <div class="form-row">
                <div class="field"><label for="nd-amt">Montant initial</label><input id="nd-amt" type="number" min="1" required /></div>
                <div class="field"><label for="nd-due">Échéance</label><input id="nd-due" type="date" value="${todayISO()}" required /></div>
              </div>
              <button class="btn-gold" type="submit">Enregistrer</button>
            </form>
          `
        );
        document.getElementById('f-ndebt').onsubmit = (ev) => {
          ev.preventDefault();
          state.debtsToPay.push({ id: uid('debt'), counterparty: document.getElementById('nd-cp').value.trim(), initialAmount: roundDT(document.getElementById('nd-amt').value), dueDate: document.getElementById('nd-due').value, payments: [] });
          saveState();
          closeModal();
          render();
          showToast('Dette enregistrée');
        };
        break;
      case 'open-receivable':
        openReceivableModal(id);
        break;
      case 'open-add-receivable':
        openModal(
          'Nouvel argent à recevoir',
          `
            <form class="form-stack" id="f-nrec">
              <div class="field"><label for="nr-p">Personne</label><input id="nr-p" type="text" required /></div>
              <div class="form-row">
                <div class="field"><label for="nr-amt">Montant attendu</label><input id="nr-amt" type="number" min="1" required /></div>
                <div class="field"><label for="nr-dt">Date prévue</label><input id="nr-dt" type="date" value="${todayISO()}" required /></div>
              </div>
              <button class="btn-gold" type="submit">Enregistrer</button>
            </form>
          `
        );
        document.getElementById('f-nrec').onsubmit = (ev) => {
          ev.preventDefault();
          state.moneyToReceive.push({ id: uid('rec'), person: document.getElementById('nr-p').value.trim(), expectedAmount: roundDT(document.getElementById('nr-amt').value), expectedDate: document.getElementById('nr-dt').value, receipts: [] });
          saveState();
          closeModal();
          render();
          showToast('Créance ajoutée (hors disponible)');
        };
        break;
      case 'open-add-avoided':
        openModal(
          'Dépense évitée (potentielle)',
          `
            <form class="form-stack" id="f-nav">
              <div class="field"><label for="av-cat">Catégorie</label><select id="av-cat">${AVOIDED_CATS.map((c) => `<option>${c}</option>`).join('')}</select></div>
              <div class="field"><label for="av-amt">Montant évité</label><input id="av-amt" type="number" min="0.5" step="0.5" value="10" required /></div>
              <div class="field"><label for="av-note">Note</label><input id="av-note" type="text" placeholder="Facultatif" /></div>
              <button class="btn-gold" type="submit">Enregistrer (hors solde réel)</button>
            </form>
          `
        );
        document.getElementById('f-nav').onsubmit = (ev) => {
          ev.preventDefault();
          state.avoidedExpenses.unshift({ id: uid('av'), category: document.getElementById('av-cat').value, amount: roundDT(document.getElementById('av-amt').value), date: todayISO(), note: document.getElementById('av-note').value.trim() });
          saveState();
          closeModal();
          render();
          showToast('Dépense évitée enregistrée (économie potentielle)');
        };
        break;
      case 'del-avoided':
        state.avoidedExpenses = state.avoidedExpenses.filter((x) => x.id !== id);
        saveState();
        render();
        showToast('Entrée retirée');
        break;
      case 'open-stock-item':
        openStockItemModal(id);
        break;
      case 'open-add-stock':
        openAddStockModal();
        break;
      case 'open-goal':
        openGoalModal(id);
        break;
      case 'toggle-goal': {
        const g = state.goals.find((x) => x.id === id);
        if (g) {
          g.done = !g.done;
          saveState();
          render();
          showToast(g.done ? 'Objectif atteint ✓' : 'Objectif en cours');
        }
        break;
      }
      case 'open-add-goal': {
        const savOpts = [
          `<option value="">Aucun (suivi manuel)</option>`,
          ...state.savingsSpaces.map((s) => `<option value="${esc(s.id)}">Épargne · ${esc(s.name)} (${money(s.balance)})</option>`),
        ].join('');
        openModal(
          'Nouvel objectif',
          `
            <form class="form-stack" id="f-ngl">
              <div class="field"><label for="ng-t">Titre</label><input id="ng-t" type="text" required /></div>
              <div class="form-row">
                <div class="field"><label for="ng-c">Catégorie</label><select id="ng-c"><option>Financier</option><option>Familial</option><option>Maison</option><option>Personnel</option></select></div>
                <div class="field"><label for="ng-tar">Cible</label><input id="ng-tar" type="number" min="1" value="10" required /></div>
              </div>
              <div class="field"><label for="ng-u">Unité</label><input id="ng-u" type="text" value="DT" required /></div>
              <div class="field"><label for="ng-link">Lier à un espace d’épargne (optionnel)</label><select id="ng-link">${savOpts}</select></div>
              <label class="checkbox-line"><input id="ng-main" type="checkbox" /><span>Définir comme objectif principal</span></label>
              <button class="btn-gold" type="submit">Créer l’objectif</button>
            </form>
          `
        );
        document.getElementById('f-ngl').onsubmit = (ev) => {
          ev.preventDefault();
          const newGoal = {
            id: uid('g'),
            category: document.getElementById('ng-c').value,
            title: document.getElementById('ng-t').value.trim(),
            current: 0,
            target: Number(document.getElementById('ng-tar').value),
            unit: document.getElementById('ng-u').value.trim(),
            done: false,
            isMain: document.getElementById('ng-main').checked,
          };
          const linkVal = document.getElementById('ng-link').value;
          if (linkVal) newGoal.linkedSavingId = linkVal;
          if (newGoal.isMain) {
            state.goals.forEach((x) => { x.isMain = false; });
          }
          state.goals.push(newGoal);
          saveState();
          closeModal();
          render();
          showToast('Objectif ajouté');
        };
        break;
      }
      case 'export-json': {
        state.lastBackupAt = new Date().toISOString();
        saveState();
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `family-guard-life-os-${todayISO()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        render();
        showToast('Sauvegarde JSON téléchargée');
        break;
      }
      case 'trigger-import-json':
        document.getElementById('json-import-file')?.click();
        break;
      case 'confirm-reset':
        openConfirmModal('Réinitialiser toutes les données ?', 'Cette action restaure l’état de démonstration initial. Pense à exporter en JSON avant.', () => {
          state = createDefaultState();
          pinUnlocked = true;
          saveState();
          render();
          showToast('Données réinitialisées');
        });
        break;
    }
  });

  // Horloge iPhone 16
  function updateIosClock() {
    const el = document.getElementById('ios-clock');
    if (!el) return;
    const now = new Date();
    el.textContent = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  updateIosClock();
  setInterval(updateIosClock, 30000);

  // FAB Saisie Express
  const fabBtn = document.getElementById('fab-quick-add');
  if (fabBtn) fabBtn.onclick = openQuickAddModal;

  // Statut hors-ligne / en ligne
  const offlineBar = document.getElementById('offline-bar');
  const syncOnlineState = () => {
    if (offlineBar) offlineBar.hidden = navigator.onLine !== false;
  };
  window.addEventListener('online', syncOnlineState);
  window.addEventListener('offline', syncOnlineState);
  syncOnlineState();

  // PWA Service Worker & Prompt d'installation
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (route === 'plus' && plusTab === 'parametres') render();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    showToast('Family Guard installé sur ton appareil !');
    if (route === 'plus' && plusTab === 'parametres') render();
  });

  document.getElementById('modal-close').onclick = closeModal;
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalBackdrop.hidden) closeModal();
  });

  renderNavIcons();
  render();
  renderPinLockOverlay();
})();
