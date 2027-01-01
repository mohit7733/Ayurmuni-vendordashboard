import React, { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    Calendar,
    CheckCircle2,
    Clock,
    FileHeart,
    IndianRupee,
    Leaf,
    Loader2,
    Search,
    Send,
    Share2,
    Stethoscope,
    Inbox,
    X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { notifyApiError } from '../../../../utils/apiError';
import { referralService } from '../../../../services/referralService';
import {
    REFERRAL_TYPES,
    REFERRAL_WINDOW_DAYS,
    formatReferralDate,
    formatReferralTime,
    getReferralPayment,
    getReferralStatusMeta,
    getReferralWindow,
    mergePatientReferrals,
} from './referralData';

const TYPE_ICONS = {
    doctor: Stethoscope,
    diet: Leaf,
    allopathy: FileHeart,
};

const WIZARD_STEPS = ['Specialist', 'Reason', 'Slot', 'Confirm'];

const initialsFromName = (name = '') =>
    name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase() || 'DR';

const groupSlotsByDate = (slots = []) =>
    slots.reduce((groups, slot) => {
        if (!groups[slot.date]) groups[slot.date] = [];
        groups[slot.date].push(slot);
        return groups;
    }, {});

const isOutgoingReferral = (referral, currentDoctorId) => {
    if (referral?.direction === 'outgoing') return true;
    if (referral?.direction === 'incoming') return false;
    if (currentDoctorId && referral?.referredById) return referral.referredById === currentDoctorId;
    if (currentDoctorId && referral?.referredTo?.id) return referral.referredTo.id !== currentDoctorId;
    return true;
};

const referralTitle = (referral, outgoing = true) => {
    if (referral.type === 'allopathy') return referral.specialty || 'Allopathy specialist';
    if (!outgoing) return referral.referredBy || 'Referring doctor';
    return referral.referredTo?.name || 'Specialist';
};

const referralSubtitle = (referral, outgoing = true) => {
    if (referral.type === 'allopathy') return outgoing ? 'Referred to allopathy' : 'Allopathy referral';
    if (!outgoing) return referral.type === 'diet' ? 'Diet referral received' : 'Referred to you';
    if (referral.type === 'diet') return referral.referredTo?.specialization || 'You referred to this dietitian';
    return referral.referredTo?.specialization || 'You referred this patient here';
};

const directionChipLabel = (referral, outgoing = true) => {
    if (!outgoing) return referral.type === 'diet' ? 'Diet referral received' : 'Referral received';
    if (referral.type === 'allopathy') return 'Referred to allopathy';
    if (referral.type === 'diet') return 'Referred to dietitian';
    return 'Referred by me';
};

const formatCompactDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const ReferralStatusBadge = ({ status }) => {
    const meta = getReferralStatusMeta(status);
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.className}`}>
            {meta.label}
        </span>
    );
};

const DIRECTION_THEME = {
    outgoing: {
        card: 'border-emerald-200 bg-emerald-50/50',
        bar: 'bg-emerald-500',
        avatar: 'bg-emerald-700',
        chip: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        meta: 'bg-white/80 border-emerald-100 text-emerald-900',
        icon: 'text-emerald-700',
        label: 'Referred by me',
        Icon: Send,
    },
    incoming: {
        card: 'border-sky-200 bg-sky-50/60',
        bar: 'bg-sky-500',
        avatar: 'bg-sky-700',
        chip: 'bg-sky-100 text-sky-800 border-sky-200',
        meta: 'bg-white/80 border-sky-100 text-sky-900',
        icon: 'text-sky-700',
        label: 'Referral received',
        Icon: Inbox,
    },
};

export const ReferralHistoryList = ({
    referrals = [],
    emptyText = 'No referrals recorded for this patient yet.',
    onReferralUpdated,
    currentDoctorId,
}) => {
    const [actingReferralId, setActingReferralId] = useState(null);
    const [statusOverrides, setStatusOverrides] = useState({});
    const visibleReferrals = referrals.map((referral) => (
        statusOverrides[referral.id]
            ? { ...referral, ...statusOverrides[referral.id], direction: referral.direction }
            : referral
    ));

    const handleReferralAction = async (referral, action) => {
        if (!referral?.id) return;
        setActingReferralId(referral.id);
        try {
            const updated = await referralService.actOnDoctorReferral(referral.id, action);
            const next = updated || { ...referral, status: action === 'decline' ? 'declined' : 'booked' };
            setStatusOverrides((prev) => ({ ...prev, [referral.id]: next }));
            toast.success(action === 'decline' ? 'Referral declined' : 'Referral confirmed');
            onReferralUpdated?.(next);
        } catch (error) {
            notifyApiError(error, action === 'decline' ? 'Unable to decline referral' : 'Unable to confirm referral');
        } finally {
            setActingReferralId(null);
        }
    };
    if (!referrals.length) {
        return (
            <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <Share2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-500">{emptyText}</p>
            </div>
        );
    }

    const incomingReferrals = visibleReferrals.filter((referral) => !isOutgoingReferral(referral, currentDoctorId));
    const outgoingReferrals = visibleReferrals.filter((referral) => isOutgoingReferral(referral, currentDoctorId));

    const renderReferralCard = (referral) => {
        const Icon = TYPE_ICONS[referral.type] || Share2;
        const outgoing = isOutgoingReferral(referral, currentDoctorId);
        const theme = outgoing ? DIRECTION_THEME.outgoing : DIRECTION_THEME.incoming;
        const DirectionIcon = theme.Icon;
        const title = referralTitle(referral, outgoing);
        const paymentLabel = referral.payment
            ? (referral.payment.bookedWithinWindow ? 'No extra payment' : `₹${referral.payment.amount}`)
            : null;
        const slotDate = referral.slot?.date ? formatCompactDate(referral.slot.date) : '';
        const slotTime = referral.slot?.start_time
            ? `${formatReferralTime(referral.slot.start_time)}${referral.slot.end_time ? ` – ${formatReferralTime(referral.slot.end_time)}` : ''}`
            : '';
        const consultationType = referral.slot?.consultation_type
            ? String(referral.slot.consultation_type).replace(/_/g, ' ')
            : '';

        return (
            <div key={referral.id} className={`rounded-xl border overflow-hidden ${theme.card}`}>
                <div className="flex">
                    <div className={`w-1 flex-shrink-0 ${theme.bar}`} />
                    <div className="flex-1 min-w-0 px-3 py-2.5">
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                                <div className={`w-8 h-8 rounded-lg text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${theme.avatar}`}>
                                    {referral.type === 'allopathy' ? <Icon className="w-3.5 h-3.5" /> : initialsFromName(title)}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <h3 className="text-sm font-semibold text-slate-900 truncate">{title}</h3>
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/80 text-slate-600 border border-slate-200">
                                            <Icon className="w-3 h-3" />
                                            {REFERRAL_TYPES[referral.type]?.shortLabel || REFERRAL_TYPES[referral.type]?.label || 'Referral'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">{referralSubtitle(referral, outgoing)}</p>
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${theme.chip}`}>
                                    <DirectionIcon className="w-3 h-3" />
                                    {directionChipLabel(referral, outgoing)}
                                </span>
                                <ReferralStatusBadge status={referral.status} />
                            </div>
                        </div>

                        <div className="mt-2 flex flex-wrap gap-1.5">
                            {slotDate ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium ${theme.meta}`}>
                                    <Calendar className={`w-3 h-3 ${theme.icon}`} />
                                    {slotDate}
                                </span>
                            ) : null}
                            {slotTime ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium ${theme.meta}`}>
                                    <Clock className={`w-3 h-3 ${theme.icon}`} />
                                    {slotTime}
                                </span>
                            ) : null}
                            {consultationType ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium capitalize ${theme.meta}`}>
                                    {consultationType}
                                </span>
                            ) : null}
                            {paymentLabel ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium ${theme.meta}`}>
                                    <IndianRupee className={`w-3 h-3 ${theme.icon}`} />
                                    {paymentLabel}
                                </span>
                            ) : null}
                            {referral.bookingCode ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium ${theme.meta}`}>
                                    {referral.bookingCode}
                                </span>
                            ) : null}
                            <span className="inline-flex items-center px-2 py-1 rounded-md border border-slate-200 bg-white/70 text-[11px] text-slate-500">
                                Created {formatCompactDate(referral.createdAt) || '—'}
                            </span>
                        </div>

                        {(referral.reason || referral.notes) ? (
                            <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                                {referral.reason ? <><span className="font-semibold text-slate-500">Reason: </span>{referral.reason}</> : null}
                                {referral.notes ? <span className="text-slate-500">{referral.reason ? ' · ' : ''}Notes: {referral.notes}</span> : null}
                            </p>
                        ) : null}

                        {referral.shareRecords ? (
                            <p className={`mt-1.5 text-[11px] font-medium flex items-center gap-1 ${outgoing ? 'text-emerald-700' : 'text-sky-700'}`}>
                                <CheckCircle2 className="w-3 h-3" />
                                History shared
                            </p>
                        ) : null}

                        {!outgoing && (referral.type === 'doctor' || referral.type === 'diet') && referral.status === 'pending_patient_confirmation' && (
                            <div className="mt-2 flex flex-wrap justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={actingReferralId === referral.id}
                                    onClick={() => handleReferralAction(referral, 'decline')}
                                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 border border-slate-200 hover:bg-white disabled:opacity-50"
                                >
                                    Decline
                                </button>
                                <button
                                    type="button"
                                    disabled={actingReferralId === referral.id}
                                    onClick={() => handleReferralAction(referral, 'confirm')}
                                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-[#0D614E] hover:bg-[#0a4a3d] disabled:opacity-50"
                                >
                                    {actingReferralId === referral.id ? 'Confirming...' : 'Confirm referral'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-sky-200 bg-sky-50 text-sky-800">
                    <Inbox className="w-3 h-3" />
                    Received {incomingReferrals.length}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800">
                    <Send className="w-3 h-3" />
                    Referred by me {outgoingReferrals.length}
                </span>
            </div>

            {incomingReferrals.length > 0 ? (
                <div className="space-y-2">
                    {incomingReferrals.map(renderReferralCard)}
                </div>
            ) : null}

            {outgoingReferrals.length > 0 ? (
                <div className="space-y-2">
                    {outgoingReferrals.map(renderReferralCard)}
                </div>
            ) : null}
        </div>
    );
};

const SpecialistCard = ({ person, selected, onSelect }) => {
    const active = selected?.id === person.id;
    return (
        <button
            type="button"
            onClick={() => onSelect(person)}
            className={`w-full text-left rounded-xl border p-4 transition-all ${
                active
                    ? 'border-[#0D614E] bg-emerald-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-emerald-300 hover:shadow-sm'
            }`}
        >
            <div className="flex items-start gap-3">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${active ? 'bg-[#0D614E] text-white' : 'bg-emerald-50 text-[#0D614E]'}`}>
                    {initialsFromName(person.name)}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{person.name}</p>
                            <p className="text-xs font-medium text-[#0D614E] mt-0.5">{person.specialization}</p>
                        </div>
                        {person.rating ? (
                            <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 flex-shrink-0">
                                {person.rating} ★
                            </span>
                        ) : null}
                    </div>
                    {(person.qualification || person.experience) && (
                        <p className="text-xs text-slate-500 mt-1">
                            {[person.qualification, person.experience].filter(Boolean).join(' · ')}
                        </p>
                    )}
                    {person.bio ? <p className="text-xs text-slate-500 mt-1 line-clamp-2">{person.bio}</p> : null}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        {person.clinic ? <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">{person.clinic}</span> : null}
                        {person.slots?.length ? <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">{person.slots.length} slots</span> : null}
                        {person.consultationFee !== '' && person.consultationFee != null ? (
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">₹{person.consultationFee}</span>
                        ) : null}
                    </div>
                </div>
            </div>
        </button>
    );
};

