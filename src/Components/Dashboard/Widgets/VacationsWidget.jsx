import React, { useMemo } from 'react';
import { Palmtree, Calendar, Luggage, ArrowRight } from 'lucide-react';
import { useVacations } from '../../../context/VacationsContext';
import { useUI } from '../../../context/UIContext';
import { formatMoney } from '../../../utils';
import {
    calculateVacationBudgetSummary,
    doesVacationApplyToMonth,
    formatMonthLabel,
    getDaysUntilTrip,
    getMonthKeyFromDate,
    getPackingStats,
} from '../../../utils/vacationUtils';

export default function VacationsWidget({ setView, size, privacyMode, targetMonthKey }) {
    const { vacations } = useVacations();
    const { isGlass } = useUI();

    const activeTrip = useMemo(() => {
        if (!vacations || vacations.length === 0) return null;
        // Priorizar el viaje que impacta en el mes actual, o el próximo viaje futuro
        const matchingMonth = vacations.find((v) => doesVacationApplyToMonth(v, targetMonthKey));
        if (matchingMonth) return matchingMonth;
        const upcoming = vacations.find((v) => {
            const d = getDaysUntilTrip(v.startDate);
            return d !== null && d >= 0;
        });
        return upcoming || vacations[0];
    }, [vacations, targetMonthKey]);

    const summary = useMemo(() => calculateVacationBudgetSummary(activeTrip), [activeTrip]);
    const packing = useMemo(() => getPackingStats(activeTrip), [activeTrip]);

    const appliesThisMonth = activeTrip ? doesVacationApplyToMonth(activeTrip, targetMonthKey) : false;
    const daysUntil = activeTrip ? getDaysUntilTrip(activeTrip.startDate) : null;
    const impactLabel = activeTrip
        ? formatMonthLabel(activeTrip.impactMonth || getMonthKeyFromDate(activeTrip.startDate))
        : '';

    const showMoney = (val) => (privacyMode ? '****' : formatMoney(val));

    // ─── MODO COMPACTO (HALF) ─────────────────────────────────────────────────
    if (size === 'half') {
        return (
            <div
                role="button"
                tabIndex={0}
                aria-label="Abrir módulo Vacaciones"
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setView('vacations');
                    }
                }}
                onClick={() => setView('vacations')}
                className="h-full bg-gradient-to-br from-cyan-50 to-teal-50 dark:from-cyan-900/30 dark:to-teal-900/30 border border-cyan-200 dark:border-cyan-500/20 p-3 rounded-[24px] cursor-pointer active:scale-95 transition-all flex flex-col justify-between group shadow-sm dark:backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
                <div className="flex items-center gap-2">
                    <div className="bg-cyan-100 text-cyan-700 dark:bg-cyan-500/30 dark:text-cyan-300 p-2 rounded-xl shrink-0 transition-transform group-hover:scale-105">
                        <Palmtree size={16} />
                    </div>
                    <div className="min-w-0">
                        <p className="font-bold text-gray-800 dark:text-white text-xs leading-none mb-0.5 truncate">
                            {activeTrip ? activeTrip.title : 'Vacaciones'}
                        </p>
                        <p className="text-[10px] text-gray-500 dark:text-gray-300 truncate">
                            {activeTrip
                                ? daysUntil !== null && daysUntil >= 0
                                    ? `En ${daysUntil} días`
                                    : activeTrip.destination || `${summary.daysCount} días`
                                : 'Planificar viaje'}
                        </p>
                    </div>
                </div>

                <div className="pt-2 border-t border-cyan-200/50 dark:border-cyan-500/20">
                    {activeTrip ? (
                        <div className="flex items-center justify-between text-[11px]">
                            <span className="font-extrabold text-cyan-700 dark:text-cyan-300">
                                {showMoney(summary.totalBudget)}
                            </span>
                            <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-300">
                                🧳 {packing.done}/{packing.total}
                            </span>
                        </div>
                    ) : (
                        <p className="text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">
                            + Crear primer viaje
                        </p>
                    )}
                </div>
            </div>
        );
    }

    // ─── MODO COMPLETO (FULL) ─────────────────────────────────────────────────
    return (
        <div
            role="button"
            tabIndex={0}
            aria-label="Abrir módulo Vacaciones"
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setView('vacations');
                }
            }}
            onClick={() => setView('vacations')}
            className={`rounded-[26px] p-4 border cursor-pointer transition-all active:scale-[0.99] group shadow-sm ${
                isGlass
                    ? 'bg-gradient-to-br from-cyan-500/15 to-teal-500/15 border-cyan-400/25 text-white hover:border-cyan-400/40'
                    : 'bg-gradient-to-br from-cyan-50 via-white to-teal-50 border-cyan-200/80 text-gray-800 hover:shadow-md'
            }`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-cyan-500/25 shrink-0 group-hover:scale-105 transition-transform">
                        <Palmtree size={22} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-extrabold text-sm md:text-base truncate">
                                {activeTrip ? activeTrip.title : 'Vacaciones en Familia'}
                            </h3>
                            {activeTrip && daysUntil !== null && daysUntil >= 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-700 dark:text-cyan-200">
                                    {daysUntil === 0 ? '¡Hoy!' : `Faltan ${daysUntil} días`}
                                </span>
                            )}
                        </div>
                        <p className={`text-xs truncate ${isGlass ? 'text-white/70' : 'text-gray-500'}`}>
                            {activeTrip
                                ? `${activeTrip.destination || 'Destino por definir'} • ${summary.daysCount} ${
                                      summary.daysCount === 1 ? 'día' : 'días'
                                  }`
                                : 'Organizá fechas, presupuesto, ruta, días y equipaje'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1 text-xs font-bold text-cyan-600 dark:text-cyan-300 shrink-0 mt-1">
                    <span className="hidden sm:inline">Abrir</span>
                    <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
            </div>

            {activeTrip && (
                <div className="mt-3 pt-3 border-t border-cyan-200/50 dark:border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                        <span className={isGlass ? 'text-white/70' : 'text-gray-500'}>
                            Presupuesto del viaje
                        </span>
                        <span className="font-extrabold">
                            <span className="text-emerald-600 dark:text-emerald-400">
                                {showMoney(summary.expensesTotalPaid)}
                            </span>{' '}
                            / {showMoney(summary.totalBudget)}
                        </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full transition-all"
                            style={{ width: `${summary.progressPercent}%` }}
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className={`inline-flex items-center gap-1 ${isGlass ? 'text-white/70' : 'text-gray-500'}`}>
                            <Calendar size={12} />
                            {appliesThisMonth
                                ? 'Sumado al presupuesto de este mes'
                                : activeTrip.includeInMonthlyBudget === false
                                ? 'Solo planificación (no suma al mes)'
                                : `Impacta en ${impactLabel} (no suma este mes)`}
                        </span>
                        <span className={`inline-flex items-center gap-1 font-semibold ${isGlass ? 'text-white/80' : 'text-gray-700'}`}>
                            <Luggage size={12} /> Equipaje: {packing.done}/{packing.total}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
}
