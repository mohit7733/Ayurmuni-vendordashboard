import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircle,
    ArrowLeft,
    CheckCheck,
    CheckCircle,
    ChevronLeft,
    ChevronRight,
    Heart,
    MessageSquare,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    Trash2,
    Users,
    X,
    XCircle,
} from "lucide-react";
import { notifyApiError } from "../../../utils/apiError";
import {
    getCurrentDoctorIdentity,
    normalizeDiscussionRecord,
    normalizeInterestRecord,
    normalizePanelDiscussion,
    panelDiscussionService,
    unwrapItem,
    unwrapPaginated,
} from "../../../services/panelDiscussionService";

const PAGE_SIZE = 5;

const STATUS_CONFIG = {
    open: { color: "bg-emerald-100 text-emerald-700", icon: AlertCircle, label: "Open" },
    completed: { color: "bg-emerald-100 text-[#0D614E]", icon: CheckCheck, label: "Completed" },
    cancelled: { color: "bg-rose-100 text-rose-700", icon: XCircle, label: "Cancelled" },
};

const EMPTY_RECORD_FORM = {
    discussed_at: "",
    summary: "",
    discussion_points: [""],
    outcome: "",
};

const EMPTY_EDIT_FORM = {
    title: "",
    description: "",
};

const cleanList = (items) => (items || []).map((item) => String(item || "").trim()).filter(Boolean);

const getInitials = (name) => {
    if (!name) return "DR";
    return name
        .replace(/^Dr\.?\s+/i, "")
        .split(" ")
        .filter(Boolean)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
};

const formatDateTime = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
};

