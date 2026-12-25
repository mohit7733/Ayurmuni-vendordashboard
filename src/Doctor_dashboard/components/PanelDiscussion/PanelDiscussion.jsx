import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircle,
    CalendarDays,
    CheckCheck,
    CheckCircle,
    Clock,
    Eye,
    Heart,
    MessageSquare,
    RefreshCw,
    Search,
    Users,
    X,
    XCircle,
} from "lucide-react";
import {
    getCurrentDoctorIdentity,
    isActivePanelDiscussion,
    isMyPanelDiscussion,
    panelDiscussionService,
} from "../../../services/panelDiscussionService";

const STATUS_CONFIG = {
    pending: { color: "bg-purple-100 text-purple-700", icon: AlertCircle, label: "Pending" },
    scheduled: { color: "bg-blue-100 text-blue-700", icon: CalendarDays, label: "Scheduled" },
    started: { color: "bg-amber-100 text-amber-700", icon: Clock, label: "Started" },
    completed: { color: "bg-emerald-100 text-emerald-700", icon: CheckCheck, label: "Completed" },
    cancelled: { color: "bg-rose-100 text-rose-700", icon: XCircle, label: "Cancelled" },
};

const STATUS_OPTIONS = ["pending", "scheduled", "started", "completed", "cancelled"];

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
    });
};

const StatusBadge = ({ status }) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
    const Icon = config.icon;
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${config.color}`}>
            <Icon size={11} />
            {config.label}
        </span>
    );
};

const StatCard = ({ title, value, icon: Icon, iconBg, iconColor }) => (
    <div className="bg-white rounded-xl px-4 py-3 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between gap-3">
            <div>
                <p className="text-xs text-gray-500 font-medium">{title}</p>
                <p className="text-xl font-bold text-gray-800 mt-0.5">{value}</p>
            </div>
            <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center`}>
                <Icon size={16} className={iconColor} />
            </div>
        </div>
    </div>
);

const getInterestState = (discussion, currentDoctorId) => {
    const doctorId = currentDoctorId || "current_doctor";
    const match = (discussion.interested_doctors || []).find(
        (doctor) => String(doctor.doctor_id) === String(doctorId)
    );
    if (match?.interest_status === "interested") return "interested";
    return "none";
};

const interestedCount = (discussion) =>
    (discussion.interested_doctors || []).filter((doctor) => doctor.interest_status === "interested").length;

