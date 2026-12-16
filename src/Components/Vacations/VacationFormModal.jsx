import React, { useState, useEffect } from 'react';
import { X, Calendar, MapPin, Wallet, Users, Plus, Trash2 } from 'lucide-react';
import { useUI } from '../../context/UIContext';
import { getMonthKeyFromDate, getTripDaysCount, formatMonthLabel } from '../../utils/vacationUtils';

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
    const [extraTravelers, setExtraTravelers] = useState([]);
    const [newTraveler, setNewTraveler] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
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

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!title.trim() || !startDate) return;
        setSaving(true);
        try {
            await onSave({
                title: title.trim(),
                destination: destination.trim(),
                startDate,
                endDate: endDate && endDate >= startDate ? endDate : startDate,
                impactMonth: impactMonth || getMonthKeyFromDate(startDate),
                includeInMonthlyBudget,
                dailyBudget: Math.max(0, Number(dailyBudget) || 0),
                extraTravelers,
            });
            onClose();
        } finally {
            setSaving(false);
        }
    };

    const daysCount = getTripDaysCount(startDate, endDate);
    const inputClass = `w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none transition-all ${
        isGlass
            ? 'bg-white/10 border-white/15 text-white placeholder-white/40 focus:border-cyan-400'
            : 'bg-gray-50 border-gray-200 text-gray-800 placeholder-gray-400 focus:border-cyan-500 focus:bg-white'
    }`;
    const labelClass = `block text-xs font-semibold mb-1.5 ${isGlass ? 'text-white/75' : 'text-gray-600'}`;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div
                className={`w-full max-w-lg rounded-3xl p-5 md:p-6 max-h-[90vh] overflow-y-auto shadow-2xl border ${
                    isGlass ? 'bg-[#17153b] border-white/15 text-white' : 'bg-white border-gray-100 text-gray-800'
                }`}
            >
                <div className="flex items-center justify-between mb-5">
                    <div>
                        <h3 className="text-lg font-bold">{initialData ? 'Editar Viaje' : 'Planificar Nuevo Viaje'}</h3>
                        <p className={`text-xs ${isGlass ? 'text-white/60' : 'text-gray-500'}`}>
                            Definí fechas, destino y el mes en que impacta en el presupuesto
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
    );
}
