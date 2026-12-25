import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircle,
    ArrowLeft,
    CalendarDays,
    CheckCheck,
    CheckCircle,
    Clock,
    ExternalLink,
    Heart,
    Lightbulb,
    ListChecks,
    MessageSquare,
    Plus,
    RefreshCw,
    Target,
    Trash2,
    Users,
    XCircle,
} from "lucide-react";
import {
    getCurrentDoctorIdentity,
    isMyPanelDiscussion,
    panelDiscussionService,
} from "../../../services/panelDiscussionService";

const EMPTY_COMPLETE_FORM = {
    discussion_points: [""],
    key_outcomes: [""],
    recommendations: [""],
    end_points: [""],
};

const cleanList = (items) => (items || []).map((item) => String(item || "").trim()).filter(Boolean);

const CompleteListEditor = ({ title, items, onChange, placeholder }) => {
    const updateItem = (index, value) => {
        const next = [...items];
        next[index] = value;
        onChange(next);
    };

    return (
        <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
                <h4 className="text-sm font-semibold text-gray-800">{title}</h4>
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
                    <div key={`${title}-${index}`} className="flex items-start gap-2">
                        <span className="mt-2.5 shrink-0 w-5 h-5 rounded-full bg-white text-[11px] font-semibold flex items-center justify-center text-gray-500 border border-gray-100">
                            {index + 1}
                        </span>
                        <textarea
                            rows={2}
                            value={item}
                            onChange={(e) => updateItem(index, e.target.value)}
                            placeholder={`${placeholder} ${index + 1}`}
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

const STATUS_CONFIG = {
    pending: { color: "bg-purple-100 text-purple-700", icon: AlertCircle, label: "Pending" },
    scheduled: { color: "bg-blue-100 text-blue-700", icon: CalendarDays, label: "Scheduled" },
    started: { color: "bg-amber-100 text-amber-700", icon: Clock, label: "Started" },
    completed: { color: "bg-emerald-100 text-emerald-700", icon: CheckCheck, label: "Completed" },
    cancelled: { color: "bg-rose-100 text-rose-700", icon: XCircle, label: "Cancelled" },
};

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

const formatDate = (dateString) => {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
        weekday: "short",
    });
};

const formatTime = (timeString) => {
    if (!timeString) return "—";
    const [hours, minutes] = String(timeString).split(":");
    const date = new Date();
    date.setHours(parseInt(hours, 10), parseInt(minutes, 10) || 0);
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
};