const PanelDiscussion = () => {
    const currentDoctor = useMemo(() => getCurrentDoctorIdentity(), []);
    const [discussions, setDiscussions] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [interestLoadingId, setInterestLoadingId] = useState("");

    const fetchDiscussions = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await panelDiscussionService.list();
            const items = panelDiscussionService.unwrapList(response);
            setDiscussions(items);
        } catch (error) {
            toast.error(error?.message || "Failed to load panel discussions");
            setDiscussions([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDiscussions();
    }, [fetchDiscussions]);

    const myDiscussion = useMemo(
        () => discussions.find((discussion) => isMyPanelDiscussion(discussion, currentDoctor)) || null,
        [discussions, currentDoctor]
    );

    const filteredDiscussions = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();
        return discussions.filter((discussion) => {
            if (isMyPanelDiscussion(discussion, currentDoctor)) return false;
            const matchesStatus = statusFilter === "all" || discussion.panel_discussion_status === statusFilter;
            const haystack = [
                discussion.doctor_name,
                discussion.specialization,
                discussion.is_panel_discussion_description,
            ]
                .join(" ")
                .toLowerCase();
            const matchesSearch = !query || haystack.includes(query);
            return matchesStatus && matchesSearch;
        });
    }, [discussions, searchTerm, statusFilter, currentDoctor]);

    const stats = useMemo(() => ({
        total: discussions.length,
        pending: discussions.filter((item) => item.panel_discussion_status === "pending").length,
        scheduled: discussions.filter((item) => item.panel_discussion_status === "scheduled").length,
        completed: discussions.filter((item) => item.panel_discussion_status === "completed").length,
    }), [discussions]);

    const handleInterest = async (discussionId) => {
        if (!discussionId || interestLoadingId) return;
        setInterestLoadingId(discussionId);
        try {
            const response = await panelDiscussionService.expressInterest(discussionId);
            const updated = response?.data?.data;
            if (updated) {
                setDiscussions((prev) =>
                    prev.map((item) => (item.panel_discussion_id === discussionId ? updated : item))
                );
            }
            toast.success("Your interest has been recorded");
        } catch (error) {
            toast.error(error?.message || "Unable to record interest");
        } finally {
            setInterestLoadingId("");
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="border-b border-gray-200 bg-white sticky top-0 z-20">
                <div className="px-4 py-3 sm:px-6 sm:py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
                        <div>
                            <h1 className="text-xl font-bold text-gray-800">Panel Discussion</h1>
                            <p className="text-sm text-gray-500 mt-0.5">Join other doctors, follow meetings, and complete your own discussion</p>
                        </div>
                        <button
                            onClick={fetchDiscussions}
                            className="px-3 py-1.5 flex gap-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors self-start text-sm"
                            title="Refresh"
                        >
                            <RefreshCw size={16} className={`text-gray-500 ${isLoading ? "animate-spin" : ""}`} />
                            Refresh
                        </button>
                    </div>
                </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <StatCard title="All Discussions" value={stats.total} icon={MessageSquare} iconBg="bg-emerald-50" iconColor="text-[#0D614E]" />
                    <StatCard title="Pending" value={stats.pending} icon={AlertCircle} iconBg="bg-purple-50" iconColor="text-purple-600" />
                    <StatCard title="Scheduled" value={stats.scheduled} icon={CalendarDays} iconBg="bg-blue-50" iconColor="text-blue-600" />
                    <StatCard title="Completed" value={stats.completed} icon={CheckCheck} iconBg="bg-green-50" iconColor="text-green-600" />
                </div>

                {myDiscussion && (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-100 bg-[#0D614E]/[0.04] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-full bg-[#0D614E] text-white text-sm font-semibold flex items-center justify-center shrink-0">
                                    {getInitials(myDiscussion.doctor_name)}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0D614E]">My Panel Discussion</p>
                                        <StatusBadge status={myDiscussion.panel_discussion_status} />
                                        {isActivePanelDiscussion(myDiscussion.panel_discussion_status) && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-[#0D614E] text-[11px] font-medium">
                                                Active
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="text-sm font-semibold text-gray-800 mt-0.5 truncate">
                                        {myDiscussion.doctor_name}
                                        <span className="font-normal text-gray-500"> · {myDiscussion.specialization || "Ayurveda"}</span>
                                    </h2>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Link
                                    to={`/doctor/panel-discussion/${myDiscussion.panel_discussion_id}`}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                                >
                                    <Eye size={14} />
                                    View Details
                                </Link>
                                {myDiscussion.panel_discussion_status === "started" && (
                                    <Link
                                        to={`/doctor/panel-discussion/${myDiscussion.panel_discussion_id}?complete=1`}
                                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d] transition-colors"
                                    >
                                        <CheckCircle size={14} />
                                        Complete Discussion
                                    </Link>
                                )}
                            </div>
                        </div>
                        <div className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-gray-600 leading-5">
                                {myDiscussion.is_panel_discussion_description || "No discussion description provided."}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 shrink-0">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50">
                                    <Users size={11} />
                                    {interestedCount(myDiscussion)} interested
                                </span>
                                {myDiscussion.meeting_date && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                                        <CalendarDays size={11} />
                                        {formatDate(myDiscussion.meeting_date)}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="px-4 py-3 border-b border-gray-100 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-sm font-semibold text-gray-800">Other Doctors' Discussions</h2>
                            <p className="text-xs text-gray-500 mt-0.5">Open a discussion or mark yourself as interested while it is pending.</p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
                            <div className="relative flex-1 min-w-[220px] lg:w-72">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                                <input
                                    type="text"
                                    placeholder="Search doctor, specialization, or topic..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-9 pr-8 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm("")}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        aria-label="Clear search"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white sm:w-36"
                            >
                                <option value="all">All Status</option>
                                {STATUS_OPTIONS.map((status) => (
                                    <option key={status} value={status}>
                                        {STATUS_CONFIG[status].label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="p-10 text-center">
                            <RefreshCw className="mx-auto mb-2 animate-spin text-[#0D614E]" size={22} />
                            <p className="text-sm text-gray-500">Loading panel discussions...</p>
                        </div>
                    ) : filteredDiscussions.length === 0 ? (
                        <div className="p-10 text-center">
                            <Users className="mx-auto mb-2 text-gray-300" size={28} />
                            <h2 className="text-sm font-semibold text-gray-800">No panel discussions found</h2>
                            <p className="text-xs text-gray-500 mt-1">Doctors who enable panel discussion will appear here.</p>
                        </div>
                    ) : (
                        <>
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full min-w-[980px]">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Doctor</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Topic</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Interest</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Meeting</th>
                                            <th className="px-4 py-2.5 text-right text-[11px] font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {filteredDiscussions.map((discussion) => {
                                            const interestState = getInterestState(discussion, currentDoctor.id);
                                            const canExpressInterest =
                                                discussion.panel_discussion_status === "pending" && interestState !== "interested";
                                            const isPending = discussion.panel_discussion_status === "pending";
                                            return (
                                                <tr
                                                    key={discussion.panel_discussion_id}
                                                    className={isPending ? "bg-purple-50/90 hover:bg-purple-50" : "hover:bg-gray-50/80"}
                                                >
                                                    <td className={`px-4 py-3 ${isPending ? "border-l-4 border-purple-400" : "border-l-4 border-transparent"}`}>
                                                        <div className="flex items-center gap-2.5 min-w-[180px]">
                                                            <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#0D614E] text-xs font-semibold flex items-center justify-center shrink-0">
                                                                {getInitials(discussion.doctor_name)}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-sm font-medium text-gray-800 truncate">{discussion.doctor_name}</p>
                                                                <p className="text-xs text-gray-500 truncate">{discussion.specialization || "Ayurveda"}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <p className="text-sm text-gray-600 line-clamp-2 min-w-[220px] max-w-md">
                                                            {discussion.is_panel_discussion_description || "No discussion description provided."}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <StatusBadge status={discussion.panel_discussion_status} />
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap">
                                                        <div className="flex items-center gap-1.5 text-xs text-gray-600">
                                                            <Users size={12} />
                                                            {interestedCount(discussion)}
                                                            {interestState === "interested" && (
                                                                <span className="ml-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-[#0D614E] text-[11px] font-medium">
                                                                    Interested
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                                                        {discussion.meeting_date ? formatDate(discussion.meeting_date) : "—"}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <Link
                                                                to={`/doctor/panel-discussion/${discussion.panel_discussion_id}`}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-white"
                                                            >
                                                                <Eye size={13} />
                                                                View
                                                            </Link>
                                                            {canExpressInterest && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleInterest(discussion.panel_discussion_id)}
                                                                    disabled={Boolean(interestLoadingId)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D614E] text-white text-xs font-medium hover:bg-[#094c3d] disabled:opacity-60"
                                                                >
                                                                    {interestLoadingId === discussion.panel_discussion_id ? (
                                                                        <RefreshCw size={13} className="animate-spin" />
                                                                    ) : (
                                                                        <Heart size={13} />
                                                                    )}
                                                                    I'm Interested
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <div className="lg:hidden divide-y divide-gray-100">
                                {filteredDiscussions.map((discussion) => {
                                    const interestState = getInterestState(discussion, currentDoctor.id);
                                    const canExpressInterest =
                                        discussion.panel_discussion_status === "pending" && interestState !== "interested";
                                    const isPending = discussion.panel_discussion_status === "pending";
                                    return (
                                        <div
                                            key={discussion.panel_discussion_id}
                                            className={`p-3.5 ${isPending ? "bg-purple-50/90 border-l-4 border-purple-400" : ""}`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#0D614E] text-xs font-semibold flex items-center justify-center shrink-0">
                                                        {getInitials(discussion.doctor_name)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium text-gray-800 truncate">{discussion.doctor_name}</p>
                                                        <p className="text-xs text-gray-500">{discussion.specialization || "Ayurveda"}</p>
                                                    </div>
                                                </div>
                                                <StatusBadge status={discussion.panel_discussion_status} />
                                            </div>
                                            <p className="mt-2 text-sm text-gray-600 leading-5">
                                                {discussion.is_panel_discussion_description || "No discussion description provided."}
                                            </p>
                                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                                                <span>{interestedCount(discussion)} interested</span>
                                                {discussion.meeting_date && <span>{formatDate(discussion.meeting_date)}</span>}
                                                {interestState === "interested" && (
                                                    <span className="text-[#0D614E] font-medium">Interested</span>
                                                )}
                                            </div>
                                            <div className="mt-2.5 flex gap-2">
                                                <Link
                                                    to={`/doctor/panel-discussion/${discussion.panel_discussion_id}`}
                                                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700"
                                                >
                                                    <Eye size={13} />
                                                    View
                                                </Link>
                                                {canExpressInterest && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleInterest(discussion.panel_discussion_id)}
                                                        disabled={Boolean(interestLoadingId)}
                                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D614E] text-white text-xs font-medium disabled:opacity-60"
                                                    >
                                                        {interestLoadingId === discussion.panel_discussion_id ? (
                                                            <RefreshCw size={13} className="animate-spin" />
                                                        ) : (
                                                            <Heart size={13} />
                                                        )}
                                                        I'm Interested
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PanelDiscussion;
