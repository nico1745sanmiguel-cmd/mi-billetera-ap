import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { db } from '../firebase';
import {
    collection,
    onSnapshot,
    query,
    where,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp,
} from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { getCache, setCache } from '../utils/cache';
import { COLLECTIONS, CACHE_KEYS } from '../config/constants';
import { getMonthKeyFromDate } from '../utils/vacationUtils';

const VacationsContext = createContext();

export const useVacations = () => {
    const context = useContext(VacationsContext);
    if (!context) {
        throw new Error('useVacations must be used within a VacationsProvider');
    }
    return context;
};

export const VacationsProvider = ({ children }) => {
    const { user, userData, loadingUser } = useAuth();
    const [vacations, setVacations] = useState(() => getCache(CACHE_KEYS.VACATIONS, []));
    const [loading, setLoading] = useState(() => !getCache(CACHE_KEYS.VACATIONS, null));

    const uid = user?.uid;
    const householdId = userData?.householdId;

    useEffect(() => {
        if (loadingUser) {
            setLoading(true);
            return;
        }
        if (!uid) {
            setVacations([]);
            setLoading(false);
            return;
        }

        const queryField = householdId ? 'householdId' : 'userId';
        const queryValue = householdId || uid;

        const q = query(collection(db, COLLECTIONS.VACATIONS), where(queryField, '==', queryValue));
        const unsub = onSnapshot(
            q,
            (snap) => {
                const data = snap.docs
                    .map((d) => ({ id: d.id, ...d.data() }))
                    .sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
                setVacations(data);
                setLoading(false);
                setCache(CACHE_KEYS.VACATIONS, data);
            },
            (error) => {
                console.error(`Offline/Error for ${COLLECTIONS.VACATIONS}:`, error);
                setLoading(false);
            }
        );

        return () => unsub();
    }, [uid, householdId, loadingUser]);

    const createVacation = useCallback(
        async (payload) => {
            if (!uid) return null;
            const impactMonth = payload.impactMonth || getMonthKeyFromDate(payload.startDate);
            const newDoc = {
                title: payload.title?.trim() || 'Mis Vacaciones',
                destination: payload.destination?.trim() || '',
                startDate: payload.startDate || '',
                endDate: payload.endDate || payload.startDate || '',
                impactMonth,
                dailyBudget: Number(payload.dailyBudget) || 0,
                includeInMonthlyBudget: payload.includeInMonthlyBudget !== false,
                extraTravelers: Array.isArray(payload.extraTravelers) ? payload.extraTravelers : [],
                expenses: Array.isArray(payload.initialExpenses) ? payload.initialExpenses : [],
                itinerary: [],
                packingList: [],
                notes: payload.notes || '',
                userId: uid,
                ...(householdId ? { householdId } : {}),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            };
            const ref = await addDoc(collection(db, COLLECTIONS.VACATIONS), newDoc);
            return ref.id;
        },
        [uid, householdId]
    );

    const updateVacation = useCallback(async (vacationId, updates) => {
        if (!vacationId) return;
        const ref = doc(db, COLLECTIONS.VACATIONS, vacationId);
        await updateDoc(ref, {
            ...updates,
            updatedAt: serverTimestamp(),
        });
    }, []);

    const deleteVacation = useCallback(async (vacationId) => {
        if (!vacationId) return;
        const ref = doc(db, COLLECTIONS.VACATIONS, vacationId);
        await deleteDoc(ref);
    }, []);

    const value = useMemo(
        () => ({
            vacations,
            loading,
            createVacation,
            updateVacation,
            deleteVacation,
        }),
        [vacations, loading, createVacation, updateVacation, deleteVacation]
    );

    return <VacationsContext.Provider value={value}>{children}</VacationsContext.Provider>;
};
