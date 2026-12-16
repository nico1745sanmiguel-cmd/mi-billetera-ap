import React, { useMemo, useEffect, useState, memo, useCallback } from 'react';
import { Users, LogOut, AlertCircle, Moon, Sun, Monitor, RefreshCw, Bell, Puzzle, Maximize2, Minimize2, GripVertical, MoreVertical, Palette } from 'lucide-react';
import { useWidgetSizes } from '../../hooks/useWidgetSizes';
import { useNavigate } from 'react-router-dom';
import { db, auth } from '../../firebase';
import { doc, updateDoc, arrayUnion, arrayRemove, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { formatMoney } from '../../utils';
import FinancialTarget from './FinancialTarget';
import { useDragReorder } from '../../hooks/useDragReorder';
import { calcularProporciones, getLatestSalary } from '../../utils/salaryUtils';
import { buildCardsWithDebt, formatMonthKey } from '../../utils/cardDebtUtils';
import {
    AGENDA_MAX_ITEMS,
    DEFAULT_WIDGET_ORDER,
    CRITICAL_DUE_DAY_THRESHOLD,
    CACHE_KEYS,
    WIDGET_SIZE_FIXED,
} from '../../config/constants';
import { getCache, setCache } from '../../utils/cache';
import { useUI } from '../../context/UIContext';
import { useAuth } from '../../context/AuthContext';
import { useCards } from '../../context/CardsContext';
import { useSupermarket } from '../../context/SupermarketContext';
import { useServices } from '../../context/ServicesContext';
import { useVacations } from '../../context/VacationsContext';
import { calculateVacationBudgetSummary, doesVacationApplyToMonth } from '../../utils/vacationUtils';
import { savePreferences } from '../../services/preferencesService';

const SplitSummaryWidget = React.lazy(() => import('./Widgets/SplitSummaryWidget'));
const SavingsWidget = React.lazy(() => import('./Widgets/SavingsWidget'));
const CardsWidget = React.lazy(() => import('./Widgets/CardsWidget'));
const AgendaWidget = React.lazy(() => import('./Widgets/AgendaWidget'));
const SuperActionsWidget = React.lazy(() => import('./Widgets/SuperActionsWidget'));
const NotificationsModal = React.lazy(() => import('./Widgets/NotificationsModal'));
const MobilityWidget = React.lazy(() => import('./Widgets/MobilityWidget'));
const SalaryWidget = React.lazy(() => import('./Widgets/SalaryWidget'));
const PlannerWidget = React.lazy(() => import('./Widgets/PlannerWidget'));
const VacationsWidget = React.lazy(() => import('./Widgets/VacationsWidget'));
const SkinsModal = React.lazy(() => import('./Skins/SkinsModal'));
const WPTileGrid = React.lazy(() => import('./Skins/WindowsPhone/WPTileGrid'));
import { isModuleEnabled } from '../../utils/modulesUtils';

import UserMenu from './UserMenu';
import ThemeSelector from './ThemeSelector';
import CriticalAlert from './CriticalAlert';
import SkeletonDashboard from '../UI/SkeletonDashboard';
import DesktopDashboardHeader from '../Layout/DesktopDashboardHeader';
import { WidgetGrid, DesktopWidgetGrid } from './WidgetSystem';


const handleCacheRefresh = async () => {
    if ('serviceWorker' in navigator) {
        try {
            const registrations = await navigator.serviceWorker.getRegistrations();
            await Promise.all(registrations.map(registration => registration.unregister()));
        } catch (e) {
            console.error("Error al desregistrar SW:", e);
        }
    }
    if ('caches' in window) {
        try {
            const cacheNames = await caches.keys();
            await Promise.all(
                cacheNames.map(cacheName => caches.delete(cacheName))
            );
        } catch (e) {
            console.error("Error al vaciar cachés:", e);
        }
    }
    window.location.href = window.location.origin + window.location.pathname + '?t=' + Date.now();
};

const getInitialOrder = () => {
    const saved = getCache(CACHE_KEYS.WIDGET_ORDER, null);
    const legacy = localStorage.getItem('widget_order');
    let raw = saved;
    if (!raw && legacy) {
        try { raw = JSON.parse(legacy); } catch (e) { console.error("Error leyendo legacy widget_order", e); }
    }
    if (Array.isArray(raw) && raw.length > 0) {
        try {
            const validKeys = raw.filter(k => DEFAULT_WIDGET_ORDER.includes(k));
            const unique = [...new Set(validKeys)];
            const missing = DEFAULT_WIDGET_ORDER.filter(k => !unique.includes(k));
            const merged = [...unique, ...missing];
            if (merged.length === DEFAULT_WIDGET_ORDER.length) return merged;
        } catch (e) { console.error("Error procesando orden", e); }
    }
    return DEFAULT_WIDGET_ORDER;
};



const THEME_OPTIONS = [
    { key: 'light',  label: 'Día',     Icon: Sun     },
    { key: 'dark',   label: 'Noche',   Icon: Moon    },
    { key: 'system', label: 'Sistema', Icon: Monitor },
];

const EMPTY_ARRAY = [];
const Home = memo(({ onLogout, notifications = EMPTY_ARRAY, onCardClick }) => {
    const { privacyMode, currentDate, isGlass, theme, setTheme, skin, setSkin, showToast } = useUI();
    const navigate = useNavigate();
    const { user, userData, householdMembers } = useAuth();
    const householdId = userData?.householdId;
    const { cards, transactions } = useCards();
    const { superItems: supermarketItems, freshItems } = useSupermarket();
    const { services } = useServices();
    const { vacations } = useVacations();
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
    const [isSkinsOpen, setIsSkinsOpen] = useState(false);

    const unreadNotifsCount = useMemo(() => {
        if (!user || !notifications) return 0;
        return notifications.filter(n => !n.readBy?.includes(user.uid)).length;
    }, [notifications, user]);

    const handleMarkAsRead = async (notifId) => {
        if (!user?.uid || !householdId) return;
        try {
            const notifRef = doc(db, 'households', householdId, 'notifications', notifId);
            await updateDoc(notifRef, {
                readBy: arrayUnion(user.uid)
            });
        } catch(e) { console.error("Error al marcar como leido", e); }
    };

    const targetMonthKey = useMemo(() => formatMonthKey(currentDate), [currentDate]);
    const targetMonthVal = useMemo(() => currentDate.getFullYear() * 12 + currentDate.getMonth(), [currentDate]);

    const openCardModal = (card) => {
        if (onCardClick) onCardClick(card);
    };

    const handleToggleAgendaPaid = useCallback(async (item) => {
        try {
            const collectionName = item.type === 'card_item' ? 'cards' : 'services';
            const ref = doc(db, collectionName, item.id);
            if (item.isPaid) {
                await updateDoc(ref, { paidPeriods: arrayRemove(targetMonthKey) });
            } else {
                await updateDoc(ref, { paidPeriods: arrayUnion(targetMonthKey) });
                if (householdId && auth.currentUser) {
                    try {
                        await addDoc(collection(db, 'households', householdId, 'notifications'), {
                            type: 'payment', itemName: item.name, amount: item.amount,
                            dueDate: item.day, itemType: item.type,
                            paidByUid: auth.currentUser.uid,
                            paidByName: auth.currentUser.displayName || 'Alguien',
                            createdAt: serverTimestamp(), readBy: [auth.currentUser.uid]
                        });
                    } catch (e) { console.error('Error saving notification', e); }
                }
            }
        } catch (error) {
            console.error('Error al actualizar estado de pago:', error);
            if (showToast) showToast('Error al actualizar el pago', 'error');
        }
    }, [targetMonthKey, householdId, showToast]);


    const { order, getDragProps, draggingItem, setOrder } = useDragReorder(getInitialOrder());
    useEffect(() => {
        setCache(CACHE_KEYS.WIDGET_ORDER, order);
        try {
            localStorage.setItem('widget_order', JSON.stringify(order));
        } catch (e) { console.error('Error guardando widget_order en localStorage:', e); }
        if (user?.uid) {
            savePreferences(user.uid, { widget_order: order });
        }
    }, [order, user?.uid]);

    const cardsWithDebt = useMemo(() => {
        return buildCardsWithDebt(cards || [], transactions || [], targetMonthKey, targetMonthVal);
    }, [cards, transactions, targetMonthKey, targetMonthVal]);

    const superData = useMemo(() => {
        const monthlyItems = (supermarketItems || []).filter(item => {
            if (item.month) return item.month === targetMonthKey;
            const realNow = new Date();
            const realKey = `${realNow.getFullYear()}-${String(realNow.getMonth() + 1).padStart(2, '0')}`;
            return targetMonthKey === realKey;
        });

        const rawBudget = monthlyItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
        const realSpent = monthlyItems.filter(i => i.checked).reduce((acc, item) => acc + (item.price * item.quantity), 0);
        const hasStartedShopping = monthlyItems.some(i => i.checked);

        // Ajuste: si ya empezamos a comprar (hay check), el presupuesto mensual se ajusta a lo gastado real
        const totalBudget = hasStartedShopping ? realSpent : rawBudget;

        const showAmount = hasStartedShopping ? realSpent : totalBudget;
        const label = hasStartedShopping ? 'En Carrito (Gastado)' : 'Presupuesto Estimado';
        const statusColor = hasStartedShopping ? 'text-gray-900' : 'text-gray-400';
        const percent = rawBudget > 0 ? (realSpent / rawBudget) * 100 : 0;

        return { totalBudget, realSpent, percent, showAmount, label, statusColor, rawBudget };
    }, [supermarketItems, targetMonthKey]);

    const agenda = useMemo(() => {
        const realServices = (services || []).map(s => ({ id: s.id, name: s.name, amount: s.amount, day: s.day, isPaid: s.paidPeriods?.includes(targetMonthKey) || false, type: 'service' }));
        const cardServices = (cardsWithDebt || []).flatMap(c => c.currentDebt > 0 ? [{
            id: c.id,
            name: c.name,
            amount: c.currentDebt,
            day: c.dueDay || 10,
            isPaid: c.paidPeriods?.includes(targetMonthKey) || false,
            type: 'card_item',
            bank: c.bank
        }] : []);

        return [...realServices, ...cardServices]
            .sort((a, b) => a.day - b.day)
            .filter(item => !item.isPaid)
            .slice(0, AGENDA_MAX_ITEMS);
    }, [services, cardsWithDebt, targetMonthKey]);

    const superEnabled = isModuleEnabled('supermarket');
    const vacationsEnabled = isModuleEnabled('vacations');
    const vacationsMonthTotals = useMemo(() => {
        if (!vacationsEnabled || !vacations || vacations.length === 0) {
            return { need: 0, paid: 0 };
        }
        return vacations
            .filter((v) => doesVacationApplyToMonth(v, targetMonthKey))
            .reduce(
                (acc, v) => {
                    const s = calculateVacationBudgetSummary(v);
                    return {
                        need: acc.need + s.effectiveNeed,
                        paid: acc.paid + s.expensesTotalPaid,
                    };
                },
                { need: 0, paid: 0 }
            );
    }, [vacationsEnabled, vacations, targetMonthKey]);

    const totalNeed = (services || []).reduce((acc, s) => acc + (Number(s.amount) || 0), 0) + (cardsWithDebt || []).reduce((acc, c) => acc + (Number(c.currentDebt) || 0), 0) + (superEnabled ? (Number(superData.totalBudget) || 0) : 0) + vacationsMonthTotals.need;
    const totalPaid = (services || []).filter(s => s.paidPeriods?.includes(targetMonthKey)).reduce((acc, s) => acc + (Number(s.amount) || 0), 0) + (cardsWithDebt || []).filter(c => c.paidPeriods?.includes(targetMonthKey)).reduce((acc, c) => acc + (Number(c.currentDebt) || 0), 0) + (superEnabled ? (Number(superData.realSpent) || 0) : 0) + vacationsMonthTotals.paid;
    const showMoney = (amount) => privacyMode ? '****' : formatMoney(amount);

    const criticalAlert = useMemo(() => {
        const firstItem = agenda[0];
        if (firstItem && firstItem.day <= CRITICAL_DUE_DAY_THRESHOLD) {
            return {
                active: true,
                msg: `Vencimiento próx: ${firstItem.name} (Día ${firstItem.day})`,
                amount: firstItem.amount,
                itemType: firstItem.type,
                itemName: firstItem.name
            };
        }
        return { active: false };
    }, [agenda]);

    const splitData = useMemo(() => {
        if (!householdMembers || householdMembers.length < 2) return null;
        const allHaveSalary = householdMembers.every(m => getLatestSalary(m.salaryHistory) > 0);
        if (!allHaveSalary) return null;

        const proporciones = calcularProporciones(householdMembers.map(m => ({
            uid: m.uid,
            displayName: m.displayName,
            photoURL: m.photoURL,
            salaryHistory: m.salaryHistory || []
        })));

        const sharedServicesTotal = (services || []).filter(s => s.isShared !== false).reduce((acc, s) => acc + Number(s.amount || 0), 0);
        const sharedCardsTotal = (cardsWithDebt || []).filter(c => c.isShared !== false).reduce((acc, c) => acc + Number(c.currentDebt || 0), 0);
        
        const sharedSuperItems = (supermarketItems || []).filter(i => i.month === targetMonthKey && i.isShared !== false);
        const hasStartedSharedSuper = sharedSuperItems.some(i => i.checked);
        const sharedSuperTotal = hasStartedSharedSuper 
            ? sharedSuperItems.filter(i => i.checked).reduce((acc, i) => acc + Number((i.price || 0) * (i.quantity || 1)), 0)
            : sharedSuperItems.reduce((acc, i) => acc + Number((i.price || 0) * (i.quantity || 1)), 0);

        const sharedFreshTotal = (freshItems || []).filter(i => i.month === targetMonthKey && i.isShared !== false).reduce((acc, i) => acc + (Number(i.total) || 0), 0);
        
        const grandTotal = sharedServicesTotal + sharedCardsTotal + sharedSuperTotal + sharedFreshTotal;

        const breakdown = proporciones.map(p => ({
            uid: p.uid,
            displayName: p.displayName,
            photoURL: p.photoURL,
            salary: p.salary,
            proportion: p.proportion,
            percentage: p.percentage,
            aporte: Math.round(grandTotal * p.proportion)
        }));

        return { grandTotal, breakdown, proporciones };
    }, [householdMembers, services, cardsWithDebt, supermarketItems, freshItems, targetMonthKey]);

    const { getSize, toggleSize } = useWidgetSizes(user?.uid);

    const WIDGETS = {
        ...(isModuleEnabled('planner') ? { target: () => (
            <div className={`h-full flex flex-col transition-all duration-300 ${privacyMode ? 'opacity-50 blur-sm pointer-events-none select-none' : 'opacity-100'}`}>
                <FinancialTarget
                    totalNeed={totalNeed}
                    totalPaid={totalPaid}
                    privacyMode={privacyMode}
                    services={services}
                    cardsWithDebt={cardsWithDebt}
                    superData={superEnabled ? superData : null}
                    targetMonthKey={targetMonthKey}
                    showStats={isModuleEnabled('stats')}
                    onNavigateStats={() => navigate('/stats')}
                />
                {privacyMode && <div className="absolute inset-0 flex items-center justify-center font-bold text-gray-500 z-10">Vista Privada</div>}
            </div>
        ) } : {}),
        ...(isModuleEnabled('savings') ? { savings_summary: (size) => <SavingsWidget setView={(path) => navigate(`/${path}`)} privacyMode={privacyMode} size={size} /> } : {}),
        ...(isModuleEnabled('mobility') ? { mobility: (size) => <MobilityWidget setView={(path) => navigate(`/${path}`)} currentDate={currentDate} privacyMode={privacyMode} size={size} /> } : {}),
        ...(isModuleEnabled('salary') ? { salary: (size) => <SalaryWidget setView={(path) => navigate(`/${path}`)} privacyMode={privacyMode} size={size} /> } : {}),
        ...(isModuleEnabled('household') ? { split_summary: (size) => <SplitSummaryWidget setView={(path) => navigate(`/${path}`)} householdMembers={householdMembers} currentDate={currentDate} privacyMode={privacyMode} user={user} size={size} targetMonthKey={targetMonthKey} targetMonthVal={targetMonthVal} /> } : {}),
        ...(isModuleEnabled('cards') ? { cards: (size) => <CardsWidget cards={cards} targetMonthKey={targetMonthKey} privacyMode={privacyMode} onCardClick={openCardModal} size={size} /> } : {}),
        ...(isModuleEnabled('agenda') ? { agenda: (size) => <AgendaWidget currentDate={currentDate} privacyMode={privacyMode} setView={(path) => navigate(`/${path}`)} onTogglePaid={handleToggleAgendaPaid} size={size} targetMonthKey={targetMonthKey} targetMonthVal={targetMonthVal} /> } : {}),
        ...(isModuleEnabled('supermarket') ? { super_actions: (size) => <SuperActionsWidget size={size} privacyMode={privacyMode} setView={(path) => navigate(`/${path}`)} targetMonthKey={targetMonthKey} /> } : {}),
        ...(isModuleEnabled('planner') ? { planner_access: (size) => <PlannerWidget setView={(path) => navigate(`/${path}`)} size={size} /> } : {}),
        ...(isModuleEnabled('vacations') ? { vacations: (size) => <VacationsWidget setView={(path) => navigate(`/${path}`)} size={size} privacyMode={privacyMode} targetMonthKey={targetMonthKey} /> } : {}),
    };

    // Normalizar: widgets que no son función se envuelven para API uniforme
    const getWidgetNode = (key, size) => {
        const w = WIDGETS[key];
        if (!w) return null;
        return typeof w === 'function' ? w(size) : w;
    };

    return (
        <>
            {/* ══ HEADER DESKTOP (sticky, reemplaza Navbar en /dashboard) ══ */}
            <DesktopDashboardHeader
                unreadNotifsCount={unreadNotifsCount}
                onLogout={onLogout}
                setIsNotificationsOpen={setIsNotificationsOpen}
                setIsSkinsOpen={setIsSkinsOpen}
            />

            {/* ══ CONTENIDO DEL DASHBOARD ══ */}
            <div className="space-y-6 animate-fade-in pb-8">

                {/* Saludo + UserMenu — solo mobile */}
                <div className="flex md:hidden justify-between items-center px-2 pt-2">
                    <div className="flex flex-col">
                        <span className="text-xs text-gray-400 dark:text-white/70 font-bold uppercase tracking-wider">Tu Panel</span>
                        <h1 className="text-xl font-bold text-gray-800 dark:text-white">
                            Hola, {user?.displayName?.split(' ')[0] || 'Usuario'} 👋
                        </h1>
                    </div>
                    <UserMenu
                        user={user}
                        unreadNotifsCount={unreadNotifsCount}
                        onLogout={onLogout}
                        setIsNotificationsOpen={setIsNotificationsOpen}
                        setIsSkinsOpen={setIsSkinsOpen}
                        isModuleEnabled={isModuleEnabled}
                    />
                </div>

                <CriticalAlert criticalAlert={criticalAlert} showMoney={showMoney} />

                {skin === 'windowsphone' ? (
                    <React.Suspense fallback={<SkeletonDashboard isGlass={isGlass} />}>
                        <WPTileGrid
                            navigate={navigate}
                            privacyMode={privacyMode}
                            showMoney={showMoney}
                            totalNeed={totalNeed}
                            totalPaid={totalPaid}
                            cardsWithDebt={cardsWithDebt}
                            agenda={agenda}
                            services={services}
                            superData={superData}
                            currentDate={currentDate}
                            splitData={splitData}
                        />
                    </React.Suspense>
                ) : (
                    <React.Suspense fallback={<SkeletonDashboard isGlass={isGlass} />}>
                        {/* MOBILE — lista vertical */}
                        <div className="md:hidden">
                            <WidgetGrid
                                order={order}
                                getWidgetNode={getWidgetNode}
                                getSize={getSize}
                                toggleSize={toggleSize}
                                getDragProps={getDragProps}
                                draggingItem={draggingItem}
                            />
                        </div>

                        {/* DESKTOP — 2 columnas */}
                        <DesktopWidgetGrid
                            order={order}
                            getWidgetNode={getWidgetNode}
                            getSize={getSize}
                            toggleSize={toggleSize}
                            getDragProps={getDragProps}
                            draggingItem={draggingItem}
                        />
                    </React.Suspense>
                )}

                <ThemeSelector theme={theme} setTheme={setTheme} isGlass={isGlass} />

                <button aria-label="Actualizar aplicación y recargar datos" type="button"
                    onClick={handleCacheRefresh}
                    className="w-full py-4 mt-3 rounded-full border border-gray-100 dark:border-white/10 text-gray-400 dark:text-white/40 text-xs font-bold uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-white/5 hover:text-gray-600 dark:hover:text-white/80 transition-all flex items-center justify-center gap-2 group min-h-[44px]"
                >
                    <RefreshCw size={16} className="group-hover:rotate-180 transition-transform duration-500 ease-out" />
                    <span>Actualizar Aplicación</span>
                </button>

                {isNotificationsOpen && (
                    <NotificationsModal
                        notifications={notifications}
                        user={user}
                        privacyMode={privacyMode}
                        setIsNotificationsOpen={setIsNotificationsOpen}
                        handleMarkAsRead={handleMarkAsRead}
                        showToast={showToast}
                    />
                )}

                {isSkinsOpen && (
                    <React.Suspense fallback={null}>
                        <SkinsModal
                            isOpen={isSkinsOpen}
                            onClose={() => setIsSkinsOpen(false)}
                            currentSkin={skin}
                            onSelectSkin={setSkin}
                        />
                    </React.Suspense>
                )}
            </div>
        </>
    );
});

export default Home;