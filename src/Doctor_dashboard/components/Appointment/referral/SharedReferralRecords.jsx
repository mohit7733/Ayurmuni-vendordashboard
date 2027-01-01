import React, { useState } from 'react';
import { FileText, Share2, UserRound } from 'lucide-react';
import { formatReferralDate } from './referralData';

const formatHistoryDate = (value) => {
    if (!value) return '—';
    return formatReferralDate(value);
};

const SharedReferralRecords = ({
    records,
    loading = false,
    showConsultations = true,
    showDocuments = true,
    outgoing = false,
    sharedWith = '',
}) => {
    const [showAllConsultations, setShowAllConsultations] = useState(false);
    const [showAllDocuments, setShowAllDocuments] = useState(false);

    if (loading) {
        return (
            <div className={`rounded-xl border px-4 py-3 text-sm ${outgoing ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800' : 'border-sky-200 bg-sky-50/70 text-sky-800'}`}>
                {outgoing ? 'Loading history you shared...' : 'Loading shared patient history...'}
            </div>
        );
    }

    if (!records) return null;
    if (!showConsultations && !showDocuments) return null;

    const consultations = records.consultations || [];
    const documents = records.documents || [];
    const documentsOnly = showDocuments && !showConsultations;
    const visibleConsultations = showAllConsultations ? consultations : consultations.slice(0, 5);
    const visibleDocuments = showAllDocuments ? documents : documents.slice(0, 6);
    const theme = outgoing
        ? {
            card: 'border-emerald-200',
            header: 'border-emerald-100 bg-emerald-50/80',
            iconWrap: 'border-emerald-100',
            icon: 'text-emerald-700',
            meta: 'text-emerald-800',
        }
        : {
            card: 'border-sky-200',
            header: 'border-sky-100 bg-sky-50/80',
            iconWrap: 'border-sky-100',
            icon: 'text-sky-700',
            meta: 'text-sky-800',
        };
    const title = documentsOnly
        ? (outgoing ? 'Records you shared' : 'Shared records')
        : (outgoing ? 'History you shared' : 'Shared patient history');
    const attribution = outgoing
        ? (sharedWith ? `Shared with ${sharedWith}` : 'Shared with the referred specialist')
        : `Shared by ${records.sharedBy || 'referring doctor'}`;

    return (
        <div className={`rounded-xl border bg-white overflow-hidden ${theme.card}`}>
            <div className={`px-4 py-3.5 border-b ${theme.header}`}>
                <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl bg-white border flex items-center justify-center flex-shrink-0 ${theme.iconWrap}`}>
                        <Share2 className={`w-4 h-4 ${theme.icon}`} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800">{title}</p>
                        <p className={`text-xs mt-0.5 flex items-center gap-1.5 ${theme.meta}`}>
                            <UserRound className={`w-3.5 h-3.5 ${theme.icon}`} />
                            {attribution}
                        </p>
                        {records.reason ? (
                            <p className="text-xs text-gray-500 mt-1">Reason: {records.reason}</p>
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="p-4 space-y-4">
                {showConsultations ? (
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                            Consultation history
                        </p>
                        {consultations.length === 0 ? (
                            <p className="text-sm text-slate-500">
                                {outgoing ? 'No consultation history was attached to this referral.' : 'No shared consultation history found.'}
                            </p>
                        ) : (
                            <div className="space-y-3">
                                <p className="text-[11px] text-slate-500">{consultations.length} consultation{consultations.length !== 1 ? 's' : ''} shared</p>
                                {visibleConsultations.map((item, index) => (
                                    <div key={item.id || `${item.appointmentDate}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {formatHistoryDate(item.appointmentDate)}
                                            </p>
                                            {item.doctorName ? (
                                                <p className="text-xs font-medium text-slate-500">{item.doctorName}</p>
                                            ) : null}
                                        </div>
                                        {item.symptomDescription ? (
                                            <p className="text-sm text-slate-700 mt-2">
                                                <span className="font-semibold">Complaint: </span>
                                                {item.symptomDescription}
                                            </p>
                                        ) : null}
                                        {item.diagnosis ? (
                                            <p className="text-sm text-slate-700 mt-1">
                                                <span className="font-semibold">Diagnosis: </span>
                                                {item.diagnosis}
                                            </p>
                                        ) : null}
                                        {item.clinicalNotes ? (
                                            <p className="text-sm text-slate-600 mt-1">{item.clinicalNotes}</p>
                                        ) : null}
                                        {item.prescriptions?.length ? (
                                            <p className="text-xs text-slate-500 mt-2">
                                                {item.prescriptions.length} medicine{item.prescriptions.length !== 1 ? 's' : ''} shared
                                            </p>
                                        ) : null}
                                    </div>
                                ))}
                                {consultations.length > 5 ? (
                                    <button
                                        type="button"
                                        onClick={() => setShowAllConsultations((prev) => !prev)}
                                        className="text-xs font-semibold text-[#0D614E] hover:underline"
                                    >
                                        {showAllConsultations ? 'Show fewer consultations' : `Show all ${consultations.length} consultations`}
                                    </button>
                                ) : null}
                            </div>
                        )}
                    </div>
                ) : null}

                {showDocuments ? (
                    <div>
                        {!documentsOnly ? (
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                                Shared records
                            </p>
                        ) : null}
                        {documents.length === 0 ? (
                            <p className="text-sm text-slate-500">
                                {outgoing ? 'No files were attached to this referral.' : 'No shared documents found.'}
                            </p>
                        ) : (
                            <div className="space-y-2">
                                <p className="text-[11px] text-slate-500">{documents.length} file{documents.length !== 1 ? 's' : ''} shared</p>
                                {visibleDocuments.map((doc, index) => (
                                    <div key={doc.id || `${doc.name}-${index}`} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <FileText className="w-4 h-4 text-[#0D614E] flex-shrink-0" />
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-slate-800 truncate">{doc.name}</p>
                                                {doc.type ? <p className="text-[11px] text-slate-500 capitalize">{String(doc.type).replace(/_/g, ' ')}</p> : null}
                                            </div>
                                        </div>
                                        {doc.url ? (
                                            <a
                                                href={doc.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-xs font-semibold text-[#0D614E] hover:underline flex-shrink-0"
                                            >
                                                View
                                            </a>
                                        ) : null}
                                    </div>
                                ))}
                                {documents.length > 6 ? (
                                    <button
                                        type="button"
                                        onClick={() => setShowAllDocuments((prev) => !prev)}
                                        className="text-xs font-semibold text-[#0D614E] hover:underline"
                                    >
                                        {showAllDocuments ? 'Show fewer files' : `Show all ${documents.length} files`}
                                    </button>
                                ) : null}
                            </div>
                        )}
                    </div>
                ) : null}
            </div>
        </div>
    );
};

export default SharedReferralRecords;
