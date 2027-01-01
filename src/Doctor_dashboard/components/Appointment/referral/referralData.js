export const REFERRAL_WINDOW_DAYS = 30;

export const REFERRAL_TYPES = {
    doctor: {
        id: 'doctor',
        label: 'Doctor Referral',
        shortLabel: 'Doctor',
        description: 'Refer this patient to another Ayurveda doctor and book a follow-up slot.',
    },
    diet: {
        id: 'diet',
        label: 'Diet Referral',
        shortLabel: 'Dietitian',
        description: 'Refer this patient to a dietitian and book a diet consultation.',
    },
    allopathy: {
        id: 'allopathy',
        label: 'Allopathy Referral',
        shortLabel: 'Allopathy',
        description: 'Create a specialty referral note for allopathic care.',
    },
};

export const ALLOPATHY_SPECIALTIES = [
    'Gynaecologist',
    'Endocrinologist',
    'Physician',
    'Cardiologist',
    'Dermatologist',
    'Orthopaedician',
    'ENT Specialist',
    'Neurologist',
    'Gastroenterologist',
    'Pulmonologist',
    'Psychiatrist',
    'Paediatrician',
    'Other',
];

const SLOT_TIMES = [
    { start: '09:00', end: '09:30' },
    { start: '10:00', end: '10:30' },
    { start: '11:30', end: '12:00' },
    { start: '14:00', end: '14:30' },
    { start: '16:00', end: '16:30' },
    { start: '18:00', end: '18:30' },
];

const toDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const addDays = (dateValue, days) => {
    const date = new Date(dateValue);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return date;
};

export const startOfDay = (value) => {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return null;
    date.setHours(0, 0, 0, 0);
    return date;
};

export const formatReferralDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

export const formatReferralTime = (value) => {
    if (!value) return '—';
    return String(value).slice(0, 5);
};

export const buildUpcomingSlots = (seed = 0, days = 7) => {
    const slots = [];
    const today = startOfDay(new Date());
    for (let dayOffset = 0; dayOffset < days; dayOffset += 1) {
        const date = addDays(today, dayOffset);
        const dateKey = toDateKey(date);
        SLOT_TIMES.forEach((slot, index) => {
            if ((index + dayOffset + seed) % 3 === 0) return;
            slots.push({
                id: `${dateKey}-${slot.start}`,
                date: dateKey,
                start_time: slot.start,
                end_time: slot.end,
                available: true,
            });
        });
    }
    return slots;
};

export const MOCK_DIETITIANS = [
    {
        id: 'diet-nisha-kapoor',
        name: 'Nisha Kapoor',
        specialization: 'Clinical Dietitian',
        qualification: 'MSc Clinical Nutrition',
        experience: '8 years',
        languages: ['Hindi', 'English'],
        consultationFee: 699,
        rating: 4.8,
        clinic: 'Ayurmuni Nutrition Desk',
        bio: 'Builds Prakriti-based meal plans for diabetes, PCOS, and weight management.',
        slots: buildUpcomingSlots(5),
    },
    {
        id: 'diet-arjun-desai',
        name: 'Arjun Desai',
        specialization: 'Ayurvedic Nutrition',
        qualification: 'BSc Nutrition, Certified Ayurveda Diet Consultant',
        experience: '6 years',
        languages: ['Hindi', 'English', 'Marathi'],
        consultationFee: 649,
        rating: 4.7,
        clinic: 'Ayurmuni Nutrition Desk',
        bio: 'Designs seasonal diet charts aligned with Agni, Ama, and ongoing treatment.',
        slots: buildUpcomingSlots(6),
    },
    {
        id: 'diet-fatima-khan',
        name: 'Fatima Khan',
        specialization: 'Therapeutic Dietetics',
        qualification: 'MSc Dietetics',
        experience: '10 years',
        languages: ['Hindi', 'English', 'Urdu'],
        consultationFee: 749,
        rating: 4.9,
        clinic: 'Ayurmuni Nutrition Desk',
        bio: 'Works with digestive disorders, thyroid care, and post-consultation diet adherence.',
        slots: buildUpcomingSlots(7),
    },
];

const storageKey = (patientId) => `ayurmuni.referrals.v1.${patientId || 'unknown'}`;

export const loadPatientReferrals = (patientId) => {
    if (!patientId) return [];
    try {
        const raw = localStorage.getItem(storageKey(patientId));
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

export const savePatientReferrals = (patientId, referrals) => {
    if (!patientId) return;
    localStorage.setItem(storageKey(patientId), JSON.stringify(referrals || []));
};

export const getReferralWindow = (consultationDate) => {
    const start = startOfDay(consultationDate) || startOfDay(new Date());
    const end = addDays(start, REFERRAL_WINDOW_DAYS);
    const today = startOfDay(new Date());
    const daysRemaining = Math.round((end.getTime() - today.getTime()) / 86400000);
    return {
        start,
        end,
        daysRemaining,
        isOpen: today.getTime() <= end.getTime(),
    };
};

export const isSlotWithinReferralWindow = (consultationDate, slotDate) => {
    const windowInfo = getReferralWindow(consultationDate);
    const slot = startOfDay(slotDate);
    if (!slot) return false;
    return slot.getTime() >= windowInfo.start.getTime() && slot.getTime() <= windowInfo.end.getTime();
};

export const getReferralPayment = ({ consultationDate, slotDate, consultationFee }) => {
    const windowInfo = getReferralWindow(consultationDate);
    const bookedWithinWindow = windowInfo.isOpen && isSlotWithinReferralWindow(consultationDate, slotDate);
    return {
        windowInfo,
        bookedWithinWindow,
        amount: bookedWithinWindow ? 0 : Number(consultationFee) || 0,
        label: bookedWithinWindow
            ? `No additional payment · booked within ${REFERRAL_WINDOW_DAYS}-day referral window`
            : 'Normal consultation charges apply',
    };
};

export const createReferralId = () => `ref-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const getReferralStatusMeta = (status) => {
    switch (status) {
        case 'awaiting_confirmation':
        case 'pending_patient_confirmation':
            return { label: 'Awaiting patient confirmation', className: 'bg-amber-50 text-amber-700 border-amber-200' };
        case 'confirmed':
            return { label: 'Patient confirmed', className: 'bg-sky-50 text-sky-700 border-sky-200' };
        case 'awaiting_payment':
            return { label: 'Awaiting payment', className: 'bg-amber-50 text-amber-700 border-amber-200' };
        case 'booked':
            return { label: 'Appointment booked', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
        case 'submitted':
            return { label: 'Referral submitted', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
        case 'declined':
            return { label: 'Declined', className: 'bg-rose-50 text-rose-700 border-rose-200' };
        case 'cancelled':
            return { label: 'Cancelled', className: 'bg-gray-50 text-gray-600 border-gray-200' };
        default:
            return { label: status || 'Draft', className: 'bg-gray-50 text-gray-600 border-gray-200' };
    }
};

export const loadLocalNonDoctorReferrals = () => [];

export const mergePatientReferrals = (apiReferrals = []) => {
    const seen = new Set();
    const merged = [];
    (apiReferrals || []).forEach((item) => {
        if (!item?.id || seen.has(item.id)) return;
        seen.add(item.id);
        merged.push(item);
    });
    return merged;
};