const ReferralWizard = ({
    type,
    appointment,
    patient,
    doctor,
    patientHistory,
    patientDocuments,
    onClose,
    onSave,
}) => {
    const isDiet = type === 'diet';
    const specialistLabel = isDiet ? 'dietitian' : 'doctor';
    const windowInfo = getReferralWindow(appointment?.appointment_date);
    const [step, setStep] = useState(1);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(null);
    const [reason, setReason] = useState('');
    const [selectedSlot, setSelectedSlot] = useState(null);
    const [selectedDate, setSelectedDate] = useState('');
    const [patientConfirmed, setPatientConfirmed] = useState(false);
    const [doctorCatalog, setDoctorCatalog] = useState([]);
    const [doctorSlots, setDoctorSlots] = useState([]);
    const [slotsDoctorId, setSlotsDoctorId] = useState('');
    const [loadingDoctors, setLoadingDoctors] = useState(true);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const timer = setTimeout(async () => {
            if (!appointment?.id) {
                setDoctorCatalog([]);
                setLoadingDoctors(false);
                return;
            }
            setLoadingDoctors(true);
            try {
                const response = await referralService.getReferralDoctors({
                    appointment_id: appointment.id,
                    referral_type: isDiet ? 'diet' : undefined,
                    search: query.trim() || undefined,
                    page: 1,
                    page_size: 20,
                });
                if (!cancelled) setDoctorCatalog(response.items || []);
            } catch (error) {
                if (!cancelled) {
                    setDoctorCatalog([]);
                    notifyApiError(error, isDiet ? 'Unable to load dietitians for referral' : 'Unable to load doctors for referral');
                }
            } finally {
                if (!cancelled) setLoadingDoctors(false);
            }
        }, query.trim() ? 300 : 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [appointment?.id, isDiet, query]);

    useEffect(() => {
        if (!selected?.id) {
            setDoctorSlots([]);
            setSlotsDoctorId('');
            return undefined;
        }
        if (step !== 3) return undefined;
        if (slotsDoctorId === selected.id) return undefined;
        let cancelled = false;
        const loadSlots = async () => {
            setLoadingSlots(true);
            try {
                const response = await referralService.getReferralDoctorSlots(selected.id);
                if (!cancelled) {
                    setDoctorSlots(response.items || []);
                    setSlotsDoctorId(selected.id);
                }
            } catch (error) {
                if (!cancelled) {
                    setDoctorSlots([]);
                    setSlotsDoctorId('');
                    notifyApiError(error, isDiet ? 'Unable to load dietitian slots' : 'Unable to load referred doctor slots');
                }
            } finally {
                if (!cancelled) setLoadingSlots(false);
            }
        };
        loadSlots();
        return () => {
            cancelled = true;
        };
    }, [isDiet, selected?.id, step, slotsDoctorId]);

    const filtered = doctorCatalog;

    const slotsByDate = groupSlotsByDate(doctorSlots);
    const slotDates = Object.keys(slotsByDate);
    const activeDate = selectedDate && slotsByDate[selectedDate] ? selectedDate : slotDates[0];
    const payment = selectedSlot
        ? getReferralPayment({
            consultationDate: appointment?.appointment_date,
            slotDate: selectedSlot.date,
            consultationFee: selected?.consultationFee,
        })
        : null;

    const goNext = () => {
        if (step === 1 && !selected) {
            toast.error(`Select a ${specialistLabel} to continue`);
            return;
        }
        if (step === 2 && !reason.trim()) {
            toast.error('Referral reason is required');
            return;
        }
        if (step === 3 && !selectedSlot) {
            toast.error('Select a preferred appointment slot');
            return;
        }
        setStep((prev) => Math.min(prev + 1, 4));
    };

    const handleBook = async () => {
        if (!patientConfirmed) {
            toast.error('Confirm the proposed date and time with the patient first');
            return;
        }
        if (!appointment?.id || !selected?.id || !selectedSlot?.id) {
            toast.error(`Appointment, ${specialistLabel}, and slot are required to create this referral`);
            return;
        }

        setSaving(true);
        try {
            const created = await referralService.createDoctorReferral({
                ...(isDiet ? { referral_type: 'diet' } : {}),
                appointment_id: appointment.id,
                referred_doctor_id: selected.id,
                reason: reason.trim(),
                slot_id: selectedSlot.id,
            });
            let finalized = created;
            if (created?.id) {
                try {
                    finalized = await referralService.actOnDoctorReferral(created.id, 'confirm') || created;
                } catch (error) {
                    notifyApiError(error, 'Referral created, but confirmation could not be completed');
                    onSave({
                        ...(created || {}),
                        type: isDiet ? 'diet' : 'doctor',
                        appointmentId: created?.appointmentId || appointment.id,
                        referredTo: created?.referredTo || selected,
                        slot: created?.slot || selectedSlot,
                        reason: created?.reason || reason.trim(),
                    });
                    onClose();
                    return;
                }
            }
            onSave({
                ...(finalized || created || {}),
                type: isDiet ? 'diet' : 'doctor',
                appointmentId: finalized?.appointmentId || created?.appointmentId || appointment.id,
                referredTo: finalized?.referredTo || created?.referredTo || selected,
                slot: finalized?.slot || created?.slot || selectedSlot,
                reason: finalized?.reason || created?.reason || reason.trim(),
            });
            toast.success(
                finalized?.status === 'awaiting_payment'
                    ? `${isDiet ? 'Diet' : 'Doctor'} referral confirmed. Payment is required to complete booking.`
                    : `${isDiet ? 'Diet' : 'Doctor'} referral booked`
            );
            onClose();
        } catch (error) {
            notifyApiError(error, isDiet ? 'Unable to create diet referral' : 'Unable to create doctor referral');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0D614E]">
                            {isDiet ? 'Diet Referral' : 'Doctor Referral'}
                        </p>
                        <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                            {step === 1 && `Select a ${isDiet ? 'dietitian' : 'doctor'}`}
                            {step === 2 && 'Add referral reason'}
                            {step === 3 && 'Choose a preferred slot'}
                            {step === 4 && 'Confirm with patient'}
                        </h3>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="px-6 py-4 border-b border-slate-100">
                    <div className="grid grid-cols-4 gap-2">
                        {WIZARD_STEPS.map((label, index) => {
                            const number = index + 1;
                            const done = number < step;
                            const current = number === step;
                            return (
                                <div key={label} className="flex items-center gap-2 min-w-0">
                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                                        done || current ? 'bg-[#0D614E] text-white' : 'bg-slate-100 text-slate-400'
                                    }`}>
                                        {done ? <CheckCircle2 className="w-4 h-4" /> : number}
                                    </div>
                                    <span className={`text-xs font-semibold truncate ${current ? 'text-slate-900' : 'text-slate-400'}`}>{label}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="p-6 overflow-y-auto space-y-4">
                    <div className={`rounded-xl border px-4 py-3 text-sm ${windowInfo.isOpen ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                        {windowInfo.isOpen
                            ? `Referral window is open until ${formatReferralDate(windowInfo.end)}. Booking within ${REFERRAL_WINDOW_DAYS} days of the original consultation does not require another payment.`
                            : `The ${REFERRAL_WINDOW_DAYS}-day referral window has ended. Normal consultation charges will apply.`}
                    </div>

                    {step === 1 && (
                        <>
                            <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder={`Search ${isDiet ? 'dietitians' : 'doctors'} by name or specialisation`}
                                    className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>
                            <div className="grid grid-cols-1 gap-3">
                                {loadingDoctors ? (
                                    <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Loading {isDiet ? 'dietitians' : 'doctors'}...
                                    </div>
                                ) : (
                                    <>
                                        {filtered.map((person) => (
                                            <SpecialistCard
                                                key={person.id}
                                                person={person}
                                                selected={selected}
                                                onSelect={(next) => {
                                                    setSelected(next);
                                                    setSelectedSlot(null);
                                                    setSelectedDate('');
                                                    if (next?.id !== selected?.id) {
                                                        setDoctorSlots([]);
                                                        setSlotsDoctorId('');
                                                    }
                                                }}
                                            />
                                        ))}
                                        {filtered.length === 0 && (
                                            <p className="text-sm text-slate-500 text-center py-8">No matching profiles found.</p>
                                        )}
                                    </>
                                )}
                            </div>
                        </>
                    )}

                    {step === 2 && selected && (
                        <div className="space-y-4">
                            <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 flex items-start gap-3">
                                <div className="w-11 h-11 rounded-xl bg-[#0D614E] text-white flex items-center justify-center text-xs font-bold">
                                    {initialsFromName(selected.name)}
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-900">{selected.name}</p>
                                    <p className="text-xs text-[#0D614E]">{selected.specialization}</p>
                                    <p className="text-xs text-slate-600 mt-1">{selected.bio}</p>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Referral reason <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    rows={4}
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="Explain why this patient is being referred..."
                                    className="w-full px-4 py-3 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                                />
                            </div>

                            <div className="rounded-xl border border-slate-200 p-4">
                                <div className="flex items-center gap-2 mb-3">
                                    <Share2 className="w-4 h-4 text-[#0D614E]" />
                                    <p className="text-sm font-semibold text-slate-800">Records shared with {selected.name}</p>
                                </div>
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                        <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Consultations</p>
                                        <p className="text-lg font-bold text-slate-900 mt-1">{patientHistory?.length || 0}</p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                        <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Records</p>
                                        <p className="text-lg font-bold text-slate-900 mt-1">{patientDocuments?.length || 0}</p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                        <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Current visit</p>
                                        <p className="text-sm font-semibold text-slate-900 mt-2">Included</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 3 && selected && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
                                <div className="w-9 h-9 rounded-lg bg-[#0D614E] text-white flex items-center justify-center text-[11px] font-bold">
                                    {initialsFromName(selected.name)}
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-slate-900">{selected.name}</p>
                                    <p className="text-xs text-slate-500">{selected.specialization}</p>
                                </div>
                            </div>

                            {loadingSlots ? (
                                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Loading available slots...
                                </div>
                            ) : slotDates.length === 0 ? (
                                <p className="text-sm text-slate-500">No available slots for this profile.</p>
                            ) : (
                                <>
                                    <div className="flex flex-wrap gap-2">
                                        {slotDates.map((date) => {
                                            const active = date === activeDate;
                                            return (
                                                <button
                                                    key={date}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedDate(date);
                                                        if (selectedSlot?.date !== date) setSelectedSlot(null);
                                                    }}
                                                    className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                                                        active
                                                            ? 'bg-[#0D614E] text-white border-[#0D614E]'
                                                            : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                                                    }`}
                                                >
                                                    {formatReferralDate(date)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div className="rounded-xl border border-slate-200 p-4">
                                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-3">Available times</p>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                            {(slotsByDate[activeDate] || []).map((slot) => {
                                                const active = selectedSlot?.id === slot.id;
                                                return (
                                                    <button
                                                        key={slot.id}
                                                        type="button"
                                                        onClick={() => setSelectedSlot(slot)}
                                                        className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition ${
                                                            active
                                                                ? 'bg-[#0D614E] text-white border-[#0D614E]'
                                                                : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                                                        }`}
                                                    >
                                                        {formatReferralTime(slot.start_time)} – {formatReferralTime(slot.end_time)}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {step === 4 && selected && selectedSlot && (
                        <div className="space-y-4">
                            <div className="rounded-xl border border-slate-200 overflow-hidden">
                                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                                    <p className="text-sm font-semibold text-slate-800">Proposed appointment</p>
                                </div>
                                <div className="p-4 space-y-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-[#0D614E] text-white flex items-center justify-center text-xs font-bold">
                                            {initialsFromName(selected.name)}
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-slate-900">{selected.name}</p>
                                            <p className="text-xs text-slate-500">{selected.specialization}</p>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                            <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Date</p>
                                            <p className="text-sm font-semibold text-slate-800 mt-1">{formatReferralDate(selectedSlot.date)}</p>
                                        </div>
                                        <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                            <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Time</p>
                                            <p className="text-sm font-semibold text-slate-800 mt-1">
                                                {formatReferralTime(selectedSlot.start_time)} – {formatReferralTime(selectedSlot.end_time)}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                        <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Reason</p>
                                        <p className="text-sm text-slate-700 mt-1">{reason}</p>
                                    </div>
                                </div>
                            </div>

                            <div className={`rounded-xl border p-4 ${payment?.bookedWithinWindow ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                                <p className="text-sm font-semibold text-slate-900">
                                    {payment?.bookedWithinWindow ? 'No additional consultation payment' : `Consultation fee: ₹${payment?.amount}`}
                                </p>
                                <p className="text-xs text-slate-600 mt-1">{payment?.label}</p>
                            </div>

                            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50">
                                <input
                                    type="checkbox"
                                    checked={patientConfirmed}
                                    onChange={(e) => setPatientConfirmed(e.target.checked)}
                                    className="mt-1 w-4 h-4 rounded accent-emerald-600"
                                />
                                <span className="text-sm text-slate-700">
                                    I have confirmed this proposed date and time with the patient. Book the appointment after this confirmation.
                                </span>
                            </label>
                        </div>
                    )}
                </div>

                <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white">
                    <button
                        type="button"
                        onClick={() => (step === 1 ? onClose() : setStep((prev) => prev - 1))}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 border border-slate-200"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        {step === 1 ? 'Cancel' : 'Back'}
                    </button>
                    {step < 4 ? (
                        <button
                            type="button"
                            onClick={goNext}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#0D614E] hover:bg-[#0a4a3d]"
                        >
                            Continue
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleBook}
                            disabled={!patientConfirmed || saving}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#0D614E] hover:bg-[#0a4a3d] disabled:bg-slate-300"
                        >
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                            {saving ? 'Booking...' : 'Book appointment'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

const AllopathyReferralModal = ({ appointment, patient, doctor, onClose, onSave }) => {
    const [specialties, setSpecialties] = useState([]);
    const [specialtiesLoading, setSpecialtiesLoading] = useState(true);
    const [specialtyId, setSpecialtyId] = useState('');
    const [customSpecialty, setCustomSpecialty] = useState('');
    const [reason, setReason] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);
    const selectedSpecialty = specialties.find((item) => item.id === specialtyId) || null;
    const isOtherSpecialty = Boolean(selectedSpecialty?.isOther);

    useEffect(() => {
        let cancelled = false;
        const loadSpecialties = async () => {
            setSpecialtiesLoading(true);
            try {
                const items = await referralService.getAllopathySpecialties();
                if (!cancelled) setSpecialties(items || []);
            } catch (error) {
                if (!cancelled) {
                    setSpecialties([]);
                    notifyApiError(error, 'Unable to load allopathy specialties');
                }
            } finally {
                if (!cancelled) setSpecialtiesLoading(false);
            }
        };
        loadSpecialties();
        return () => {
            cancelled = true;
        };
    }, []);

    const handleSubmit = async () => {
        if (!appointment?.id) {
            toast.error('Appointment is required to create this referral');
            return;
        }
        if (!specialtyId) {
            toast.error('Select the required specialty');
            return;
        }
        if (isOtherSpecialty && !customSpecialty.trim()) {
            toast.error('Enter the specialty name');
            return;
        }
        if (!reason.trim()) {
            toast.error('Referral reason is required');
            return;
        }
        setSaving(true);
        try {
            const created = await referralService.createAllopathyReferral({
                appointment_id: appointment.id,
                specialty_id: specialtyId,
                specialty_other: isOtherSpecialty ? customSpecialty.trim() : undefined,
                reason: reason.trim(),
                additional_notes: notes.trim(),
            });
            onSave({
                ...(created || {}),
                type: 'allopathy',
                status: created?.status || 'submitted',
                appointmentId: created?.appointmentId || appointment.id,
                patientId: created?.patientId || patient?.id,
                referredBy: created?.referredBy || doctor?.doctor_name || doctor?.name || 'Current doctor',
                specialty: created?.specialty || (isOtherSpecialty ? customSpecialty.trim() : selectedSpecialty?.name) || '',
                specialtyId,
                reason: created?.reason || reason.trim(),
                notes: created?.notes || notes.trim(),
                direction: 'outgoing',
            });
            toast.success('Allopathy referral submitted');
            onClose();
        } catch (error) {
            notifyApiError(error, 'Unable to create allopathy referral');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between">
                    <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0D614E]">Allopathy Referral</p>
                        <h3 className="text-lg font-bold text-slate-900 mt-0.5">Create specialty referral</h3>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                            Specialty <span className="text-rose-500">*</span>
                        </label>
                        <select
                            value={specialtyId}
                            onChange={(e) => setSpecialtyId(e.target.value)}
                            disabled={specialtiesLoading}
                            className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white disabled:bg-gray-50"
                        >
                            <option value="">{specialtiesLoading ? 'Loading specialties...' : 'Select specialty'}</option>
                            {specialties.map((item) => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </select>
                    </div>
                    {isOtherSpecialty && (
                        <input
                            value={customSpecialty}
                            onChange={(e) => setCustomSpecialty(e.target.value)}
                            placeholder="Enter specialty"
                            className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                    )}
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                            Referral reason <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                            rows={3}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Why is this allopathy referral needed?"
                            className="w-full px-4 py-3 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Additional notes</label>
                        <textarea
                            rows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Clinical notes, investigations, or instructions for the specialist..."
                            className="w-full px-4 py-3 text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                        />
                    </div>
                </div>
                <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 border border-slate-200">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={saving || specialtiesLoading}
                        className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#0D614E] hover:bg-[#0a4a3d] disabled:bg-slate-300"
                    >
                        {saving ? 'Submitting...' : 'Submit referral'}
                    </button>
                </div>
            </div>
        </div>
    );
};

const ReferralPanel = ({
    appointment,
    patient,
    doctor,
    patientHistory = [],
    patientDocuments = [],
    referrals = [],
    canCreate = true,
    onReferralsChange,
    embedded = false,
    hideHeader = false,
}) => {
    const [activeFlow, setActiveFlow] = useState(null);
    const windowInfo = getReferralWindow(appointment?.appointment_date);
    const currentReferrals = referrals.filter((item) =>
        item.appointmentId === appointment?.id || item.referredAppointmentId === appointment?.id
    );
    const givenReferralTypes = useMemo(() => {
        const types = new Set();
        referrals.forEach((item) => {
            if (item?.appointmentId === appointment?.id && item?.type && item.status !== 'cancelled') {
                types.add(item.type);
            }
        });
        return types;
    }, [referrals, appointment?.id]);

    const refreshReferrals = async () => {
        const patientId = patient?.id;
        try {
            const referralParams = {
                patient_id: patientId || undefined,
                page: 1,
                page_size: 100,
                ordering: 'newest',
            };
            const [outgoing, incoming] = await Promise.allSettled([
                referralService.listOutgoingReferrals({ ...referralParams, direction: 'outgoing' }),
                referralService.listIncomingReferrals(referralParams),
            ]);
            const items = [];
            if (outgoing.status === 'fulfilled') {
                (outgoing.value.errors || []).forEach((error) => {
                    notifyApiError(error, 'Unable to load referrals');
                });
                items.push(...(outgoing.value.items || []).map((item) => ({ ...item, direction: 'outgoing' })));
            } else {
                notifyApiError(outgoing.reason, 'Unable to load referrals');
            }
            if (incoming.status === 'fulfilled') {
                items.push(...(incoming.value.items || []).map((item) => ({ ...item, direction: 'incoming' })));
            }
            onReferralsChange?.(mergePatientReferrals(items));
        } catch (error) {
            notifyApiError(error, 'Unable to load referrals');
            onReferralsChange?.(mergePatientReferrals([]));
        }
    };

    const persistReferral = () => {
        refreshReferrals();
    };

    const handleReferralUpdated = () => {
        refreshReferrals();
    };

    return (
        <div className={embedded ? 'space-y-4' : 'rounded-2xl border border-slate-200 bg-white p-5 space-y-4'}>
            <div className={`flex flex-wrap items-start gap-3 ${hideHeader ? 'justify-end' : 'justify-between'}`}>
                {!hideHeader && (
                    <div>
                        <p className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                            <Share2 className="w-4 h-4 text-[#0D614E]" />
                            Referrals
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                            {canCreate
                                ? 'Refer this patient to another doctor, a dietitian, or an allopathy specialist.'
                                : 'Referrals linked to this consultation. New referrals can be created during an active or completed visit.'}
                        </p>
                    </div>
                )}
                {canCreate ? (
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${windowInfo.isOpen ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                    {windowInfo.isOpen ? `${Math.max(windowInfo.daysRemaining, 0)} day${windowInfo.daysRemaining === 1 ? '' : 's'} left in window` : 'Referral window closed'}
                </span>
                ) : null}
            </div>
            {hideHeader && (
                <p className="text-xs text-gray-500 -mt-2">
                    Choose a referral type below. Doctor and dietitian referrals can include a follow-up slot.
                </p>
            )}

            {canCreate && (
                <div className={'grid grid-cols-3 gap-3'}>
                    {Object.values(REFERRAL_TYPES).map((item) => {
                        const Icon = TYPE_ICONS[item.id];
                        const alreadyGiven = givenReferralTypes.has(item.id);
                        const disabled = !windowInfo.isOpen || alreadyGiven;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => {
                                    if (disabled) return;
                                    setActiveFlow(item.id);
                                }}
                                className={`w-full flex items-center gap-3 text-left rounded-xl border px-4 py-3 transition ${
                                    disabled
                                        ? 'border-gray-200 bg-gray-50 cursor-not-allowed'
                                        : 'border-gray-200 bg-gray-50/80 hover:border-[#0D614E] hover:bg-emerald-50'
                                }`}
                            >
                                <div className={`w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0 ${disabled ? 'bg-white border-gray-200 text-gray-400' : 'bg-white border-gray-200 text-[#0D614E]'}`}>
                                    <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className={`text-sm font-semibold ${disabled ? 'text-gray-500' : 'text-slate-900'}`}>{item.label}</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                                        {alreadyGiven
                                            ? 'Already given for this consultation'
                                            : !windowInfo.isOpen
                                                ? 'Referral window closed'
                                                : item.description}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {currentReferrals.length > 0 && (
                <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">From this consultation</p>
                    <ReferralHistoryList
                        referrals={currentReferrals}
                        currentDoctorId={doctor?.id || appointment?.doctor?.id || appointment?.doctor_id}
                        onReferralUpdated={handleReferralUpdated}
                    />
                </div>
            )}

            {(activeFlow === 'doctor' || activeFlow === 'diet') && (
                <ReferralWizard
                    type={activeFlow}
                    appointment={appointment}
                    patient={patient}
                    doctor={doctor}
                    patientHistory={patientHistory}
                    patientDocuments={patientDocuments}
                    onClose={() => setActiveFlow(null)}
                    onSave={persistReferral}
                />
            )}

            {activeFlow === 'allopathy' && (
                <AllopathyReferralModal
                    appointment={appointment}
                    patient={patient}
                    doctor={doctor}
                    onClose={() => setActiveFlow(null)}
                    onSave={persistReferral}
                />
            )}
        </div>
    );
};

export default ReferralPanel;
