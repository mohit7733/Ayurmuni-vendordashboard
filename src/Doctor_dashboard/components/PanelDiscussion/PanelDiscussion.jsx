import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircle,
    CalendarDays,
    CheckCheck,
    ChevronLeft,
    ChevronRight,
    Eye,
    Heart,
    MessageSquare,
    RefreshCw,
    Search,
    Users,
    X,
    XCircle,
} from "lucide-react";
import { notifyApiError } from "../../../utils/apiError";
import {
    normalizePanelDiscussion,
    panelDiscussionService,
    unwrapPaginated,
} from "../../../services/panelDiscussionService";

const PAGE_SIZE = 5;

const STATUS_CONFIG = {
    open: { color: "bg-emerald-100 text-emerald-700", icon: AlertCircle, label: "Open" },
    completed: { color: "bg-emerald-100 text-[#0D614E]", icon: CheckCheck, label: "Completed" },
    cancelled: { color: "bg-rose-100 text-rose-700", icon: XCircle, label: "Cancelled" },
};

const STATUS_OPTIONS = ["open", "completed", "cancelled"];

const EMPTY_FILTERS = {
    search: "",
    status: "all",
    scope: "all",
    initiated_by: "",
    has_records: "all",
    from_date: "",
    to_date: "",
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
    });
};

const StatusBadge = ({ status }) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.open;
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

const buildListParams = (filters, page) => {
    const params = {
        page,
        page_size: PAGE_SIZE,
    };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.status !== "all") params.status = filters.status;
    if (filters.initiated_by.trim()) params.initiated_by = filters.initiated_by.trim();
    if (filters.scope === "mine") params.initiated_by_me = true;
    if (filters.scope === "interested") params.interested_by_me = true;
    if (filters.has_records === "true") params.has_records = true;
    if (filters.has_records === "false") params.has_records = false;
    if (filters.from_date) params.from_date = filters.from_date;
    if (filters.to_date) params.to_date = filters.to_date;
    return params;
};