const toDateTimeLocal = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const StatusBadge = ({ status }) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.open;
    const Icon = config.icon;
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.color}`}>
            <Icon size={12} />
            {config.label}
        </span>
    );
};

const RecordPointsEditor = ({ items, onChange }) => {
    const updateItem = (index, value) => {
        const next = [...items];
        next[index] = value;
        onChange(next);
    };

    return (
        <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="text-sm font-semibold text-gray-800">Discussion Points</h4>
                <button
                    type="button"
                    onClick={() => onChange([...items, ""])}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#0D614E]/20 rounded-lg bg-white text-[#0D614E] hover:bg-[#0D614E]/5"
                >
                    <Plus size={13} /> Add
                </button>
            </div>
            <div className="space-y-2">
                {items.map((item, index) => (
                    <div key={`point-${index}`} className="flex items-start gap-2">
                        <span className="mt-2.5 shrink-0 w-5 h-5 rounded-full bg-white text-[11px] font-semibold flex items-center justify-center text-gray-500 border border-gray-100">
                            {index + 1}
                        </span>
                        <textarea
                            rows={2}
                            value={item}
                            onChange={(e) => updateItem(index, e.target.value)}
                            placeholder={`Discussion point ${index + 1}`}
                            className="flex-1 min-h-[64px] resize-y px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white text-sm"
                        />
                        <button
                            type="button"
                            onClick={() => onChange(items.length === 1 ? [""] : items.filter((_, i) => i !== index))}
                            className="mt-1 w-8 h-8 flex items-center justify-center rounded-md text-gray-400 hover:text-rose-600 hover:bg-white"
                            title="Remove"
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

const PanelDiscussionDetails = () => {
    const { discussionId } = useParams();
    const navigate = useNavigate();
    const currentDoctor = useMemo(() => getCurrentDoctorIdentity(), []);

    const [discussion, setDiscussion] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [interestItems, setInterestItems] = useState([]);
    const [interestCount, setInterestCount] = useState(0);
    const [interestPage, setInterestPage] = useState(1);
    const [interestFilter, setInterestFilter] = useState("true");
    const [interestDoctor, setInterestDoctor] = useState("");
    const [debouncedInterestDoctor, setDebouncedInterestDoctor] = useState("");
    const [interestLoading, setInterestLoading] = useState(false);

    const [records, setRecords] = useState([]);
    const [recordCount, setRecordCount] = useState(0);
    const [recordPage, setRecordPage] = useState(1);
    const [recordSearch, setRecordSearch] = useState("");
    const [recordDoctor, setRecordDoctor] = useState("");
    const [debouncedRecordSearch, setDebouncedRecordSearch] = useState("");
    const [debouncedRecordDoctor, setDebouncedRecordDoctor] = useState("");
    const [recordFromDate, setRecordFromDate] = useState("");
    const [recordToDate, setRecordToDate] = useState("");
    const [recordsLoading, setRecordsLoading] = useState(false);

    const [showEdit, setShowEdit] = useState(false);
    const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);
    const [showComplete, setShowComplete] = useState(false);
    const [completeOutcome, setCompleteOutcome] = useState("");
    const [showCancel, setShowCancel] = useState(false);
    const [cancelReason, setCancelReason] = useState("");
    const [showRecordForm, setShowRecordForm] = useState(false);
    const [recordForm, setRecordForm] = useState(EMPTY_RECORD_FORM);
    const [editingRecordId, setEditingRecordId] = useState("");
    const detailsRequestId = useRef(0);
    const interestRequestId = useRef(0);
    const recordsRequestId = useRef(0);

    const isInitiator = Boolean(discussion?.is_initiator);
    const isOpen = discussion?.status === "open";
    const canManageRecords = isOpen && (isInitiator || discussion?.is_interested);
    const interestTotalPages = Math.max(1, Math.ceil(interestCount / PAGE_SIZE) || 1);
    const recordTotalPages = Math.max(1, Math.ceil(recordCount / PAGE_SIZE) || 1);

    const fetchDiscussion = useCallback(async ({ showLoader = false } = {}) => {
        const requestId = ++detailsRequestId.current;
        if (showLoader) setIsLoading(true);
        try {
            const response = await panelDiscussionService.getFullDetails(discussionId);
            if (requestId !== detailsRequestId.current) return;
            const item = unwrapItem(response);
            setDiscussion(item ? normalizePanelDiscussion(item) : null);
        } catch (error) {
            if (requestId !== detailsRequestId.current) return;
            notifyApiError(error, "Failed to load discussion details");
            setDiscussion(null);
        } finally {
            if (requestId === detailsRequestId.current) setIsLoading(false);
        }
    }, [discussionId]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedInterestDoctor((prev) => (prev === interestDoctor ? prev : interestDoctor));
        }, 400);
        return () => clearTimeout(timer);
    }, [interestDoctor]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedRecordSearch((prev) => (prev === recordSearch ? prev : recordSearch));
            setDebouncedRecordDoctor((prev) => (prev === recordDoctor ? prev : recordDoctor));
        }, 400);
        return () => clearTimeout(timer);
    }, [recordDoctor, recordSearch]);

    const fetchInterest = useCallback(async () => {
        if (!discussionId) return;
        const requestId = ++interestRequestId.current;
        setInterestLoading(true);
        try {
            const response = await panelDiscussionService.listInterest(discussionId, {
                page: interestPage,
                page_size: PAGE_SIZE,
                is_interested: interestFilter,
                ...(debouncedInterestDoctor.trim() ? { doctor: debouncedInterestDoctor.trim() } : {}),
            });
            if (requestId !== interestRequestId.current) return;
            const paginated = unwrapPaginated(response);
            setInterestItems(paginated.items.map(normalizeInterestRecord));
            setInterestCount(paginated.count);
        } catch (error) {
            if (requestId !== interestRequestId.current) return;
            notifyApiError(error, "Failed to load interested doctors");
            setInterestItems([]);
            setInterestCount(0);
        } finally {
            if (requestId === interestRequestId.current) setInterestLoading(false);
        }
    }, [debouncedInterestDoctor, discussionId, interestFilter, interestPage]);

    const fetchRecords = useCallback(async () => {
        if (!discussionId) return;
        const requestId = ++recordsRequestId.current;
        setRecordsLoading(true);
        try {
            const response = await panelDiscussionService.listRecords(discussionId, {
                page: recordPage,
                page_size: PAGE_SIZE,
                ...(debouncedRecordSearch.trim() ? { search: debouncedRecordSearch.trim() } : {}),
                ...(debouncedRecordDoctor.trim() ? { recorded_by: debouncedRecordDoctor.trim() } : {}),
                ...(recordFromDate ? { from_date: recordFromDate } : {}),
                ...(recordToDate ? { to_date: recordToDate } : {}),
            });
            if (requestId !== recordsRequestId.current) return;
            const paginated = unwrapPaginated(response);
            setRecords(paginated.items.map(normalizeDiscussionRecord).filter(Boolean));
            setRecordCount(paginated.count);
        } catch (error) {
            if (requestId !== recordsRequestId.current) return;
            notifyApiError(error, "Failed to load discussion records");
            setRecords([]);
            setRecordCount(0);
        } finally {
            if (requestId === recordsRequestId.current) setRecordsLoading(false);
        }
    }, [debouncedRecordDoctor, debouncedRecordSearch, discussionId, recordFromDate, recordPage, recordToDate]);

    useEffect(() => {
        fetchDiscussion({ showLoader: true });
        return () => {
            detailsRequestId.current += 1;
        };
    }, [fetchDiscussion]);

    useEffect(() => {
        fetchInterest();
        return () => {
            interestRequestId.current += 1;
        };
    }, [fetchInterest]);

    useEffect(() => {
        fetchRecords();
        return () => {
            recordsRequestId.current += 1;
        };
    }, [fetchRecords]);

    const refreshAll = async () => {
        await Promise.all([fetchDiscussion(), fetchInterest(), fetchRecords()]);
    };

    const handleInterest = async (nextValue) => {
        if (!discussion?.id || isSubmitting) return;
        setIsSubmitting(true);
        try {
            await panelDiscussionService.setInterest(discussion.id, nextValue);
            toast.success(nextValue ? "Your interest has been recorded" : "Interest withdrawn");
            setDiscussion((prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    is_interested: nextValue,
                    interested_count: Math.max(0, prev.interested_count + (nextValue ? 1 : -1)),
                };
            });
            await fetchInterest();
        } catch (error) {
            notifyApiError(error, "Unable to update interest");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEdit = async (event) => {
        event.preventDefault();
        if (!discussion?.id || isSubmitting) return;
        const title = editForm.title.trim();
        const description = editForm.description.trim();
        if (!title || !description) {
            toast.error("Title and description are required");
            return;
        }
        setIsSubmitting(true);
        try {
            await panelDiscussionService.update(discussion.id, { title, description });
            toast.success("Panel discussion updated");
            setShowEdit(false);
            await fetchDiscussion();
        } catch (error) {
            notifyApiError(error, "Unable to update discussion");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleComplete = async (event) => {
        event.preventDefault();
        if (!discussion?.id || isSubmitting) return;
        const outcome = completeOutcome.trim();
        if (!outcome) {
            toast.error("Please add the discussion outcome");
            return;
        }
        setIsSubmitting(true);
        try {
            await panelDiscussionService.update(discussion.id, {
                status: "completed",
                outcome,
            });
            toast.success("Panel discussion completed");
            setShowComplete(false);
            await fetchDiscussion();
        } catch (error) {
            notifyApiError(error, "Unable to complete discussion");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCancel = async (event) => {
        event.preventDefault();
        if (!discussion?.id || isSubmitting) return;
        setIsSubmitting(true);
        try {
            const payload = { status: "cancelled" };
            if (cancelReason.trim()) payload.cancellation_reason = cancelReason.trim();
            await panelDiscussionService.update(discussion.id, payload);
            toast.success("Panel discussion cancelled");
            setShowCancel(false);
            await fetchDiscussion();
        } catch (error) {
            notifyApiError(error, "Unable to cancel discussion");
        } finally {
            setIsSubmitting(false);
        }
    };

    const openCreateRecord = () => {
        setEditingRecordId("");
        setRecordForm(EMPTY_RECORD_FORM);
        setShowRecordForm(true);
    };

    const openEditRecord = async (recordId) => {
        setIsSubmitting(true);
        try {
            const response = await panelDiscussionService.getRecord(discussionId, recordId);
            const record = normalizeDiscussionRecord(unwrapItem(response) || {});
            setEditingRecordId(record.id);
            setRecordForm({
                discussed_at: toDateTimeLocal(record.discussed_at),
                summary: record.summary || "",
                discussion_points: record.discussion_points.length ? record.discussion_points : [""],
                outcome: record.outcome || "",
            });
            setShowRecordForm(true);
        } catch (error) {
            notifyApiError(error, "Unable to load discussion record");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSaveRecord = async (event) => {
        event.preventDefault();
        if (!discussion?.id || isSubmitting) return;
        const summary = recordForm.summary.trim();
        if (!summary) {
            toast.error("Summary is required");
            return;
        }

        const payload = {
            summary,
            discussion_points: cleanList(recordForm.discussion_points),
            outcome: recordForm.outcome.trim(),
        };
        if (recordForm.discussed_at) {
            payload.discussed_at = new Date(recordForm.discussed_at).toISOString();
        }

        setIsSubmitting(true);
        try {
            if (editingRecordId) {
                await panelDiscussionService.updateRecord(discussion.id, editingRecordId, payload);
                toast.success("Discussion record updated");
            } else {
                await panelDiscussionService.createRecord(discussion.id, payload);
                toast.success("Discussion record added");
            }
            setShowRecordForm(false);
            setEditingRecordId("");
            setRecordForm(EMPTY_RECORD_FORM);
            await Promise.all([fetchDiscussion(), fetchRecords()]);
        } catch (error) {
            notifyApiError(error, "Unable to save discussion record");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteRecord = async (recordId) => {
        if (!recordId || isSubmitting) return;
        const confirmed = window.confirm("Delete this discussion record?");
        if (!confirmed) return;
        setIsSubmitting(true);
        try {
            await panelDiscussionService.deleteRecord(discussion.id, recordId);
            toast.success("Discussion record deleted");
            await Promise.all([fetchDiscussion(), fetchRecords()]);
        } catch (error) {
            notifyApiError(error, "Unable to delete discussion record");
        } finally {
            setIsSubmitting(false);
        }
    };

    const canEditRecord = (record) => {
        if (!isOpen) return false;
        const recorderId = String(record?.recorded_by?.id || "");
        if (recorderId && currentDoctor.id) return recorderId === String(currentDoctor.id);
        return isInitiator;
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <RefreshCw className="mx-auto mb-3 animate-spin text-[#0D614E]" size={28} />
                    <p className="text-sm text-gray-500">Loading discussion details...</p>
                </div>
            </div>
        );
    }

    if (!discussion) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
                <div className="text-center max-w-md p-8 bg-white rounded-2xl shadow-lg border border-gray-100">
                    <AlertCircle className="w-16 h-16 mx-auto mb-4 text-red-400" />
                    <h2 className="text-xl font-bold text-gray-800 mb-2">Discussion Not Found</h2>
                    <p className="text-sm text-gray-500 mb-6">This panel discussion is unavailable or has been removed.</p>
                    <button
                        onClick={() => navigate("/doctor/panel-discussion")}
                        className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold transition-all hover:shadow-lg"
                        style={{ background: "#0D614E" }}
                    >
                        <ArrowLeft className="w-4 h-4 inline mr-2" /> Back to Panel Discussion
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-8xl mx-auto px-4 sm:px-5 py-4">
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-4">
                    <div className="px-4 py-3">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex items-start gap-2.5">
                                <button
                                    onClick={() => navigate("/doctor/panel-discussion")}
                                    className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-all"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                </button>
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0D614E]">
                                        {isInitiator ? "My Panel Discussion" : "Panel Discussion"}
                                    </p>
                                    <h1 className="text-lg font-bold text-gray-900">{discussion.title || "Untitled discussion"}</h1>
                                    <p className="text-xs text-gray-500">{discussion.initiated_by?.name || "Doctor"}</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={discussion.status} />
                                <button
                                    type="button"
                                    onClick={refreshAll}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                >
                                    <RefreshCw size={14} />
                                    Refresh
                                </button>
                                {isOpen && !isInitiator && (
                                    <button
                                        onClick={() => handleInterest(!discussion.is_interested)}
                                        disabled={isSubmitting}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-60 ${
                                            discussion.is_interested
                                                ? "border border-gray-200 text-gray-700 hover:bg-gray-50"
                                                : "bg-[#0D614E] text-white hover:bg-[#094c3d]"
                                        }`}
                                    >
                                        {isSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <Heart size={14} />}
                                        {discussion.is_interested ? "Withdraw Interest" : "I'm Interested"}
                                    </button>
                                )}
                                {discussion.is_interested && !isInitiator && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-[#0D614E] text-xs font-medium">
                                        <CheckCircle size={14} />
                                        Interested
                                    </span>
                                )}
                                {isInitiator && isOpen && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditForm({ title: discussion.title, description: discussion.description });
                                                setShowEdit(true);
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                        >
                                            <Pencil size={14} />
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCompleteOutcome(discussion.outcome || "");
                                                setShowComplete(true);
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d]"
                                        >
                                            <CheckCircle size={14} />
                                            Complete
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCancelReason(discussion.cancellation_reason || "");
                                                setShowCancel(true);
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50"
                                        >
                                            <XCircle size={14} />
                                            Cancel
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2 space-y-4">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-full bg-emerald-50 text-[#0D614E] text-sm font-semibold flex items-center justify-center shrink-0">
                                    {getInitials(discussion.initiated_by?.name)}
                                </div>
                                <div className="min-w-0">
                                    <h2 className="text-sm font-semibold text-gray-800">Discussion Topic</h2>
                                    <p className="text-xs text-gray-400 mt-0.5">Opened on {formatDateTime(discussion.created_at)}</p>
                                </div>
                            </div>
                            <p className="mt-3 text-sm text-gray-600 leading-5">
                                {discussion.description || "No discussion description provided."}
                            </p>
                        </div>

                        {discussion.status === "completed" && (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                                <h3 className="text-sm font-semibold text-gray-800 mb-2">Outcome</h3>
                                <p className="text-sm text-gray-600 leading-5">{discussion.outcome || "No outcome recorded."}</p>
                            </div>
                        )}

                        {discussion.status === "cancelled" && (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                                <h3 className="text-sm font-semibold text-gray-800 mb-2">Cancellation Reason</h3>
                                <p className="text-sm text-gray-600 leading-5">{discussion.cancellation_reason || "No cancellation reason provided."}</p>
                            </div>
                        )}

                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-100 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                <div>
                                    <h3 className="text-sm font-semibold text-gray-800">Discussion Records</h3>
                                    <p className="text-xs text-gray-500 mt-0.5">Search, filter, and review recorded discussion notes.</p>
                                </div>
                                {canManageRecords && (
                                    <button
                                        type="button"
                                        onClick={openCreateRecord}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d]"
                                    >
                                        <Plus size={14} />
                                        Add Record
                                    </button>
                                )}
                            </div>

                            <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 border-b border-gray-100">
                                <div className="relative xl:col-span-2">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                                    <input
                                        type="text"
                                        placeholder="Search summary, points, or outcome"
                                        value={recordSearch}
                                        onChange={(e) => {
                                            setRecordSearch(e.target.value);
                                            setRecordPage(1);
                                        }}
                                        className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                                    />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Recorded by ID or name"
                                    value={recordDoctor}
                                    onChange={(e) => {
                                        setRecordDoctor(e.target.value);
                                        setRecordPage(1);
                                    }}
                                    className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="date"
                                        value={recordFromDate}
                                        onChange={(e) => {
                                            setRecordFromDate(e.target.value);
                                            setRecordPage(1);
                                        }}
                                        className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                                    />
                                    <input
                                        type="date"
                                        value={recordToDate}
                                        onChange={(e) => {
                                            setRecordToDate(e.target.value);
                                            setRecordPage(1);
                                        }}
                                        className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                                    />
                                </div>
                            </div>

                            {showRecordForm && (
                                <form onSubmit={handleSaveRecord} className="p-4 space-y-3 border-b border-gray-100 bg-gray-50/60">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-sm font-semibold text-gray-800">
                                            {editingRecordId ? "Update Discussion Record" : "Add Discussion Record"}
                                        </h4>
                                        <button type="button" onClick={() => setShowRecordForm(false)} className="p-1.5 rounded-lg hover:bg-white text-gray-400">
                                            <X size={16} />
                                        </button>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-600 mb-1">Discussed at</label>
                                        <input
                                            type="datetime-local"
                                            value={recordForm.discussed_at}
                                            onChange={(e) => setRecordForm((prev) => ({ ...prev, discussed_at: e.target.value }))}
                                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-600 mb-1">Summary</label>
                                        <textarea
                                            rows={3}
                                            value={recordForm.summary}
                                            onChange={(e) => setRecordForm((prev) => ({ ...prev, summary: e.target.value }))}
                                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white"
                                        />
                                    </div>
                                    <RecordPointsEditor
                                        items={recordForm.discussion_points}
                                        onChange={(discussion_points) => setRecordForm((prev) => ({ ...prev, discussion_points }))}
                                    />
                                    <div>
                                        <label className="block text-xs font-medium text-gray-600 mb-1">Outcome</label>
                                        <textarea
                                            rows={2}
                                            value={recordForm.outcome}
                                            onChange={(e) => setRecordForm((prev) => ({ ...prev, outcome: e.target.value }))}
                                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white"
                                        />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowRecordForm(false)}
                                            className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-white"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D614E] text-white text-sm font-medium hover:bg-[#094c3d] disabled:opacity-60"
                                        >
                                            {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : <CheckCheck size={16} />}
                                            {editingRecordId ? "Update Record" : "Save Record"}
                                        </button>
                                    </div>
                                </form>
                            )}

                            {recordsLoading ? (
                                <div className="p-8 text-center">
                                    <RefreshCw className="mx-auto mb-2 animate-spin text-[#0D614E]" size={20} />
                                    <p className="text-sm text-gray-500">Loading records...</p>
                                </div>
                            ) : records.length === 0 ? (
                                <div className="p-8 text-center">
                                    <MessageSquare className="mx-auto mb-2 text-gray-300" size={24} />
                                    <p className="text-sm text-gray-500">No discussion records found.</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-100">
                                    {records.map((record) => (
                                        <div key={record.id} className="p-4">
                                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                                <div>
                                                    <p className="text-sm font-medium text-gray-800">{record.recorded_by?.name || "Doctor"}</p>
                                                    <p className="text-xs text-gray-400">{formatDateTime(record.discussed_at)}</p>
                                                </div>
                                                {canEditRecord(record) && (
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditRecord(record.id)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                                        >
                                                            <Pencil size={13} />
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteRecord(record.id)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50"
                                                        >
                                                            <Trash2 size={13} />
                                                            Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                            <p className="mt-2 text-sm text-gray-600 leading-5">{record.summary}</p>
                                            {record.discussion_points.length > 0 && (
                                                <ul className="mt-2 space-y-1">
                                                    {record.discussion_points.map((point, index) => (
                                                        <li key={`${record.id}-point-${index}`} className="flex gap-2 text-sm text-gray-700">
                                                            <span className="mt-0.5 shrink-0 w-5 h-5 rounded-full bg-emerald-50 text-[#0D614E] text-[11px] font-semibold flex items-center justify-center">
                                                                {index + 1}
                                                            </span>
                                                            {point}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {record.outcome && (
                                                <p className="mt-2 text-sm text-gray-700">
                                                    <span className="font-medium">Outcome: </span>
                                                    {record.outcome}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {recordCount > 0 && (
                                <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-100">
                                    <span className="text-xs text-gray-400">
                                        Page {recordPage} of {recordTotalPages} · {recordCount} record{recordCount === 1 ? "" : "s"}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setRecordPage((prev) => Math.max(1, prev - 1))}
                                            disabled={recordPage <= 1 || recordsLoading}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                                        >
                                            <ChevronLeft size={14} /> Prev
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setRecordPage((prev) => prev + 1)}
                                            disabled={recordPage >= recordTotalPages || recordsLoading}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                                        >
                                            Next <ChevronRight size={14} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                            <h3 className="text-sm font-semibold text-gray-800 mb-2">Your Action</h3>
                            {isInitiator ? (
                                <p className="text-sm text-gray-600 leading-5">
                                    {isOpen
                                        ? "You started this discussion. You can edit it, add records, complete it with an outcome, or cancel it."
                                        : discussion.status === "completed"
                                            ? "This discussion is completed. The recorded outcome is shown on this page."
                                            : "This discussion is cancelled."}
                                </p>
                            ) : isOpen ? (
                                <div className="space-y-2">
                                    <p className="text-sm text-gray-600 leading-5">
                                        {discussion.is_interested
                                            ? "You are interested in this discussion. You can add records or withdraw your interest."
                                            : "If you want to join this discussion, mark yourself as interested."}
                                    </p>
                                    <button
                                        onClick={() => handleInterest(!discussion.is_interested)}
                                        disabled={isSubmitting}
                                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d] transition-colors disabled:opacity-60"
                                    >
                                        {isSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <Heart size={14} />}
                                        {discussion.is_interested ? "Withdraw Interest" : "I'm Interested"}
                                    </button>
                                </div>
                            ) : (
                                <p className="text-sm text-gray-600 leading-5">
                                    Interest can be shared while the discussion is open.
                                </p>
                            )}
                        </div>

                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-100">
                                <div className="flex items-center gap-2 mb-3">
                                    <Users size={16} className="text-[#0D614E]" />
                                    <h3 className="text-sm font-semibold text-gray-800">Interest Records</h3>
                                </div>
                                <div className="space-y-2">
                                    <input
                                        type="text"
                                        placeholder="Search doctor ID or name"
                                        value={interestDoctor}
                                        onChange={(e) => {
                                            setInterestDoctor(e.target.value);
                                            setInterestPage(1);
                                        }}
                                        className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                                    />
                                    <select
                                        value={interestFilter}
                                        onChange={(e) => {
                                            setInterestFilter(e.target.value);
                                            setInterestPage(1);
                                        }}
                                        className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white"
                                    >
                                        <option value="true">Currently interested</option>
                                        <option value="false">Withdrawn interest</option>
                                    </select>
                                </div>
                            </div>
                            <div className="p-4 space-y-2">
                                {interestLoading ? (
                                    <p className="text-sm text-gray-500">Loading interest records...</p>
                                ) : interestItems.length === 0 ? (
                                    <p className="text-sm text-gray-500">
                                        {interestFilter === "true"
                                            ? "No doctors have expressed interest yet."
                                            : "No withdrawn interest records found."}
                                    </p>
                                ) : (
                                    interestItems.map((doctor) => (
                                        <div key={doctor.id || doctor.doctor_id} className="flex items-center gap-2.5 rounded-lg border border-gray-100 bg-gray-50 px-2.5 py-2">
                                            <div className="w-8 h-8 rounded-full bg-white text-[#0D614E] text-[11px] font-semibold flex items-center justify-center border border-gray-100">
                                                {getInitials(doctor.doctor_name)}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-gray-800 truncate">{doctor.doctor_name || "Doctor"}</p>
                                                <p className="text-xs text-gray-500 truncate">{formatDateTime(doctor.changed_at)}</p>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                            {interestCount > 0 && (
                                <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-100">
                                    <span className="text-xs text-gray-400">
                                        {interestCount} record{interestCount === 1 ? "" : "s"}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setInterestPage((prev) => Math.max(1, prev - 1))}
                                            disabled={interestPage <= 1 || interestLoading}
                                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 disabled:opacity-40"
                                        >
                                            <ChevronLeft size={13} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setInterestPage((prev) => prev + 1)}
                                            disabled={interestPage >= interestTotalPages || interestLoading}
                                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-200 rounded-md text-gray-600 disabled:opacity-40"
                                        >
                                            <ChevronRight size={13} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {showEdit && (
                <div className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4">
                    <form onSubmit={handleEdit} className="w-full max-w-lg bg-white rounded-xl shadow-lg border border-gray-100 p-4 space-y-3">
                        <h3 className="text-base font-semibold text-gray-800">Edit Panel Discussion</h3>
                        <input
                            type="text"
                            value={editForm.title}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                        />
                        <textarea
                            rows={4}
                            value={editForm.description}
                            onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowEdit(false)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm">Cancel</button>
                            <button type="submit" disabled={isSubmitting} className="px-4 py-2 rounded-lg bg-[#0D614E] text-white text-sm disabled:opacity-60">Save</button>
                        </div>
                    </form>
                </div>
            )}

            {showComplete && (
                <div className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4">
                    <form onSubmit={handleComplete} className="w-full max-w-lg bg-white rounded-xl shadow-lg border border-gray-100 p-4 space-y-3">
                        <h3 className="text-base font-semibold text-gray-800">Complete Discussion</h3>
                        <textarea
                            rows={4}
                            value={completeOutcome}
                            onChange={(e) => setCompleteOutcome(e.target.value)}
                            placeholder="The panel agreed on a two-week routine combining sleep hygiene and diet changes."
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowComplete(false)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm">Cancel</button>
                            <button type="submit" disabled={isSubmitting} className="px-4 py-2 rounded-lg bg-[#0D614E] text-white text-sm disabled:opacity-60">Mark Completed</button>
                        </div>
                    </form>
                </div>
            )}

            {showCancel && (
                <div className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4">
                    <form onSubmit={handleCancel} className="w-full max-w-lg bg-white rounded-xl shadow-lg border border-gray-100 p-4 space-y-3">
                        <h3 className="text-base font-semibold text-gray-800">Cancel Discussion</h3>
                        <textarea
                            rows={3}
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Optional cancellation reason"
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowCancel(false)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm">Keep Open</button>
                            <button type="submit" disabled={isSubmitting} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm disabled:opacity-60">Cancel Discussion</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default PanelDiscussionDetails;
