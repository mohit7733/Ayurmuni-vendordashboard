// hooks/useCalendarData.js
import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { doctorService } from '../../../../services/doctorService';
import { parseMonthlyAvailabilityResponse } from '../utils/calendarDataParser';
import { getApiErrorMessage as readApiErrorMessage, wasApiErrorToasted } from '../../../../utils/apiError';

// doctorService rejects with a plain { message, status, data, originalError }
// object, so field errors are read from every shape the API can return.
export const getApiErrorMessage = (error, fallback) => readApiErrorMessage(error, fallback);

const showApiError = (error, fallback) => {
    // The shared API client already toasts field errors. Mark the error so
    // callers such as SlotDrawer do not add a second toast.
    if (error && typeof error === 'object') error.toastShown = true;
    if (wasApiErrorToasted(error)) return;
    toast.error(getApiErrorMessage(error, fallback));
};

export const useCalendarData = () => {
    const [slots, setSlots] = useState({});
    const [appointments, setAppointments] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [baseamount, setbaseamount] = useState(0);

    const fetchMonthData = useCallback(async (date) => {
        setIsLoading(true);
        try {
            const year = date.getFullYear();
            const month = date.getMonth() + 1;
            const response = await doctorService.getMonthlyAvailability(year, month);
            const rawData = response?.data?.data;
            const { slotsMap, appointmentsMap, baseamount: amount } = parseMonthlyAvailabilityResponse(rawData);

            setbaseamount(amount);
            setSlots(slotsMap);
            setAppointments(appointmentsMap);
        } catch (error) {
            console.error('Failed to fetch availability:', error);
            toast.error('Failed to load calendar data');
        } finally {
            setIsLoading(false);
        }
    }, []);

    const addSlot = useCallback(async (slotData) => {
        try {
            await doctorService.createSlot(slotData);
            toast.success('Time slot added successfully');
            return true;
        } catch (error) {
            showApiError(error, 'Failed to add slot');
            throw error;
        }
    }, []);

    const updateSlot = useCallback(async (slotId, slotData) => {
        try {
            await doctorService.updateTimeSlot(slotId, slotData);
            toast.success('Slot updated successfully');
            return true;
        } catch (error) {
            showApiError(error, 'Failed to update slot');
            throw error;
        }
    }, []);

    const deleteSlot = useCallback(async (slotId) => {
        try {
            await doctorService.deleteTimeSlot(slotId);
            toast.success('Slot deleted successfully');
            return true;
        } catch (error) {
            showApiError(error, 'Failed to delete slot');
            throw error;
        }
    }, []);

    return {
        slots,
        appointments,
        isLoading,
        baseamount,
        fetchMonthData,
        addSlot,
        updateSlot,
        deleteSlot,
    };
};
