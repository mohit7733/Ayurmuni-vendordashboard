import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Pill, Share2, UserRound } from 'lucide-react';
import { formatReferralDate, formatReferralTime } from './referralData';

const formatDurationLabel = (duration) => {
    if (duration === 0 || duration === '0') return '0 days';
    if (duration == null || duration === '') return '';
    const value = String(duration).trim();
    if (/day|week|month|hour|yr|year/i.test(value)) return value;
    return `${value} days`;
};

const PreviousDoctorPrescriptions = ({
    prescriptions = [],
    loading = false,
    sharedBy = '',
}) => {
    const [showAll, setShowAll] = useState(false);
    const [expandedId, setExpandedId] = useState(null);

    if (loading) {
        return (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-sm text-sky-800">
                Loading previous doctor prescriptions...
            </div>
        );
    }

    const visible = showAll ? prescriptions : prescriptions.slice(0, 5);

    return (
        <div className="rounded-xl border border-sky-200 bg-white overflow-hidden">
            <div className="px-4 py-3.5 border-b border-sky-100 bg-sky-50/80">
                <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white border border-sky-100 flex items-center justify-center flex-shrink-0">
                        <Share2 className="w-4 h-4 text-sky-700" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800">Previous doctor prescriptions</p>
                        <p className="text-xs mt-0.5 flex items-center gap-1.5 text-sky-800">
                            <UserRound className="w-3.5 h-3.5 text-sky-700" />
                            {sharedBy ? `Shared from ${sharedBy}` : 'Prescriptions from earlier consultations'}
                        </p>
                    </div>
                </div>
            </div>

            <div className="p-4 space-y-3">
                {prescriptions.length === 0 ? (
                    <p className="text-sm text-slate-500">No previous doctor prescriptions found.</p>
                ) : (
                    <>
                        <p className="text-[11px] text-slate-500">
                            {prescriptions.length} prescription{prescriptions.length !== 1 ? 's' : ''} from previous doctors
                        </p>
                        {visible.map((item) => {
                            const open = expandedId === item.id;
                            const medicines = Array.isArray(item.prescription_items) ? item.prescription_items : [];
                            const diets = Array.isArray(item.diets) ? item.diets : [];
                            return (
                                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setExpandedId(open ? null : item.id)}
                                        className="w-full text-left p-4 hover:bg-white transition-colors"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-slate-900">
                                                    {formatReferralDate(item.appointment_date)}
                                                    {item.start_time ? ` · ${formatReferralTime(item.start_time)}` : ''}
                                                    {item.end_time ? ` – ${formatReferralTime(item.end_time)}` : ''}
                                                </p>
                                                <p className="text-xs font-medium text-slate-500 mt-0.5">{item.doctorName || 'Previous doctor'}</p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 border border-blue-200 text-blue-700">
                                                    <Pill className="w-3 h-3" />
                                                    {medicines.length}
                                                </span>
                                                {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                                            </div>
                                        </div>
                                        {item.symptom_description ? (
                                            <p className="text-sm text-slate-700 mt-2">
                                                <span className="font-semibold">Complaint: </span>
                                                {item.symptom_description}
                                            </p>
                                        ) : null}
                                        {item.diagnosis_advice ? (
                                            <p className="text-sm text-slate-700 mt-1">
                                                <span className="font-semibold">Diagnosis: </span>
                                                {item.diagnosis_advice}
                                            </p>
                                        ) : null}
                                    </button>
                                    {open ? (
                                        <div className="px-4 pb-4 space-y-3 border-t border-slate-200 bg-white">
                                            {item.clinical_notes ? (
                                                <p className="text-sm text-slate-600 pt-3">{item.clinical_notes}</p>
                                            ) : null}
                                            {medicines.length > 0 ? (
                                                <div className="overflow-hidden rounded-xl border border-slate-200">
                                                    <table className="w-full text-xs">
                                                        <thead className="bg-sky-700 text-white">
                                                            <tr>
                                                                <th className="px-3 py-2 text-left font-semibold">Medicine</th>
                                                                <th className="px-3 py-2 text-left font-semibold">Dosage</th>
                                                                <th className="px-3 py-2 text-left font-semibold">Frequency</th>
                                                                <th className="px-3 py-2 text-left font-semibold">Duration</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {medicines.map((med, index) => (
                                                                <tr key={med.id || index} className="border-t border-slate-200">
                                                                    <td className="px-3 py-2 font-medium text-slate-800">{med.product_name || med.medicine_name || '—'}</td>
                                                                    <td className="px-3 py-2 text-slate-600">{med.dosage || '—'}</td>
                                                                    <td className="px-3 py-2 text-slate-600">{med.frequency || '—'}</td>
                                                                    <td className="px-3 py-2 text-slate-600">{formatDurationLabel(med.duration) || '—'}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            ) : (
                                                <p className="text-xs text-slate-500 pt-3">No medicines on this prescription.</p>
                                            )}
                                            {diets.length > 0 ? (
                                                <p className="text-xs text-slate-600">
                                                    Diet: {diets.map((diet) => diet.name).filter(Boolean).join(', ')}
                                                </p>
                                            ) : null}
                                        </div>
                                    ) : null}
                                </div>
                            );
                        })}
                        {prescriptions.length > 5 ? (
                            <button
                                type="button"
                                onClick={() => setShowAll((prev) => !prev)}
                                className="text-xs font-semibold text-[#0D614E] hover:underline"
                            >
                                {showAll ? 'Show fewer prescriptions' : `Show all ${prescriptions.length} prescriptions`}
                            </button>
                        ) : null}
                    </>
                )}
            </div>
        </div>
    );
};

export default PreviousDoctorPrescriptions;
