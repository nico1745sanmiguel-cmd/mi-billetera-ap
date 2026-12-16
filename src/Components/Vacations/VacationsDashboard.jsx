import React, { useState, useMemo, useEffect } from 'react';
import {
    ArrowLeft,
    Palmtree,
    Plus,
    Calendar,
    MapPin,
    Wallet,
    Fuel,
    CheckCircle2,
    Circle,
    Trash2,
    Edit3,
    Luggage,
    Sparkles,
    ChevronDown,
    ChevronUp,
    Clock,
} from 'lucide-react';
import { useUI } from '../../context/UIContext';
import { useAuth } from '../../context/AuthContext';
import { useVacations } from '../../context/VacationsContext';
import { formatMoney } from '../../utils';
import VacationFormModal from './VacationFormModal';
import {
    VACATION_CATEGORIES,
    DAY_MOMENTS,
    PACKING_TEMPLATES,
    buildTripDaysArray,
    calculateFuelEstimate,
    calculateVacationBudgetSummary,
    formatMonthLabel,
    getDaysUntilTrip,
    getMonthKeyFromDate,
    getPackingStats,
} from '../../utils/vacationUtils';

const TABS = [
    { id: 'resumen', label: 'Resumen' },
    { id: 'gastos', label: 'Gastos y Ruta' },
    { id: 'dias', label: 'Días' },
    { id: 'equipaje', label: 'Equipaje' },
];