const PanelDiscussion = () => {
    const [discussions, setDiscussions] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
    const [page, setPage] = useState(1);
    const [count, setCount] = useState(0);
    const [stats, setStats] = useState({ total: 0, open: 0, completed: 0, cancelled: 0 });
    const [interestLoadingId, setInterestLoadingId] = useState("");
    const listRequestId = useRef(0);
    const statsRequestId = useRef(0);

    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE) || 1);
    const appliedFilterKey = useMemo(() => JSON.stringify(appliedFilters), [appliedFilters]);

    const fetchStats = useCallback(async () => {
        const requestId = ++statsRequestId.current;
        try {
            const response = await panelDiscussionService.list({ page: 1, page_size: 100 });
            if (requestId !== statsRequestId.current) return;
            const paginated = unwrapPaginated(response);
            const items = paginated.items.map(normalizePanelDiscussion);
            setStats({
                total: paginated.count,
                open: items.filter((item) => item.status === "open").length,
                completed: items.filter((item) => item.status === "completed").length,
                cancelled: items.filter((item) => item.status === "cancelled").length,
            });
        } catch (error) {
            if (requestId !== statsRequestId.current) return;
            notifyApiError(error, "Failed to load panel discussion counts");
        }
    }, []);

    const fetchDiscussions = useCallback(async (nextPage = page, nextFilters = appliedFilters) => {
        const requestId = ++listRequestId.current;
        setIsLoading(true);
        try {
            const response = await panelDiscussionService.list(buildListParams(nextFilters, nextPage));
            if (requestId !== listRequestId.current) return;
            const paginated = unwrapPaginated(response);
            setDiscussions(paginated.items.map(normalizePanelDiscussion));
            setCount(paginated.count);
        } catch (error) {
            if (requestId !== listRequestId.current) return;
            notifyApiError(error, "Failed to load panel discussions");
            setDiscussions([]);
            setCount(0);
        } finally {
            if (requestId === listRequestId.current) setIsLoading(false);
        }
    }, [appliedFilters, page]);

    useEffect(() => {
        fetchDiscussions(page, appliedFilters);
        return () => {
            listRequestId.current += 1;
        };
    }, [appliedFilterKey, appliedFilters, fetchDiscussions, page]);

    useEffect(() => {
        fetchStats();
        return () => {
            statsRequestId.current += 1;
        };
    }, [fetchStats]);

    const myDiscussions = useMemo(
        () => discussions.filter((discussion) => discussion.is_initiator),
        [discussions]
    );

    const otherDiscussions = useMemo(
        () => discussions.filter((discussion) => !discussion.is_initiator),
        [discussions]
    );

    const tableDiscussions = appliedFilters.scope === "all" ? otherDiscussions : discussions;

    const applyFilters = (event) => {
        event?.preventDefault();
        setPage(1);
        setAppliedFilters({ ...filters });
    };

    const clearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setAppliedFilters(EMPTY_FILTERS);
        setPage(1);
    };

    const refreshAll = async () => {
        await Promise.all([fetchDiscussions(page, appliedFilters), fetchStats()]);
    };

    const handleInterest = async (discussion, nextValue) => {
        if (!discussion?.id || interestLoadingId) return;
        setInterestLoadingId(discussion.id);
        try {
            await panelDiscussionService.setInterest(discussion.id, nextValue);
            toast.success(nextValue ? "Your interest has been recorded" : "Interest withdrawn");
            setDiscussions((prev) =>
                prev.map((item) => {
                    if (item.id !== discussion.id) return item;
                    const nextCount = Math.max(0, item.interested_count + (nextValue ? 1 : -1));
                    return { ...item, is_interested: nextValue, interested_count: nextCount };
                })
            );
        } catch (error) {
            notifyApiError(error, "Unable to update interest");
        } finally {
            setInterestLoadingId("");
        }
    };

    const renderActions = (discussion) => {
        const canToggleInterest = discussion.status === "open" && !discussion.is_initiator;
        return (
            <div className="flex items-center justify-end gap-2">
                <Link
                    to={`/doctor/panel-discussion/${discussion.id}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-white"
                >
                    <Eye size={13} />
                    View
                </Link>
                {canToggleInterest && (
                    <button
                        type="button"
                        onClick={() => handleInterest(discussion, !discussion.is_interested)}
                        disabled={Boolean(interestLoadingId)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-60 ${
                            discussion.is_interested
                                ? "border border-gray-200 text-gray-700 hover:bg-white"
                                : "bg-[#0D614E] text-white hover:bg-[#094c3d]"
                        }`}
                    >
                        {interestLoadingId === discussion.id ? (
                            <RefreshCw size={13} className="animate-spin" />
                        ) : (
                            <Heart size={13} />
                        )}
                        {discussion.is_interested ? "Withdraw" : "I'm Interested"}
                    </button>
                )}
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="border-b border-gray-200 bg-white sticky top-0 z-20">
                <div className="px-4 py-3 sm:px-6 sm:py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
                        <div>
                            <h1 className="text-xl font-bold text-gray-800">Panel Discussion</h1>
                            <p className="text-sm text-gray-500 mt-0.5">Join other doctors, mark interest, and record discussion outcomes</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                onClick={refreshAll}
                                className="px-3 py-1.5 flex gap-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-sm"
                                title="Refresh"
                            >
                                <RefreshCw size={16} className={`text-gray-500 ${isLoading ? "animate-spin" : ""}`} />
                                Refresh
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <StatCard title="All Discussions" value={stats.total} icon={MessageSquare} iconBg="bg-emerald-50" iconColor="text-[#0D614E]" />
                    <StatCard title="Open" value={stats.open} icon={AlertCircle} iconBg="bg-emerald-50" iconColor="text-emerald-600" />
                    <StatCard title="Completed" value={stats.completed} icon={CheckCheck} iconBg="bg-green-50" iconColor="text-green-600" />
                    <StatCard title="Cancelled" value={stats.cancelled} icon={XCircle} iconBg="bg-rose-50" iconColor="text-rose-600" />
                </div>

                <form onSubmit={applyFilters} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                        {[
                            { id: "all", label: "All" },
                            { id: "mine", label: "Initiated by me" },
                            { id: "interested", label: "Interested by me" },
                        ].map((scope) => (
                            <button
                                key={scope.id}
                                type="button"
                                onClick={() => {
                                    const next = { ...filters, scope: scope.id };
                                    setFilters(next);
                                    setAppliedFilters(next);
                                    setPage(1);
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                                    filters.scope === scope.id
                                        ? "bg-[#0D614E] text-white border-[#0D614E]"
                                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                }`}
                            >
                                {scope.label}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
                        <div className="relative xl:col-span-2">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                            <input
                                type="text"
                                placeholder="Search title or description..."
                                value={filters.search}
                                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                                className="w-full pl-9 pr-8 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                            />
                            {filters.search && (
                                <button
                                    type="button"
                                    onClick={() => setFilters((prev) => ({ ...prev, search: "" }))}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                    aria-label="Clear search"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                        <select
                            value={filters.status}
                            onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
                            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white"
                        >
                            <option value="all">All Status</option>
                            {STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                    {STATUS_CONFIG[status].label}
                                </option>
                            ))}
                        </select>
                        <input
                            type="text"
                            placeholder="Initiated by doctor ID or name"
                            value={filters.initiated_by}
                            onChange={(e) => setFilters((prev) => ({ ...prev, initiated_by: e.target.value }))}
                            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                        />
                        <select
                            value={filters.has_records}
                            onChange={(e) => setFilters((prev) => ({ ...prev, has_records: e.target.value }))}
                            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E] bg-white"
                        >
                            <option value="all">Records: All</option>
                            <option value="true">With records</option>
                            <option value="false">Without records</option>
                        </select>
                        <input
                            type="date"
                            value={filters.from_date}
                            onChange={(e) => setFilters((prev) => ({ ...prev, from_date: e.target.value }))}
                            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                        />
                        <input
                            type="date"
                            value={filters.to_date}
                            onChange={(e) => setFilters((prev) => ({ ...prev, to_date: e.target.value }))}
                            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D614E]"
                        />
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                className="flex-1 px-3 py-1.5 rounded-lg bg-[#0D614E] text-white text-sm font-medium hover:bg-[#094c3d]"
                            >
                                Apply
                            </button>
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50"
                            >
                                Clear
                            </button>
                        </div>
                    </div>
                </form>

                {myDiscussions.length > 0 && appliedFilters.scope !== "interested" && (
                    <div className="space-y-3">
                        {myDiscussions.map((discussion) => (
                            <div key={discussion.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                                <div className="px-4 py-3 border-b border-gray-100 bg-[#0D614E]/[0.04] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-full bg-[#0D614E] text-white text-sm font-semibold flex items-center justify-center shrink-0">
                                            {getInitials(discussion.initiated_by?.name)}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0D614E]">My Panel Discussion</p>
                                                <StatusBadge status={discussion.status} />
                                            </div>
                                            <h2 className="text-sm font-semibold text-gray-800 mt-0.5 truncate">{discussion.title || "Untitled discussion"}</h2>
                                            <p className="text-xs text-gray-500 truncate">{discussion.initiated_by?.name || "You"}</p>
                                        </div>
                                    </div>
                                    {renderActions(discussion)}
                                </div>
                                <div className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="text-sm text-gray-600 leading-5">
                                        {discussion.description || "No discussion description provided."}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 shrink-0">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50">
                                            <Users size={11} />
                                            {discussion.interested_count} interested
                                        </span>
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                                            <CalendarDays size={11} />
                                            Created on : 
                                            { " " + formatDate(discussion.created_at)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="px-4 py-3 border-b border-gray-100">
                        <h2 className="text-sm font-semibold text-gray-800">
                            {appliedFilters.scope === "mine" ? "Discussions initiated by you" : "Panel Discussions"}
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">Open a discussion, mark interest, or review recorded outcomes.</p>
                    </div>

                    {isLoading ? (
                        <div className="p-10 text-center">
                            <RefreshCw className="mx-auto mb-2 animate-spin text-[#0D614E]" size={22} />
                            <p className="text-sm text-gray-500">Loading panel discussions...</p>
                        </div>
                    ) : tableDiscussions.length === 0 ? (
                        myDiscussions.length > 0 && appliedFilters.scope === "all" ? (
                            <div className="p-6 text-center">
                                <p className="text-sm text-gray-500">No other doctors' discussions on this page.</p>
                            </div>
                        ) : (
                            <div className="p-10 text-center">
                                <Users className="mx-auto mb-2 text-gray-300" size={28} />
                                <h2 className="text-sm font-semibold text-gray-800">No panel discussions found</h2>
                                <p className="text-xs text-gray-500 mt-1">Change the current filters or refresh the list.</p>
                            </div>
                        )
                    ) : (
                        <>
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full min-w-[980px]">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Discussion</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Initiated by</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Interest</th>
                                            <th className="px-4 py-2.5 text-left text-[11px] font-medium text-gray-500 uppercase tracking-wider">Created</th>
                                            <th className="px-4 py-2.5 text-right text-[11px] font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {tableDiscussions.map((discussion) => (
                                            <tr key={discussion.id} className={discussion.status === "open" ? "bg-emerald-50/40 hover:bg-emerald-50/70" : "hover:bg-gray-50/80"}>
                                                <td className="px-4 py-3">
                                                    <p className="text-sm font-medium text-gray-800">{discussion.title || "Untitled discussion"}</p>
                                                    <p className="text-sm text-gray-600 line-clamp-2 min-w-[220px] max-w-md mt-0.5">
                                                        {discussion.description || "No discussion description provided."}
                                                    </p>
                                                    {discussion.last_discussion?.summary && (
                                                        <p className="text-xs text-gray-400 mt-1 line-clamp-1">
                                                            Last record: {discussion.last_discussion.summary}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2.5 min-w-[180px]">
                                                        <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#0D614E] text-xs font-semibold flex items-center justify-center shrink-0">
                                                            {getInitials(discussion.initiated_by?.name)}
                                                        </div>
                                                        <p className="text-sm font-medium text-gray-800 truncate">{discussion.initiated_by?.name || "Doctor"}</p>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <StatusBadge status={discussion.status} />
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                                                        <Users size={12} />
                                                        {discussion.interested_count}
                                                        {discussion.is_interested && (
                                                            <span className="ml-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-[#0D614E] text-[11px] font-medium">
                                                                Interested
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                                                    {formatDate(discussion.created_at)}
                                                </td>
                                                <td className="px-4 py-3">{renderActions(discussion)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="lg:hidden divide-y divide-gray-100">
                                {tableDiscussions.map((discussion) => (
                                    <div key={discussion.id} className={`p-3.5 ${discussion.status === "open" ? "bg-emerald-50/40" : ""}`}>
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-gray-800">{discussion.title || "Untitled discussion"}</p>
                                                <p className="text-xs text-gray-500 mt-0.5">{discussion.initiated_by?.name || "Doctor"}</p>
                                            </div>
                                            <StatusBadge status={discussion.status} />
                                        </div>
                                        <p className="mt-2 text-sm text-gray-600 leading-5">
                                            {discussion.description || "No discussion description provided."}
                                        </p>
                                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                                            <span>{discussion.interested_count} interested</span>
                                            <span>{formatDate(discussion.created_at)}</span>
                                            {discussion.is_interested && <span className="text-[#0D614E] font-medium">Interested</span>}
                                        </div>
                                        <div className="mt-2.5">{renderActions(discussion)}</div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {!isLoading && count > 0 && (
                        <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-100">
                            <span className="text-xs text-gray-400">
                                Page {page} of {totalPages} · {count} discussion{count === 1 ? "" : "s"}
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                                    disabled={page <= 1 || isLoading}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                                >
                                    <ChevronLeft size={14} /> Prev
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPage((prev) => prev + 1)}
                                    disabled={page >= totalPages || isLoading}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                                >
                                    Next <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PanelDiscussion;
