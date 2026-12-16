/**
 * Utilidades puras para el módulo de Vacaciones:
 * - Cálculos de fechas, días de viaje e itinerario
 * - Presupuesto integral (gastos por categoría + presupuesto diario + combustible)
 * - Filtro estricto por mes de impacto (YYYY-MM)
 * - Plantillas rápidas de equipaje / to-do
 */

export const VACATION_CATEGORIES = [
    { id: 'alojamiento', label: 'Alojamiento', emoji: '🏨', color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300' },
    { id: 'combustible', label: 'Combustible', emoji: '⛽', color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' },
    { id: 'peajes', label: 'Peajes', emoji: '🛣️', color: 'bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300' },
    { id: 'transporte', label: 'Pasajes / Traslados', emoji: '🚗', color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300' },
    { id: 'comida', label: 'Comida y Súper', emoji: '🍽️', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' },
    { id: 'salidas', label: 'Salidas / Excursiones', emoji: '🎟️', color: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300' },
    { id: 'extras', label: 'Extras / Compras', emoji: '🛍️', color: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300' },
];

export const DAY_MOMENTS = [
    { id: 'manana', label: 'Mañana', emoji: '🌅' },
    { id: 'tarde', label: 'Tarde', emoji: '☀️' },
    { id: 'noche', label: 'Noche', emoji: '🌙' },
];

export const PACKING_TEMPLATES = {
    general: [
        'DNI / Pasaportes de todos',
        'Tarjetas, efectivo y carnet obra social',
        'Cargadores de celular y zapatilla/alargue',
        'Botiquín básico (analgésicos, curitas, protector)',
        'Llaves de repuesto de casa y auto',
    ],
    auto: [
        'Cédula verde/azul, registro y VTV al día',
        'Seguro del auto (póliza digital/impresa)',
        'Matafuegos, balizas y rueda de auxilio inflada',
        'Agua para el camino y bolsa de residuos',
        'Lentes de sol y soporte para celular',
    ],
    persona: [
        'Mudas de ropa interior y medias',
        'Remeras / pantalones / abrigo liviano',
        'Calzado cómodo y ojotas',
        'Artículos de higiene (cepillo, desodorante, protector)',
        'Toalla / malla / gorra',
    ],
};

const parseLocalDate = (dateStr) => {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
};

export const getMonthKeyFromDate = (dateStr) => {
    if (!dateStr || typeof dateStr !== 'string' || dateStr.length < 7) return '';
    return dateStr.slice(0, 7);
};

export const formatMonthLabel = (monthKey) => {
    if (!monthKey || monthKey.length < 7) return '';
    const [year, month] = monthKey.split('-').map(Number);
    if (!year || !month) return monthKey;
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString('es-AR', { month: 'short', year: 'numeric' });
};

export const getTripDaysCount = (startDate, endDate) => {
    const start = parseLocalDate(startDate);
    const end = parseLocalDate(endDate);
    if (!start || !end) return 1;
    const diffMs = end.getTime() - start.getTime();
    if (diffMs < 0) return 1;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
};

export const buildTripDaysArray = (startDate, endDate) => {
    const start = parseLocalDate(startDate);
    const count = Math.min(getTripDaysCount(startDate, endDate), 60);
    if (!start) return [{ dayNumber: 1, date: '', label: 'Día 1' }];

    return Array.from({ length: count }, (_, idx) => {
        const d = new Date(start);
        d.setDate(start.getDate() + idx);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const dateLabel = d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
        return {
            dayNumber: idx + 1,
            date: `${yyyy}-${mm}-${dd}`,
            label: `Día ${idx + 1} • ${dateLabel}`,
        };
    });
};

export const getDaysUntilTrip = (startDate, referenceDate = new Date()) => {
    const start = parseLocalDate(startDate);
    if (!start) return null;
    const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    return Math.round((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

export const doesVacationApplyToMonth = (vacation, targetMonthKey) => {
    if (!vacation || !targetMonthKey) return false;
    if (vacation.includeInMonthlyBudget === false) return false;
    const impact = vacation.impactMonth || getMonthKeyFromDate(vacation.startDate);
    return impact === targetMonthKey;
};

export const calculateFuelEstimate = ({ distanceKm, consumptionKmPerLiter, fuelPrice, roundTrip = true }) => {
    const dist = Math.max(0, Number(distanceKm) || 0);
    const cons = Math.max(0.1, Number(consumptionKmPerLiter) || 10);
    const price = Math.max(0, Number(fuelPrice) || 0);
    const totalKm = roundTrip ? dist * 2 : dist;
    const liters = totalKm / cons;
    return {
        totalKm,
        liters: Math.round(liters * 10) / 10,
        estimatedCost: Math.round(liters * price),
    };
};

export const calculateVacationBudgetSummary = (vacation) => {
    if (!vacation) {
        return {
            daysCount: 1,
            expensesTotalEstimated: 0,
            expensesTotalPaid: 0,
            dailyBudgetTotal: 0,
            totalBudget: 0,
            effectiveNeed: 0,
            remainingToPay: 0,
            progressPercent: 0,
            byCategory: {},
        };
    }

    const daysCount = getTripDaysCount(vacation.startDate, vacation.endDate);
    const expenses = Array.isArray(vacation.expenses) ? vacation.expenses : [];

    const byCategory = {};
    VACATION_CATEGORIES.forEach((cat) => {
        byCategory[cat.id] = { estimated: 0, paid: 0, count: 0 };
    });

    let expensesTotalEstimated = 0;
    let expensesTotalPaid = 0;

    expenses.forEach((exp) => {
        const est = Math.max(0, Number(exp.estimatedAmount) || 0);
        const actual = Math.max(0, Number(exp.actualAmount) || 0);
        const paidVal = exp.paid ? (actual > 0 ? actual : est) : 0;

        expensesTotalEstimated += est;
        expensesTotalPaid += paidVal;

        const catKey = byCategory[exp.category] ? exp.category : 'extras';
        byCategory[catKey].estimated += est;
        byCategory[catKey].paid += paidVal;
        byCategory[catKey].count += 1;
    });

    const dailyBudget = Math.max(0, Number(vacation.dailyBudget) || 0);
    const dailyBudgetTotal = dailyBudget * daysCount;
    const totalBudget = expensesTotalEstimated + dailyBudgetTotal;
    const effectiveNeed = Math.max(totalBudget, expensesTotalPaid);
    const remainingToPay = Math.max(0, totalBudget - expensesTotalPaid);
    const progressPercent = totalBudget > 0 ? Math.min(100, Math.round((expensesTotalPaid / totalBudget) * 100)) : 0;

    return {
        daysCount,
        expensesTotalEstimated,
        expensesTotalPaid,
        dailyBudgetTotal,
        totalBudget,
        effectiveNeed,
        remainingToPay,
        progressPercent,
        byCategory,
    };
};

export const getPackingStats = (vacation) => {
    const items = Array.isArray(vacation?.packingList) ? vacation.packingList : [];
    const total = items.length;
    const done = items.filter((i) => i.checked).length;
    return {
        total,
        done,
        percent: total > 0 ? Math.round((done / total) * 100) : 0,
    };
};