const StatusBadge = ({ status }) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
    const Icon = config.icon;
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.color}`}>
            <Icon size={12} />
            {config.label}
        </span>
    );
};

const ResultSection = ({ title, icon: Icon, items, emptyText }) => (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                <Icon size={15} className="text-[#0D614E]" />
            </div>
            <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        </div>
        {items.length === 0 ? (
            <p className="text-sm text-gray-500">{emptyText}</p>
        ) : (
            <ul className="space-y-2">
                {items.map((item, index) => (
                    <li key={`${title}-${index}`} className="flex gap-2 text-sm text-gray-700 leading-6">
                        <span className="mt-0.5 shrink-0 w-5 h-5 rounded-full bg-emerald-50 text-[#0D614E] text-[11px] font-semibold flex items-center justify-center">
                            {index + 1}
                        </span>
                        {item}
                    </li>
                ))}
            </ul>
        )}
    </div>
);

const DoctorChip = ({ doctor }) => (
    <div className="flex items-center gap-2.5 rounded-lg border border-gray-100 bg-gray-50 px-2.5 py-2">
        <div className="w-8 h-8 rounded-full bg-white text-[#0D614E] text-[11px] font-semibold flex items-center justify-center border border-gray-100">
            {getInitials(doctor.doctor_name)}
        </div>
        <div className="min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">{doctor.doctor_name || "Doctor"}</p>
            <p className="text-xs text-gray-500 truncate">{doctor.specialization || "Ayurveda"}</p>
        </div>
    </div>
);

const PanelDiscussionDetails = () => {
    const { discussionId } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const currentDoctor = useMemo(() => getCurrentDoctorIdentity(), []);
    const [discussion, setDiscussion] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showCompleteForm, setShowCompleteForm] = useState(searchParams.get("complete") === "1");
    const [completeForm, setCompleteForm] = useState(EMPTY_COMPLETE_FORM);

    const fetchDiscussion = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await panelDiscussionService.getById(discussionId);
            setDiscussion(response?.data?.data || null);
        } catch (error) {
            toast.error(error?.message || "Failed to load discussion details");
            setDiscussion(null);
        } finally {
            setIsLoading(false);
        }
    }, [discussionId]);

    useEffect(() => {
        fetchDiscussion();
    }, [fetchDiscussion]);

    const interestRecord = (discussion?.interested_doctors || []).find(
        (doctor) => String(doctor.doctor_id) === String(currentDoctor.id || "current_doctor")
    );
    const isInterested = interestRecord?.interest_status === "interested";
    const isInitiator = isMyPanelDiscussion(discussion, currentDoctor);
    const canComplete = isInitiator && discussion?.panel_discussion_status === "started";
    const canExpressInterest =
        discussion?.panel_discussion_status === "pending" && !isInterested && !isInitiator;
    const showMeetingDetails = ["scheduled", "started", "completed"].includes(discussion?.panel_discussion_status);
    const interestedDoctors = (discussion?.interested_doctors || []).filter(
        (doctor) => doctor.interest_status === "interested"
    );
    const selectedDoctors = discussion?.selected_doctors?.length
        ? discussion.selected_doctors
        : showMeetingDetails
            ? interestedDoctors
            : [];

    const handleComplete = async (event) => {
        event.preventDefault();
        if (!discussion?.panel_discussion_id || isSubmitting) return;

        const payload = {
            discussion_points: cleanList(completeForm.discussion_points),
            key_outcomes: cleanList(completeForm.key_outcomes),
            recommendations: cleanList(completeForm.recommendations),
            end_points: cleanList(completeForm.end_points),
        };

        if (!payload.discussion_points.length) {
            toast.error("Please add at least one discussion point");
            return;
        }
        if (!payload.key_outcomes.length) {
            toast.error("Please add at least one key outcome");
            return;
        }
        if (!payload.recommendations.length) {
            toast.error("Please add at least one recommendation");
            return;
        }
        if (!payload.end_points.length) {
            toast.error("Please add at least one final conclusion");
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await panelDiscussionService.complete(discussion.panel_discussion_id, payload);
            setDiscussion(response?.data?.data || discussion);
            setShowCompleteForm(false);
            toast.success("Panel discussion completed");
        } catch (error) {
            toast.error(error?.message || "Unable to complete discussion");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleInterest = async () => {
        if (!discussion?.panel_discussion_id || isSubmitting) return;
        setIsSubmitting(true);
        try {
            const response = await panelDiscussionService.expressInterest(discussion.panel_discussion_id);
            setDiscussion(response?.data?.data || discussion);
            toast.success("Your interest has been recorded");
        } catch (error) {
            toast.error(error?.message || "Unable to record interest");
        } finally {
            setIsSubmitting(false);
        }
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
                                    <h1 className="text-lg font-bold text-gray-900">{discussion.doctor_name}</h1>
                                    <p className="text-xs text-gray-500">{discussion.specialization || "Ayurveda"}</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={discussion.panel_discussion_status} />
                                {canExpressInterest && (
                                    <button
                                        onClick={handleInterest}
                                        disabled={isSubmitting}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d] transition-colors disabled:opacity-60"
                                    >
                                        {isSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <Heart size={14} />}
                                        I'm Interested
                                    </button>
                                )}
                                {isInterested && !isInitiator && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-[#0D614E] text-xs font-medium">
                                        <CheckCircle size={14} />
                                        Interested
                                    </span>
                                )}
                                {canComplete && !showCompleteForm && (
                                    <button
                                        onClick={() => setShowCompleteForm(true)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d] transition-colors"
                                    >
                                        <CheckCircle size={14} />
                                        Complete Discussion
                                    </button>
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
                                    {getInitials(discussion.doctor_name)}
                                </div>
                                <div className="min-w-0">
                                    <h2 className="text-sm font-semibold text-gray-800">Discussion Topic</h2>
                                    <p className="text-xs text-gray-400 mt-0.5">Opened on {formatDate(discussion.created_at)}</p>
                                </div>
                            </div>
                            <p className="mt-3 text-sm text-gray-600 leading-5">
                                {discussion.is_panel_discussion_description || "No discussion description provided."}
                            </p>
                        </div>

                        {showMeetingDetails && (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                                <div className="flex items-center gap-2 mb-3">
                                    <CalendarDays size={16} className="text-[#0D614E]" />
                                    <h3 className="text-sm font-semibold text-gray-800">Meeting Details</h3>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="rounded-lg bg-gray-50 px-3 py-2.5">
                                        <p className="text-[11px] text-gray-500 mb-0.5">Date</p>
                                        <p className="text-sm font-medium text-gray-800">{formatDate(discussion.meeting_date)}</p>
                                    </div>
                                    <div className="rounded-lg bg-gray-50 px-3 py-2.5">
                                        <p className="text-[11px] text-gray-500 mb-0.5">Time</p>
                                        <p className="text-sm font-medium text-gray-800">{formatTime(discussion.meeting_time)}</p>
                                    </div>
                                    <div className="rounded-lg bg-gray-50 px-3 py-2.5">
                                        <p className="text-[11px] text-gray-500 mb-0.5">Meeting Link</p>
                                        {discussion.meeting_link ? (
                                            <a
                                                href={discussion.meeting_link}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 text-sm font-medium text-[#0D614E] hover:underline break-all"
                                            >
                                                Join meeting
                                                <ExternalLink size={13} />
                                            </a>
                                        ) : (
                                            <p className="text-sm font-medium text-gray-800">—</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {canComplete && showCompleteForm && (
                            <form onSubmit={handleComplete} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 space-y-3">
                                <div>
                                    <h3 className="text-base font-semibold text-gray-800">Complete Discussion</h3>
                                    <p className="text-sm text-gray-500 mt-1">Add the discussion points, outcomes, recommendations, and final conclusions.</p>
                                </div>
                                <CompleteListEditor
                                    title="Discussion Points"
                                    items={completeForm.discussion_points}
                                    onChange={(discussion_points) => setCompleteForm((prev) => ({ ...prev, discussion_points }))}
                                    placeholder="Add discussion point"
                                />
                                <CompleteListEditor
                                    title="Key Outcomes"
                                    items={completeForm.key_outcomes}
                                    onChange={(key_outcomes) => setCompleteForm((prev) => ({ ...prev, key_outcomes }))}
                                    placeholder="Add key outcome"
                                />
                                <CompleteListEditor
                                    title="Recommendations"
                                    items={completeForm.recommendations}
                                    onChange={(recommendations) => setCompleteForm((prev) => ({ ...prev, recommendations }))}
                                    placeholder="Add recommendation"
                                />
                                <CompleteListEditor
                                    title="Final Conclusions"
                                    items={completeForm.end_points}
                                    onChange={(end_points) => setCompleteForm((prev) => ({ ...prev, end_points }))}
                                    placeholder="Add final conclusion"
                                />
                                <div className="flex flex-wrap justify-end gap-3 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowCompleteForm(false)}
                                        className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D614E] text-white text-sm font-medium hover:bg-[#094c3d] disabled:opacity-60"
                                    >
                                        {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : <CheckCheck size={16} />}
                                        Submit Completion
                                    </button>
                                </div>
                            </form>
                        )}

                        {discussion.panel_discussion_status === "completed" && (
                            <div className="space-y-3">
                                <ResultSection
                                    title="Discussion Points"
                                    icon={MessageSquare}
                                    items={discussion.last_result?.discussion_points || []}
                                    emptyText="Discussion points will appear after completion."
                                />
                                <ResultSection
                                    title="Key Outcomes"
                                    icon={Target}
                                    items={discussion.last_result?.key_outcomes || []}
                                    emptyText="Key outcomes will appear after completion."
                                />
                                <ResultSection
                                    title="Recommendations"
                                    icon={Lightbulb}
                                    items={discussion.last_result?.recommendations || []}
                                    emptyText="Recommendations will appear after completion."
                                />
                                <ResultSection
                                    title="Final Conclusions"
                                    icon={ListChecks}
                                    items={discussion.last_result?.end_points || []}
                                    emptyText="Final conclusions will appear after completion."
                                />
                            </div>
                        )}
                    </div>

                    <div className="space-y-4">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                            <h3 className="text-sm font-semibold text-gray-800 mb-2">Your Action</h3>
                            {isInitiator ? (
                                <p className="text-sm text-gray-600 leading-5">
                                    {canComplete
                                        ? "This discussion has started. Complete it and fill the form when the meeting is finished."
                                        : discussion.panel_discussion_status === "completed"
                                            ? "This discussion is completed. The recorded outcomes are shown on this page."
                                            : "You started this discussion. Super Admin will schedule the meeting."}
                                </p>
                            ) : isInterested ? (
                                <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-[#0D614E] flex items-center gap-2">
                                    <CheckCircle size={14} />
                                    You marked yourself as interested.
                                </div>
                            ) : canExpressInterest ? (
                                <div className="space-y-2">
                                    <p className="text-sm text-gray-600 leading-5">
                                        If you want to join this discussion, mark yourself as interested.
                                    </p>
                                    <button
                                        onClick={handleInterest}
                                        disabled={isSubmitting}
                                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d] transition-colors disabled:opacity-60"
                                    >
                                        {isSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <Heart size={14} />}
                                        I'm Interested
                                    </button>
                                </div>
                            ) : (
                                <p className="text-sm text-gray-600 leading-5">
                                    Interest can be shared while the discussion is pending.
                                </p>
                            )}
                        </div>

                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                            <div className="flex items-center gap-2 mb-3">
                                <Users size={16} className="text-[#0D614E]" />
                                <h3 className="text-sm font-semibold text-gray-800">
                                    {showMeetingDetails ? "Selected Doctors" : "Interested Doctors"}
                                </h3>
                            </div>
                            <div className="space-y-2">
                                {(showMeetingDetails ? selectedDoctors : interestedDoctors).length === 0 ? (
                                    <p className="text-sm text-gray-500">
                                        {showMeetingDetails
                                            ? "Selected doctors will appear once Super Admin schedules the meeting."
                                            : "No doctors have expressed interest yet."}
                                    </p>
                                ) : (
                                    (showMeetingDetails ? selectedDoctors : interestedDoctors).map((doctor) => (
                                        <DoctorChip key={doctor.doctor_id || doctor.doctor_name} doctor={doctor} />
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PanelDiscussionDetails;
