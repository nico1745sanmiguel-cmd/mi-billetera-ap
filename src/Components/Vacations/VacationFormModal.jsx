import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Calendar, MapPin, Wallet, Users, Plus, Trash2, Home, AlertCircle } from 'lucide-react';
import { useUI } from '../../context/UIContext';
import { getMonthKeyFromDate, getTripDaysCount, formatMonthLabel } from '../../utils/vacationUtils';

const LODGING_TYPES = [
    { id: 'casa', label: 'Casa / Depto', emoji: '🏠' },
    { id: 'camping', label: 'Camping', emoji: '⛺' },
    { id: 'cabana', label: 'Cabaña', emoji: '🏡' },
    { id: 'hotel', label: 'Hotel / Posada', emoji: '🏨' },
    { id: 'none', label: 'Sin definir', emoji: '—' },
];

export default function VacationFormModal({ isOpen, onClose, onSave, initialData = null }) {
    const { isGlass } = useUI();

    const todayStr = new Date().toISOString().slice(0, 10);
    const [title, setTitle] = useState('');
    const [destination, setDestination] = useState('');
    const [startDate, setStartDate] = useState(todayStr);
    const [endDate, setEndDate] = useState(todayStr);
    const [impactMonth, setImpactMonth] = useState(todayStr.slice(0, 7));
    const [manualImpactMonth, setManualImpactMonth] = useState(false);
    const [includeInMonthlyBudget, setIncludeInMonthlyBudget] = useState(true);
    const [dailyBudget, setDailyBudget] = useState('');
    const [lodgingType, setLodgingType] = useState('casa');
    const [lodgingPriceMode, setLodgingPriceMode] = useState('total'); // 'total' | 'night'
    const [lodgingAmount, setLodgingAmount] = useState('');
    const [extraTravelers, setExtraTravelers] = useState([]);
    const [newTraveler, setNewTraveler] = useState('');
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setErrorMsg('');
        if (initialData) {
            setTitle(initialData.title || '');
            setDestination(initialData.destination || '');
            setStartDate(initialData.startDate || todayStr);
            setEndDate(initialData.endDate || initialData.startDate || todayStr);
            const autoMonth = getMonthKeyFromDate(initialData.startDate || todayStr);
            const savedMonth = initialData.impactMonth || autoMonth;
            setImpactMonth(savedMonth);
            setManualImpactMonth(savedMonth !== autoMonth);
            setIncludeInMonthlyBudget(initialData.includeInMonthlyBudget !== false);
            setDailyBudget(initialData.dailyBudget ? String(initialData.dailyBudget) : '');
            setLodgingType(initialData.lodgingType || 'none');
            setLodgingPriceMode('total');
            setLodgingAmount('');
            setExtraTravelers(Array.isArray(initialData.extraTravelers) ? initialData.extraTravelers : []);
        } else {
            setTitle('');
            setDestination('');
            setStartDate(todayStr);
            setEndDate(todayStr);
            setImpactMonth(todayStr.slice(0, 7));
            setManualImpactMonth(false);
            setIncludeInMonthlyBudget(true);
            setDailyBudget('');
            setLodgingType('casa');
            setLodgingPriceMode('total');
            setLodgingAmount('');
            setExtraTravelers([]);
        }
        setNewTraveler('');
    }, [isOpen, initialData, todayStr]);

    if (!isOpen) return null;

    const handleStartDateChange = (val) => {
        setStartDate(val);
        if (!endDate || val > endDate) {
            setEndDate(val);
        }
        if (!manualImpactMonth && val) {
            setImpactMonth(getMonthKeyFromDate(val));
        }
    };

    const handleAddTraveler = () => {
        const clean = newTraveler.trim();
        if (!clean || extraTravelers.includes(clean)) return;
        setExtraTravelers((prev) => [...prev, clean]);
        setNewTraveler('');
    };

    const handleRemoveTraveler = (name) => {
        setExtraTravelers((prev) => prev.filter((t) => t !== name));
    };

    const daysCount = getTripDaysCount(startDate, endDate);
    const nightsCount = Math.max(1, daysCount - 1);
    const parsedLodging = Math.max(0, Number(lodgingAmount) || 0);
    const totalLodging = lodgingPriceMode === 'night' ? parsedLodging * nightsCount : parsedLodging;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        if (!title.trim() || !startDate) {
            setErrorMsg('Completá el nombre del viaje y la fecha de salida.');
            return;
        }
        setSaving(true);
        try {
            const initialExpenses = [];
            if (!initialData && lodgingType !== 'none' && totalLodging > 0) {
                const selectedLodging = LODGING_TYPES.find((l) => l.id === lodgingType);
                const label = selectedLodging ? selectedLodging.label : 'Hospedaje';
                initialExpenses.push({
                    id: `${Date.now()}_lodging`,
                    description: `${label} (${nightsCount} ${nightsCount === 1 ? 'noche' : 'noches'})`,
                    category: 'alojamiento',
                    estimatedAmount: totalLodging,
                    actualAmount: 0,
                    paid: false,
                    paidByUid: '',
                    dayNumber: null,
                });
            }

            await onSave({
                title: title.trim(),
                destination: destination.trim(),
                startDate,
                endDate: endDate && endDate >= startDate ? endDate : startDate,
                impactMonth: impactMonth || getMonthKeyFromDate(startDate),
                includeInMonthlyBudget,
                dailyBudget: Math.max(0, Number(dailyBudget) || 0),
                lodgingType,
                extraTravelers,
                ...(!initialData ? { initialExpenses } : {}),
            });
            onClose();
        } catch (err) {
            console.error('Error guardando viaje:', err);
            const msg = err?.code === 'permission-denied'
                ? 'Sin permisos en Firestore. Falta desplegar las reglas de seguridad (firestore.rules).'
                : err?.message || 'No se pudo guardar el viaje. Revisá tu conexión e intentá de nuevo.';
            setErrorMsg(msg);
        } finally {
            setSaving(false);
        }
    };

    const inputClass = `w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none transition-all ${
        isGlass
            ? 'bg-white/10 border-white/15 text-white placeholder-white/40 focus:border-cyan-400'
            : 'bg-gray-50 border-gray-200 text-gray-800 placeholder-gray-400 focus:border-cyan-500 focus:bg-white'
    }`;
    const labelClass = `block text-xs font-semibold mb-1.5 ${isGlass ? 'text-white/75' : 'text-gray-600'}`;

    const modalContent = (
        <div className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="min-h-full flex items-center justify-center p-4 pt-12 pb-8">
                <div
                    className={`w-full max-w-lg rounded-3xl p-5 md:p-6 max-h-[84vh] overflow-y-auto shadow-2xl border ${
                        isGlass ? 'bg-[#17153b] border-white/15 text-white' : 'bg-white border-gray-100 text-gray-800'
                    }`}
                >
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-lg font-bold">{initialData ? 'Editar Viaje' : 'Planificar Nuevo Viaje'}</h3>
                            <p className={`text-xs ${isGlass ? 'text-white/60' : 'text-gray-500'}`}>
                                Definí fechas, hospedaje y el mes en que impacta en el presupuesto
                            </p>
                        </div>
                        <button
                            type="button"
                            aria-label="Cerrar modal"
                            onClick={onClose}
                            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                                isGlass ? 'hover:bg-white/10 text-white/70' : 'hover:bg-gray-100 text-gray-500'
                            }`}
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-semibold flex items-start gap-2">
                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className={labelClass}>Nombre del viaje *</label>
                            <input
                                type="text"
                                required
                                placeholder="Ej: Vacaciones de Verano 2027"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <span className="inline-flex items-center gap-1.5">
                                    <MapPin size={13} /> Destino
                                </span>
                            </label>
                            <input
                                type="text"
                                placeholder="Ej: Bariloche / Costa Atlántica"
                                value={destination}
                                onChange={(e) => setDestination(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className={labelClass}>
                                    <span className="inline-flex items-center gap-1.5">
                                        <Calendar size={13} /> Fecha de salida *
                                    </span>
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={startDate}
                                    onChange={(e) => handleStartDateChange(e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Fecha de regreso *</label>
                                <input
                                    type="date"
                                    required
                                    min={startDate}
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                        </div>

                        {/* HOSPEDAJE / ALQUILER (solo en creación rápida, o editable luego en Gastos) */}
                        {!initialData && (
                            <div
                                className={`rounded-2xl p-3.5 border space-y-3 ${
                                    isGlass ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200/80'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold inline-flex items-center gap-1.5">
                                        <Home size={14} className="text-cyan-500" /> Hospedaje / Alquiler
                                    </span>
                                    <span className={`text-[11px] ${isGlass ? 'text-white/60' : 'text-gray-500'}`}>
                                        {nightsCount} {nightsCount === 1 ? 'noche' : 'noches'}
                                    </span>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    {LODGING_TYPES.map((lt) => (
                                        <button
                                            key={lt.id}
                                            type="button"
                                            onClick={() => setLodgingType(lt.id)}
                                            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                                lodgingType === lt.id
                                                    ? 'bg-cyan-600 text-white shadow-sm'
                                                    : isGlass
                                                    ? 'bg-white/10 text-white/75'
                                                    : 'bg-white border border-gray-200 text-gray-700'
                                            }`}
                                        >
                                            {lt.emoji} {lt.label}
                                        </button>
                                    ))}
                                </div>

                                {lodgingType !== 'none' && (
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${isGlass ? 'text-white/70' : 'text-gray-600'}`}>
                                                Cómo presupuestar
                                            </label>
                                            <select
                                                value={lodgingPriceMode}
                                                onChange={(e) => setLodgingPriceMode(e.target.value)}
                                                className={inputClass}
                                            >
                                                <option value="total" className="text-gray-900">
                                                    Total estadía
                                                </option>
                                                <option value="night" className="text-gray-900">
                                                    Por noche (×{nightsCount})
                                                </option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className={`block text-[11px] font-semibold mb-1 ${isGlass ? 'text-white/70' : 'text-gray-600'}`}>
                                                {lodgingPriceMode === 'night' ? 'Precio por noche ($)' : 'Precio total ($)'}
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Ej: 350000"
                                                value={lodgingAmount}
                                                onChange={(e) => setLodgingAmount(e.target.value)}
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>
                                )}

                                {lodgingType !== 'none' && totalLodging > 0 && (
                                    <p className={`text-[11px] font-semibold ${isGlass ? 'text-cyan-300' : 'text-cyan-700'}`}>
                                        Se agregará automáticamente a Gastos: ${totalLodging.toLocaleString('es-AR')}
                                    </p>
                                )}
                            </div>
                        )}

                        <div
                            className={`rounded-2xl p-3.5 border ${
                                isGlass ? 'bg-cyan-500/10 border-cyan-400/25' : 'bg-cyan-50 border-cyan-200/70'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-3 mb-2">
                                <div>
                                    <p className={`text-xs font-bold ${isGlass ? 'text-cyan-200' : 'text-cyan-900'}`}>
                                        Duración: {daysCount} {daysCount === 1 ? 'día' : 'días'}
                                    </p>
                                    <p className={`text-[11px] ${isGlass ? 'text-cyan-200/70' : 'text-cyan-700'}`}>
                                        Solo suma al presupuesto general en el mes elegido abajo
                                    </p>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={includeInMonthlyBudget}
                                        onChange={(e) => setIncludeInMonthlyBudget(e.target.checked)}
                                        className="w-4 h-4 rounded accent-cyan-600"
                                    />
                                    <span>Incluir en mes</span>
                                </label>
                            </div>

                            {includeInMonthlyBudget && (
                                <div className="mt-2">
                                    <label className={labelClass}>
                                        Mes de impacto en presupuesto ({formatMonthLabel(impactMonth)})
                                    </label>
                                    <input
                                        type="month"
                                        value={impactMonth}
                                        onChange={(e) => {
                                            setImpactMonth(e.target.value);
                                            setManualImpactMonth(true);
                                        }}
                                        className={inputClass}
                                    />
                                </div>
                            )}
                        </div>

                        <div>
                            <label className={labelClass}>
                                <span className="inline-flex items-center gap-1.5">
                                    <Wallet size={13} /> Presupuesto diario extra (comida/salidas por día)
                                </span>
                            </label>
                            <input
                                type="number"
                                min="0"
                                step="100"
                                placeholder="Ej: 45000 (opcional)"
                                value={dailyBudget}
                                onChange={(e) => setDailyBudget(e.target.value)}
                                className={inputClass}
                            />
                            {Number(dailyBudget) > 0 && (
                                <p className={`text-[11px] mt-1 ${isGlass ? 'text-white/60' : 'text-gray-500'}`}>
                                    Total presupuesto diario ({daysCount} días): ${(Number(dailyBudget) * daysCount).toLocaleString('es-AR')}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className={labelClass}>
                                <span className="inline-flex items-center gap-1.5">
                                    <Users size={13} /> Otros integrantes para el equipaje (hijos, mascotas, etc.)
                                </span>
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Nombre (ej: Sofi, Toby)"
                                    value={newTraveler}
                                    onChange={(e) => setNewTraveler(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddTraveler();
                                        }
                                    }}
                                    className={inputClass}
                                />
                                <button
                                    type="button"
                                    onClick={handleAddTraveler}
                                    className="px-3.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-sm flex items-center gap-1 shrink-0 min-h-[44px]"
                                >
                                    <Plus size={16} /> Agregar
                                </button>
                            </div>
                            {extraTravelers.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-2">
                                    {extraTravelers.map((name) => (
                                        <span
                                            key={name}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                                isGlass ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-700'
                                            }`}
                                        >
                                            {name}
                                            <button
                                                type="button"
                                                aria-label={`Quitar a ${name}`}
                                                onClick={() => handleRemoveTraveler(name)}
                                                className="text-rose-500 hover:text-rose-600"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className={`flex-1 py-3 rounded-xl font-semibold text-sm min-h-[44px] ${
                                    isGlass ? 'bg-white/10 hover:bg-white/15 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                                }`}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="flex-1 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-cyan-500 to-teal-600 text-white shadow-lg shadow-cyan-500/25 hover:opacity-95 disabled:opacity-50 min-h-[44px]"
                            >
                                {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Crear Viaje'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