const genId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export default function VacationsDashboard({ onBack }) {
    const { isGlass, privacyMode, showToast } = useUI();
    const { user, householdMembers } = useAuth();
    const { vacations, loading, createVacation, updateVacation, deleteVacation } = useVacations();

    const [selectedTripId, setSelectedTripId] = useState(null);
    const [activeTab, setActiveTab] = useState('resumen');
    const [isTripModalOpen, setIsTripModalOpen] = useState(false);
    const [editingTrip, setEditingTrip] = useState(null);
    const [confirmDeleteTrip, setConfirmDeleteTrip] = useState(false);

    // Estado para Gastos y Calculadora de Combustible
    const [catFilter, setCatFilter] = useState('all');
    const [showExpenseForm, setShowExpenseForm] = useState(false);
    const [showFuelCalc, setShowFuelCalc] = useState(false);
    const [expDesc, setExpDesc] = useState('');
    const [expCat, setExpCat] = useState('alojamiento');
    const [expEstimated, setExpEstimated] = useState('');
    const [expActual, setExpActual] = useState('');
    const [expPaid, setExpPaid] = useState(false);
    const [expPaidBy, setExpPaidBy] = useState('');
    const [expDay, setExpDay] = useState('');

    // Calculadora combustible
    const [fuelKm, setFuelKm] = useState('');
    const [fuelCons, setFuelCons] = useState('12');
    const [fuelPrice, setFuelPrice] = useState('1200');
    const [fuelRoundTrip, setFuelRoundTrip] = useState(true);

    // Estado para Días (Itinerario)
    const [expandedDay, setExpandedDay] = useState(1);
    const [actInputs, setActInputs] = useState({});

    // Estado para Equipaje / To-Do
    const [selectedPersonKey, setSelectedPersonKey] = useState('general');
    const [newPackText, setNewPackText] = useState('');

    useEffect(() => {
        if (vacations.length > 0 && !vacations.some((v) => v.id === selectedTripId)) {
            setSelectedTripId(vacations[0].id);
        }
    }, [vacations, selectedTripId]);

    const activeTrip = useMemo(
        () => vacations.find((v) => v.id === selectedTripId) || vacations[0] || null,
        [vacations, selectedTripId]
    );

    const summary = useMemo(() => calculateVacationBudgetSummary(activeTrip), [activeTrip]);
    const packingStats = useMemo(() => getPackingStats(activeTrip), [activeTrip]);
    const tripDays = useMemo(
        () => (activeTrip ? buildTripDaysArray(activeTrip.startDate, activeTrip.endDate) : []),
        [activeTrip]
    );

    const peopleGroups = useMemo(() => {
        const base = [
            { key: 'general', label: 'Común / Docs', templateKey: 'general' },
            { key: 'auto', label: 'Auto / Ruta', templateKey: 'auto' },
        ];
        const members = (householdMembers && householdMembers.length > 0)
            ? householdMembers.map((m) => ({
                key: `member_${m.uid}`,
                label: (m.displayName || 'Integrante').split(' ')[0],
                templateKey: 'persona',
            }))
            : [{ key: `member_${user?.uid || 'yo'}`, label: (user?.displayName || 'Yo').split(' ')[0], templateKey: 'persona' }];

        const extras = (activeTrip?.extraTravelers || []).map((name) => ({
            key: `extra_${name}`,
            label: name,
            templateKey: 'persona',
        }));

        return [...base, ...members, ...extras];
    }, [householdMembers, user, activeTrip]);

    const showMoney = (amount) => (privacyMode ? '****' : formatMoney(amount));

    const cardClass = `rounded-2xl p-4 border transition-all ${
        isGlass ? 'bg-white/10 border-white/10 text-white' : 'bg-white border-gray-100 text-gray-800 shadow-sm'
    }`;
    const subText = isGlass ? 'text-white/60' : 'text-gray-500';
    const inputClass = `w-full px-3 py-2.5 rounded-xl text-sm border outline-none transition-all ${
        isGlass
            ? 'bg-white/10 border-white/15 text-white placeholder-white/40 focus:border-cyan-400'
            : 'bg-gray-50 border-gray-200 text-gray-800 placeholder-gray-400 focus:border-cyan-500 focus:bg-white'
    }`;

    const handleSaveTrip = async (payload) => {
        if (editingTrip) {
            await updateVacation(editingTrip.id, payload);
            if (showToast) showToast('Viaje actualizado', 'success');
        } else {
            const newId = await createVacation(payload);
            if (newId) setSelectedTripId(newId);
            if (showToast) showToast('¡Viaje creado!', 'success');
        }
        setEditingTrip(null);
    };

    const handleDeleteTrip = async () => {
        if (!activeTrip) return;
        await deleteVacation(activeTrip.id);
        setConfirmDeleteTrip(false);
        if (showToast) showToast('Viaje eliminado', 'info');
    };

    // ─── GASTOS ────────────────────────────────────────────────────────────────
    const handleAddExpense = async (e) => {
        e.preventDefault();
        if (!activeTrip || !expDesc.trim()) return;
        const newExp = {
            id: genId(),
            description: expDesc.trim(),
            category: expCat,
            estimatedAmount: Math.max(0, Number(expEstimated) || 0),
            actualAmount: expPaid ? Math.max(0, Number(expActual || expEstimated) || 0) : 0,
            paid: expPaid,
            paidByUid: expPaidBy || user?.uid || '',
            dayNumber: expDay ? Number(expDay) : null,
        };
        const nextExpenses = [...(activeTrip.expenses || []), newExp];
        await updateVacation(activeTrip.id, { expenses: nextExpenses });
        setExpDesc('');
        setExpEstimated('');
        setExpActual('');
        setExpPaid(false);
        setExpDay('');
        setShowExpenseForm(false);
        if (showToast) showToast('Gasto agregado al viaje', 'success');
    };

    const handleAddFuelExpense = async () => {
        if (!activeTrip) return;
        const est = calculateFuelEstimate({
            distanceKm: fuelKm,
            consumptionKmPerLiter: fuelCons,
            fuelPrice,
            roundTrip: fuelRoundTrip,
        });
        if (est.estimatedCost <= 0) return;
        const newExp = {
            id: genId(),
            description: `Combustible (${est.totalKm} km • ${est.liters} L)`,
            category: 'combustible',
            estimatedAmount: est.estimatedCost,
            actualAmount: 0,
            paid: false,
            paidByUid: user?.uid || '',
            dayNumber: null,
        };
        await updateVacation(activeTrip.id, { expenses: [...(activeTrip.expenses || []), newExp] });
        setShowFuelCalc(false);
        setFuelKm('');
        if (showToast) showToast(`Combustible estimado agregado (${formatMoney(est.estimatedCost)})`, 'success');
    };

    const handleToggleExpensePaid = async (expId) => {
        if (!activeTrip) return;
        const next = (activeTrip.expenses || []).map((exp) => {
            if (exp.id !== expId) return exp;
            const nextPaid = !exp.paid;
            return {
                ...exp,
                paid: nextPaid,
                actualAmount: nextPaid ? (exp.actualAmount > 0 ? exp.actualAmount : exp.estimatedAmount) : exp.actualAmount,
                paidByUid: exp.paidByUid || user?.uid || '',
            };
        });
        await updateVacation(activeTrip.id, { expenses: next });
    };

    const handleDeleteExpense = async (expId) => {
        if (!activeTrip) return;
        const next = (activeTrip.expenses || []).filter((e) => e.id !== expId);
        await updateVacation(activeTrip.id, { expenses: next });
    };

    // ─── ITINERARIO POR DÍAS ──────────────────────────────────────────────────
    const handleAddActivity = async (dayNumber) => {
        if (!activeTrip) return;
        const draft = actInputs[dayNumber] || {};
        if (!draft.title?.trim()) return;
        const newAct = {
            id: genId(),
            dayNumber,
            moment: draft.moment || 'manana',
            title: draft.title.trim(),
            note: draft.note?.trim() || '',
            done: false,
        };
        const nextItinerary = [...(activeTrip.itinerary || []), newAct];
        await updateVacation(activeTrip.id, { itinerary: nextItinerary });
        setActInputs((prev) => ({ ...prev, [dayNumber]: { moment: draft.moment || 'manana', title: '', note: '' } }));
    };

    const handleToggleActivity = async (actId) => {
        if (!activeTrip) return;
        const next = (activeTrip.itinerary || []).map((a) => (a.id === actId ? { ...a, done: !a.done } : a));
        await updateVacation(activeTrip.id, { itinerary: next });
    };

    const handleDeleteActivity = async (actId) => {
        if (!activeTrip) return;
        const next = (activeTrip.itinerary || []).filter((a) => a.id !== actId);
        await updateVacation(activeTrip.id, { itinerary: next });
    };

    // ─── EQUIPAJE / TO-DO ─────────────────────────────────────────────────────
    const handleAddPackingItem = async (e) => {
        e.preventDefault();
        if (!activeTrip || !newPackText.trim()) return;
        const newItem = {
            id: genId(),
            personKey: selectedPersonKey,
            text: newPackText.trim(),
            checked: false,
        };
        await updateVacation(activeTrip.id, { packingList: [...(activeTrip.packingList || []), newItem] });
        setNewPackText('');
    };

    const handleLoadTemplate = async () => {
        if (!activeTrip) return;
        const group = peopleGroups.find((g) => g.key === selectedPersonKey);
        const tpl = PACKING_TEMPLATES[group?.templateKey || 'general'] || [];
        const existingTexts = new Set(
            (activeTrip.packingList || [])
                .filter((i) => i.personKey === selectedPersonKey)
                .map((i) => i.text.toLowerCase())
        );
        const toAdd = tpl
            .filter((text) => !existingTexts.has(text.toLowerCase()))
            .map((text) => ({
                id: genId(),
                personKey: selectedPersonKey,
                text,
                checked: false,
            }));
        if (toAdd.length === 0) {
            if (showToast) showToast('Ya tenés todos los sugeridos cargados', 'info');
            return;
        }
        await updateVacation(activeTrip.id, { packingList: [...(activeTrip.packingList || []), ...toAdd] });
        if (showToast) showToast(`Se agregaron ${toAdd.length} ítems sugeridos`, 'success');
    };

    const handleTogglePackingItem = async (itemId) => {
        if (!activeTrip) return;
        const next = (activeTrip.packingList || []).map((i) => (i.id === itemId ? { ...i, checked: !i.checked } : i));
        await updateVacation(activeTrip.id, { packingList: next });
    };

    const handleDeletePackingItem = async (itemId) => {
        if (!activeTrip) return;
        const next = (activeTrip.packingList || []).filter((i) => i.id !== itemId);
        await updateVacation(activeTrip.id, { packingList: next });
    };

    const daysUntil = activeTrip ? getDaysUntilTrip(activeTrip.startDate) : null;
    const countdownLabel =
        daysUntil === null
            ? ''
            : daysUntil > 1
            ? `Faltan ${daysUntil} días`
            : daysUntil === 1
            ? '¡Mañana salen!'
            : daysUntil === 0
            ? '¡Empieza hoy!'
            : 'Viaje en curso / pasado';

    const impactMonthLabel = activeTrip
        ? formatMonthLabel(activeTrip.impactMonth || getMonthKeyFromDate(activeTrip.startDate))
        : '';

    const filteredExpenses = useMemo(() => {
        const list = activeTrip?.expenses || [];
        if (catFilter === 'all') return list;
        return list.filter((e) => e.category === catFilter);
    }, [activeTrip, catFilter]);

    const memberSpending = useMemo(() => {
        if (!activeTrip) return [];
        const map = {};
        (activeTrip.expenses || []).forEach((exp) => {
            if (!exp.paid) return;
            const amt = Number(exp.actualAmount) > 0 ? Number(exp.actualAmount) : Number(exp.estimatedAmount) || 0;
            const payer = exp.paidByUid || user?.uid || 'unknown';
            map[payer] = (map[payer] || 0) + amt;
        });
        return Object.entries(map).map(([uidKey, total]) => {
            const member = (householdMembers || []).find((m) => m.uid === uidKey);
            const name = member?.displayName || (uidKey === user?.uid ? user?.displayName || 'Vos' : 'Integrante');
            return { uid: uidKey, name, total };
        });
    }, [activeTrip, householdMembers, user]);

    const fuelPreview = useMemo(
        () =>
            calculateFuelEstimate({
                distanceKm: fuelKm,
                consumptionKmPerLiter: fuelCons,
                fuelPrice,
                roundTrip: fuelRoundTrip,
            }),
        [fuelKm, fuelCons, fuelPrice, fuelRoundTrip]
    );

    return (
        <div className="space-y-4 pb-10 animate-fade-in">
            {/* HEADER HERO */}
            <div className="rounded-3xl p-5 bg-gradient-to-br from-cyan-600 via-teal-600 to-emerald-600 text-white shadow-xl">
                <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            aria-label="Volver"
                            onClick={onBack}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/20 hover:bg-white/30 transition-all active:scale-95"
                        >
                            <ArrowLeft size={18} />
                        </button>
                        <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                                <Palmtree size={22} />
                            </div>
                            <div>
                                <h1 className="text-lg font-bold leading-tight">Vacaciones</h1>
                                <p className="text-white/80 text-xs">Planificación familiar compartida</p>
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setEditingTrip(null);
                            setIsTripModalOpen(true);
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-white text-teal-700 font-bold text-xs flex items-center gap-1.5 shadow-md hover:bg-white/95 active:scale-95 transition-all"
                    >
                        <Plus size={16} /> Nuevo Viaje
                    </button>
                </div>

                {/* Selector de viajes si hay más de uno */}
                {vacations.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                        {vacations.map((v) => (
                            <button
                                key={v.id}
                                type="button"
                                onClick={() => setSelectedTripId(v.id)}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all min-h-[40px] ${
                                    activeTrip?.id === v.id
                                        ? 'bg-white text-teal-800 shadow-sm'
                                        : 'bg-white/15 text-white hover:bg-white/25'
                                }`}
                            >
                                {v.title}
                            </button>
                        ))}
                    </div>
                )}

                {activeTrip && (
                    <div className="mt-4 pt-4 border-t border-white/20 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="text-xl font-extrabold">{activeTrip.title}</h2>
                                {countdownLabel && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                                        {countdownLabel}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-white/85 mt-1">
                                {activeTrip.destination && (
                                    <span className="inline-flex items-center gap-1">
                                        <MapPin size={13} /> {activeTrip.destination}
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1">
                                    <Calendar size={13} /> {activeTrip.startDate} → {activeTrip.endDate} ({summary.daysCount}{' '}
                                    {summary.daysCount === 1 ? 'día' : 'días'})
                                </span>
                                <span className="inline-flex items-center gap-1 bg-black/20 px-2 py-0.5 rounded-lg">
                                    {activeTrip.includeInMonthlyBudget === false
                                        ? 'Sin impacto en presupuesto mensual'
                                        : `Impacta en presupuesto: ${impactMonthLabel}`}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                aria-label="Editar viaje"
                                onClick={() => {
                                    setEditingTrip(activeTrip);
                                    setIsTripModalOpen(true);
                                }}
                                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/20 hover:bg-white/30"
                            >
                                <Edit3 size={16} />
                            </button>
                            <button
                                type="button"
                                aria-label="Eliminar viaje"
                                onClick={() => setConfirmDeleteTrip(true)}
                                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-rose-500/70 hover:bg-rose-500"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {loading ? (
                <div className={cardClass}>
                    <p className={`text-sm text-center py-6 ${subText}`}>Cargando vacaciones...</p>
                </div>
            ) : !activeTrip ? (
                <div className={`${cardClass} text-center py-10 space-y-3`}>
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-500/15 text-cyan-500 flex items-center justify-center">
                        <Palmtree size={28} />
                    </div>
                    <h3 className="text-base font-bold">Todavía no hay viajes planificados</h3>
                    <p className={`text-xs max-w-sm mx-auto ${subText}`}>
                        Creá el primer viaje para presupuestar alojamiento, combustible, peajes, armar el itinerario por días y organizar el equipaje de cada persona de la casa.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setEditingTrip(null);
                            setIsTripModalOpen(true);
                        }}
                        className="mt-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-600 text-white font-bold text-sm shadow-lg shadow-cyan-500/20 min-h-[44px]"
                    >
                        + Crear Primer Viaje
                    </button>
                </div>
            ) : (
                <>
                    {/* KPIs */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className={cardClass}>
                            <p className={`text-[11px] font-semibold ${subText}`}>Presupuesto Total</p>
                            <p className="text-lg font-extrabold mt-0.5">{showMoney(summary.totalBudget)}</p>
                            <p className={`text-[11px] mt-1 ${subText}`}>
                                Incluye {summary.daysCount} días
                            </p>
                        </div>

                        <div className={cardClass}>
                            <p className={`text-[11px] font-semibold ${subText}`}>Pagado / Gastado</p>
                            <p className="text-lg font-extrabold text-emerald-500 mt-0.5">
                                {showMoney(summary.expensesTotalPaid)}
                            </p>
                            <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-white/10 mt-2 overflow-hidden">
                                <div
                                    className="h-full bg-emerald-500 rounded-full transition-all"
                                    style={{ width: `${summary.progressPercent}%` }}
                                />
                            </div>
                        </div>

                        <div className={cardClass}>
                            <p className={`text-[11px] font-semibold ${subText}`}>Presupuesto Diario</p>
                            <p className="text-lg font-extrabold text-cyan-500 mt-0.5">
                                {showMoney(activeTrip.dailyBudget || 0)}
                            </p>
                            <p className={`text-[11px] mt-1 ${subText}`}>
                                Total días: {showMoney(summary.dailyBudgetTotal)}
                            </p>
                        </div>

                        <div className={cardClass}>
                            <p className={`text-[11px] font-semibold ${subText}`}>Equipaje / To-Do</p>
                            <p className="text-lg font-extrabold mt-0.5">
                                {packingStats.done}/{packingStats.total}
                            </p>
                            <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-white/10 mt-2 overflow-hidden">
                                <div
                                    className="h-full bg-cyan-500 rounded-full transition-all"
                                    style={{ width: `${packingStats.percent}%` }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* NAVEGACIÓN DE PESTAÑAS */}
                    <div
                        className={`flex p-1 rounded-2xl gap-1 ${
                            isGlass ? 'bg-white/10 border border-white/10' : 'bg-gray-100'
                        }`}
                    >
                        {TABS.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition-all min-h-[44px] ${
                                    activeTab === tab.id
                                        ? isGlass
                                            ? 'bg-cyan-500 text-white shadow-md'
                                            : 'bg-white text-cyan-700 shadow-sm'
                                        : isGlass
                                        ? 'text-white/60 hover:text-white'
                                        : 'text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* TAB 1: RESUMEN */}
                    {activeTab === 'resumen' && (
                        <div className="grid md:grid-cols-2 gap-4">
                            <div className={cardClass}>
                                <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                                    <Wallet size={16} className="text-cyan-500" /> Desglose por Categoría
                                </h3>
                                <div className="space-y-3">
                                    {VACATION_CATEGORIES.map((cat) => {
                                        const data = summary.byCategory[cat.id] || { estimated: 0, paid: 0, count: 0 };
                                        const pct =
                                            data.estimated > 0 ? Math.min(100, Math.round((data.paid / data.estimated) * 100)) : 0;
                                        return (
                                            <div key={cat.id} className="space-y-1">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-semibold">
                                                        {cat.emoji} {cat.label}
                                                    </span>
                                                    <span className={subText}>
                                                        <strong className={isGlass ? 'text-white' : 'text-gray-800'}>
                                                            {showMoney(data.paid)}
                                                        </strong>{' '}
                                                        / {showMoney(data.estimated)}
                                                    </span>
                                                </div>
                                                <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                                                    <div
                                                        className="h-full bg-cyan-500 rounded-full transition-all"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {summary.dailyBudgetTotal > 0 && (
                                        <div className="pt-2 border-t border-gray-200/60 dark:border-white/10 flex justify-between text-xs font-semibold">
                                            <span>🗓️ Reserva Presupuesto Diario ({summary.daysCount}d)</span>
                                            <span>{showMoney(summary.dailyBudgetTotal)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className={cardClass}>
                                    <h3 className="font-bold text-sm mb-2">Quién pagó hasta ahora</h3>
                                    {memberSpending.length === 0 ? (
                                        <p className={`text-xs ${subText}`}>
                                            Todavía no hay gastos marcados como pagados en este viaje.
                                        </p>
                                    ) : (
                                        <div className="space-y-2">
                                            {memberSpending.map((m) => (
                                                <div
                                                    key={m.uid}
                                                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs ${
                                                        isGlass ? 'bg-white/5' : 'bg-gray-50'
                                                    }`}
                                                >
                                                    <span className="font-semibold">{m.name}</span>
                                                    <span className="font-bold text-emerald-500">{showMoney(m.total)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className={cardClass}>
                                    <h3 className="font-bold text-sm mb-2">Notas del viaje</h3>
                                    <textarea
                                        rows={4}
                                        placeholder="Anotá reservas, direcciones, contactos de cabañas..."
                                        value={activeTrip.notes || ''}
                                        onChange={(e) => updateVacation(activeTrip.id, { notes: e.target.value })}
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB 2: GASTOS Y RUTA */}
                    {activeTab === 'gastos' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowExpenseForm((v) => !v);
                                        setShowFuelCalc(false);
                                    }}
                                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-md min-h-[44px]"
                                >
                                    <Plus size={16} /> Agregar Gasto
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowFuelCalc((v) => !v);
                                        setShowExpenseForm(false);
                                    }}
                                    className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border min-h-[44px] ${
                                        isGlass
                                            ? 'bg-amber-500/20 border-amber-400/30 text-amber-200'
                                            : 'bg-amber-50 border-amber-200 text-amber-800'
                                    }`}
                                >
                                    <Fuel size={16} /> Calculadora Combustible
                                </button>
                            </div>

                            {showFuelCalc && (
                                <div className={cardClass}>
                                    <h4 className="font-bold text-sm mb-3 flex items-center gap-2">
                                        <Fuel size={16} className="text-amber-500" /> Estimar Combustible del Viaje
                                    </h4>
                                    <div className="grid grid-cols-3 gap-2.5 mb-3">
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Distancia ida (km)
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Ej: 400"
                                                value={fuelKm}
                                                onChange={(e) => setFuelKm(e.target.value)}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Consumo (km/L)
                                            </label>
                                            <input
                                                type="number"
                                                min="1"
                                                step="0.5"
                                                value={fuelCons}
                                                onChange={(e) => setFuelCons(e.target.value)}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Precio litro ($)
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={fuelPrice}
                                                onChange={(e) => setFuelPrice(e.target.value)}
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={fuelRoundTrip}
                                                onChange={(e) => setFuelRoundTrip(e.target.checked)}
                                                className="w-4 h-4 accent-amber-500"
                                            />
                                            <span>Ida y vuelta ({fuelPreview.totalKm} km)</span>
                                        </label>
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs font-bold">
                                                ~{fuelPreview.liters} L = {showMoney(fuelPreview.estimatedCost)}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={handleAddFuelExpense}
                                                disabled={fuelPreview.estimatedCost <= 0}
                                                className="px-3.5 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs disabled:opacity-50 min-h-[40px]"
                                            >
                                                Sumar al Presupuesto
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {showExpenseForm && (
                                <form onSubmit={handleAddExpense} className={`${cardClass} space-y-3`}>
                                    <div className="grid md:grid-cols-2 gap-3">
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Descripción *
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Ej: Cabaña 5 noches / Peajes Ruta 2"
                                                value={expDesc}
                                                onChange={(e) => setExpDesc(e.target.value)}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Categoría
                                            </label>
                                            <select
                                                value={expCat}
                                                onChange={(e) => setExpCat(e.target.value)}
                                                className={inputClass}
                                            >
                                                {VACATION_CATEGORIES.map((c) => (
                                                    <option key={c.id} value={c.id} className="text-gray-900">
                                                        {c.emoji} {c.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Estimado ($) *
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                required
                                                placeholder="0"
                                                value={expEstimated}
                                                onChange={(e) => setExpEstimated(e.target.value)}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Día (opcional)
                                            </label>
                                            <select
                                                value={expDay}
                                                onChange={(e) => setExpDay(e.target.value)}
                                                className={inputClass}
                                            >
                                                <option value="" className="text-gray-900">
                                                    General
                                                </option>
                                                {tripDays.map((d) => (
                                                    <option key={d.dayNumber} value={d.dayNumber} className="text-gray-900">
                                                        {d.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Quién paga
                                            </label>
                                            <select
                                                value={expPaidBy}
                                                onChange={(e) => setExpPaidBy(e.target.value)}
                                                className={inputClass}
                                            >
                                                <option value="" className="text-gray-900">
                                                    {user?.displayName?.split(' ')[0] || 'Yo'}
                                                </option>
                                                {(householdMembers || []).map((m) => (
                                                    <option key={m.uid} value={m.uid} className="text-gray-900">
                                                        {m.displayName || 'Integrante'}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="flex flex-col justify-end">
                                            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer min-h-[40px]">
                                                <input
                                                    type="checkbox"
                                                    checked={expPaid}
                                                    onChange={(e) => setExpPaid(e.target.checked)}
                                                    className="w-4 h-4 accent-emerald-500"
                                                />
                                                <span>Ya pagado</span>
                                            </label>
                                        </div>
                                    </div>

                                    {expPaid && (
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${subText}`}>
                                                Monto real pagado (si difiere del estimado)
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder={expEstimated || '0'}
                                                value={expActual}
                                                onChange={(e) => setExpActual(e.target.value)}
                                                className={inputClass}
                                            />
                                        </div>
                                    )}

                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowExpenseForm(false)}
                                            className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px] ${
                                                isGlass ? 'bg-white/10' : 'bg-gray-100 text-gray-700'
                                            }`}
                                        >
                                            Cancelar
                                        </button>
                                        <button
                                            type="submit"
                                            className="px-4 py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold min-h-[40px]"
                                        >
                                            Guardar Gasto
                                        </button>
                                    </div>
                                </form>
                            )}

                            {/* Filtros por categoría */}
                            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                                <button
                                    type="button"
                                    onClick={() => setCatFilter('all')}
                                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                                        catFilter === 'all'
                                            ? 'bg-cyan-600 text-white'
                                            : isGlass
                                            ? 'bg-white/10 text-white/70'
                                            : 'bg-gray-100 text-gray-600'
                                    }`}
                                >
                                    Todos ({(activeTrip.expenses || []).length})
                                </button>
                                {VACATION_CATEGORIES.map((cat) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setCatFilter(cat.id)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                                            catFilter === cat.id
                                                ? 'bg-cyan-600 text-white'
                                                : isGlass
                                                ? 'bg-white/10 text-white/70'
                                                : 'bg-gray-100 text-gray-600'
                                        }`}
                                    >
                                        {cat.emoji} {cat.label}
                                    </button>
                                ))}
                            </div>

                            {/* Lista de gastos */}
                            <div className="space-y-2">
                                {filteredExpenses.length === 0 ? (
                                    <div className={`${cardClass} text-center py-8`}>
                                        <p className={`text-xs ${subText}`}>
                                            No hay gastos cargados en esta categoría todavía.
                                        </p>
                                    </div>
                                ) : (
                                    filteredExpenses.map((exp) => {
                                        const cat =
                                            VACATION_CATEGORIES.find((c) => c.id === exp.category) ||
                                            VACATION_CATEGORIES[6];
                                        const realAmount =
                                            exp.paid && Number(exp.actualAmount) > 0
                                                ? Number(exp.actualAmount)
                                                : Number(exp.estimatedAmount) || 0;
                                        return (
                                            <div
                                                key={exp.id}
                                                className={`${cardClass} flex items-center justify-between gap-3`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <button
                                                        type="button"
                                                        aria-label={exp.paid ? 'Marcar como pendiente' : 'Marcar como pagado'}
                                                        onClick={() => handleToggleExpensePaid(exp.id)}
                                                        className="min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                                                    >
                                                        {exp.paid ? (
                                                            <CheckCircle2 size={22} className="text-emerald-500" />
                                                        ) : (
                                                            <Circle size={22} className={subText} />
                                                        )}
                                                    </button>
                                                    <div className="min-w-0">
                                                        <p
                                                            className={`text-sm font-bold truncate ${
                                                                exp.paid ? 'line-through opacity-75' : ''
                                                            }`}
                                                        >
                                                            {exp.description}
                                                        </p>
                                                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                                            <span
                                                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${cat.color}`}
                                                            >
                                                                {cat.emoji} {cat.label}
                                                            </span>
                                                            {exp.dayNumber && (
                                                                <span className={`text-[10px] ${subText}`}>
                                                                    • Día {exp.dayNumber}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0">
                                                    <div className="text-right">
                                                        <p className="text-sm font-extrabold">{showMoney(realAmount)}</p>
                                                        {exp.paid && exp.actualAmount > 0 && exp.actualAmount !== exp.estimatedAmount && (
                                                            <p className={`text-[10px] ${subText}`}>
                                                                Est: {showMoney(exp.estimatedAmount)}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        aria-label="Eliminar gasto"
                                                        onClick={() => handleDeleteExpense(exp.id)}
                                                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-500/10"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB 3: DÍAS (ITINERARIO) */}
                    {activeTab === 'dias' && (
                        <div className="space-y-3">
                            {tripDays.map((day) => {
                                const dayActivities = (activeTrip.itinerary || []).filter(
                                    (a) => a.dayNumber === day.dayNumber
                                );
                                const dayExpenses = (activeTrip.expenses || []).filter(
                                    (e) => e.dayNumber === day.dayNumber
                                );
                                const isOpen = expandedDay === day.dayNumber;
                                const draft = actInputs[day.dayNumber] || { moment: 'manana', title: '', note: '' };

                                return (
                                    <div key={day.dayNumber} className={cardClass}>
                                        <button
                                            type="button"
                                            onClick={() => setExpandedDay(isOpen ? null : day.dayNumber)}
                                            className="w-full flex items-center justify-between gap-3 text-left min-h-[44px]"
                                        >
                                            <div>
                                                <p className="text-sm font-bold">{day.label}</p>
                                                <p className={`text-[11px] ${subText}`}>
                                                    {dayActivities.length} actividades • {dayExpenses.length} gastos asignados
                                                </p>
                                            </div>
                                            {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                        </button>

                                        {isOpen && (
                                            <div className="mt-3 pt-3 border-t border-gray-200/60 dark:border-white/10 space-y-3">
                                                {dayActivities.length > 0 && (
                                                    <div className="space-y-2">
                                                        {dayActivities.map((act) => {
                                                            const mom =
                                                                DAY_MOMENTS.find((m) => m.id === act.moment) ||
                                                                DAY_MOMENTS[0];
                                                            return (
                                                                <div
                                                                    key={act.id}
                                                                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl ${
                                                                        isGlass ? 'bg-white/5' : 'bg-gray-50'
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleToggleActivity(act.id)}
                                                                            className="min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
                                                                        >
                                                                            {act.done ? (
                                                                                <CheckCircle2
                                                                                    size={18}
                                                                                    className="text-emerald-500"
                                                                                />
                                                                            ) : (
                                                                                <Circle size={18} className={subText} />
                                                                            )}
                                                                        </button>
                                                                        <div className="min-w-0">
                                                                            <p
                                                                                className={`text-xs font-bold ${
                                                                                    act.done ? 'line-through opacity-60' : ''
                                                                                }`}
                                                                            >
                                                                                {mom.emoji} {mom.label}: {act.title}
                                                                            </p>
                                                                            {act.note && (
                                                                                <p className={`text-[11px] ${subText}`}>
                                                                                    {act.note}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteActivity(act.id)}
                                                                        className="text-rose-500 p-1.5"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                                                    <select
                                                        value={draft.moment}
                                                        onChange={(e) =>
                                                            setActInputs((prev) => ({
                                                                ...prev,
                                                                [day.dayNumber]: { ...draft, moment: e.target.value },
                                                            }))
                                                        }
                                                        className={inputClass}
                                                    >
                                                        {DAY_MOMENTS.map((m) => (
                                                            <option key={m.id} value={m.id} className="text-gray-900">
                                                                {m.emoji} {m.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <input
                                                        type="text"
                                                        placeholder="Actividad o paseo..."
                                                        value={draft.title}
                                                        onChange={(e) =>
                                                            setActInputs((prev) => ({
                                                                ...prev,
                                                                [day.dayNumber]: { ...draft, title: e.target.value },
                                                            }))
                                                        }
                                                        className={`${inputClass} md:col-span-2`}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAddActivity(day.dayNumber)}
                                                        className="px-3 py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold min-h-[42px] flex items-center justify-center gap-1"
                                                    >
                                                        <Clock size={14} /> Agregar
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* TAB 4: EQUIPAJE / TO-DO POR PERSONA */}
                    {activeTab === 'equipaje' && (
                        <div className="space-y-4">
                            {/* Pills por persona */}
                            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                                {peopleGroups.map((group) => {
                                    const items = (activeTrip.packingList || []).filter(
                                        (i) => i.personKey === group.key
                                    );
                                    const done = items.filter((i) => i.checked).length;
                                    return (
                                        <button
                                            key={group.key}
                                            type="button"
                                            onClick={() => setSelectedPersonKey(group.key)}
                                            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 min-h-[44px] transition-all ${
                                                selectedPersonKey === group.key
                                                    ? 'bg-cyan-600 text-white shadow-md'
                                                    : isGlass
                                                    ? 'bg-white/10 text-white/75'
                                                    : 'bg-white border border-gray-200 text-gray-700'
                                            }`}
                                        >
                                            <Luggage size={14} />
                                            <span>{group.label}</span>
                                            <span className="opacity-75 text-[10px]">
                                                ({done}/{items.length})
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className={cardClass}>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                    <h3 className="text-sm font-bold">
                                        Lista de {peopleGroups.find((g) => g.key === selectedPersonKey)?.label}
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={handleLoadTemplate}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                                            isGlass
                                                ? 'bg-cyan-500/20 text-cyan-200'
                                                : 'bg-cyan-50 text-cyan-700 hover:bg-cyan-100'
                                        }`}
                                    >
                                        <Sparkles size={13} /> Cargar esenciales sugeridos
                                    </button>
                                </div>

                                <form onSubmit={handleAddPackingItem} className="flex gap-2 mb-4">
                                    <input
                                        type="text"
                                        placeholder="Agregar cosa para llevar..."
                                        value={newPackText}
                                        onChange={(e) => setNewPackText(e.target.value)}
                                        className={inputClass}
                                    />
                                    <button
                                        type="submit"
                                        className="px-4 rounded-xl bg-cyan-600 text-white font-bold text-xs min-h-[44px] shrink-0"
                                    >
                                        Agregar
                                    </button>
                                </form>

                                <div className="space-y-1.5">
                                    {(activeTrip.packingList || [])
                                        .filter((i) => i.personKey === selectedPersonKey)
                                        .map((item) => (
                                            <div
                                                key={item.id}
                                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl ${
                                                    isGlass ? 'bg-white/5' : 'bg-gray-50'
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => handleTogglePackingItem(item.id)}
                                                    className="flex items-center gap-3 flex-1 text-left min-h-[40px]"
                                                >
                                                    {item.checked ? (
                                                        <CheckCircle2 size={19} className="text-emerald-500 shrink-0" />
                                                    ) : (
                                                        <Circle size={19} className={`${subText} shrink-0`} />
                                                    )}
                                                    <span
                                                        className={`text-sm ${
                                                            item.checked ? 'line-through opacity-60' : 'font-medium'
                                                        }`}
                                                    >
                                                        {item.text}
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label="Eliminar ítem"
                                                    onClick={() => handleDeletePackingItem(item.id)}
                                                    className="text-rose-500 p-2"
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        ))}
                                    {(activeTrip.packingList || []).filter((i) => i.personKey === selectedPersonKey)
                                        .length === 0 && (
                                        <p className={`text-xs text-center py-6 ${subText}`}>
                                            Lista vacía. Agregá ítems arriba o tocá "Cargar esenciales sugeridos".
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Modal Crear/Editar Viaje */}
            <VacationFormModal
                isOpen={isTripModalOpen}
                onClose={() => {
                    setIsTripModalOpen(false);
                    setEditingTrip(null);
                }}
                onSave={handleSaveTrip}
                initialData={editingTrip}
            />

            {/* Confirmación Eliminar Viaje */}
            {confirmDeleteTrip && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div
                        className={`w-full max-w-sm rounded-3xl p-5 border shadow-2xl ${
                            isGlass ? 'bg-[#17153b] border-white/15 text-white' : 'bg-white border-gray-100 text-gray-800'
                        }`}
                    >
                        <h4 className="font-bold text-base mb-1">¿Eliminar este viaje?</h4>
                        <p className={`text-xs mb-4 ${subText}`}>
                            Se borrarán todos los gastos, días y listas de "{activeTrip?.title}".
                        </p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmDeleteTrip(false)}
                                className={`flex-1 py-2.5 rounded-xl text-xs font-bold min-h-[44px] ${
                                    isGlass ? 'bg-white/10' : 'bg-gray-100 text-gray-700'
                                }`}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteTrip}
                                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold min-h-[44px]"
                            >
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
