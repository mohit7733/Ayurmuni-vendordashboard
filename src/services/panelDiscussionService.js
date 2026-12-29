import API from "./api";
import { getApiErrorMessage } from "../utils/apiError";

const STATUS_VALUES = ["open", "completed", "cancelled"];

const readProfile = () => {
    try {
        return JSON.parse(sessionStorage.getItem("profile") || "{}") || {};
    } catch {
        return {};
    }
};

export const getCurrentDoctorIdentity = () => {
    const profile = readProfile();
    const id = String(profile?.doctor_id || profile?.id || profile?.user || "").trim();
    const name = `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim();
    const specialization = Array.isArray(profile?.specializations)
        ? profile.specializations.filter(Boolean).join(", ")
        : (profile?.specialization || "");
    return {
        id,
        name: name ? `Dr. ${name}` : "You",
        specialization,
    };
};

const asList = (value) => (Array.isArray(value) ? value : []);

const toTextList = (value) =>
    asList(value)
        .map((item) => {
            if (typeof item === "string" || typeof item === "number") return String(item).trim();
            if (item && typeof item === "object") {
                return String(item.text || item.point || item.title || item.label || item.value || "").trim();
            }
            return "";
        })
        .filter(Boolean);

const pickDoctor = (value) => {
    if (!value) return { id: "", name: "Doctor" };
    if (typeof value === "string" || typeof value === "number") {
        return { id: String(value), name: "Doctor" };
    }
    const fullName = `${value.first_name || ""} ${value.last_name || ""}`.trim();
    return {
        id: String(value.id || value.doctor_id || value.user || "").trim(),
        name: value.name || value.doctor_name || (fullName ? `Dr. ${fullName}` : "Doctor"),
    };
};

const buildQuery = (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === "") return;
        query.set(key, String(value));
    });
    const serialized = query.toString();
    return serialized ? `?${serialized}` : "";
};

const unwrapBody = (response) => response?.data ?? response ?? {};

export const unwrapPaginated = (response) => {
    const body = unwrapBody(response);
    const nested = body?.data;
    const items = Array.isArray(nested)
        ? nested
        : Array.isArray(nested?.results)
            ? nested.results
            : Array.isArray(nested?.data)
                ? nested.data
                : Array.isArray(body?.results)
                    ? body.results
                    : [];
    return {
        items,
        count: body?.count ?? nested?.count ?? items.length,
        next: body?.next ?? nested?.next ?? null,
        previous: body?.previous ?? nested?.previous ?? null,
        message: body?.message || "",
        body,
    };
};

export const unwrapItem = (response) => {
    const body = unwrapBody(response);
    const data = body?.data ?? body;
    if (Array.isArray(data)) return data[0] || null;
    if (data && typeof data === "object") {
        if (data.panel_discussion && typeof data.panel_discussion === "object") return data.panel_discussion;
        if (data.discussion && typeof data.discussion === "object") return data.discussion;
        return data;
    }
    return null;
};

export const normalizeDiscussionRecord = (record = {}) => {
    if (!record || typeof record !== "object") return null;
    const recordedBy = pickDoctor(record.recorded_by || record.created_by);
    return {
        id: record.id || record.record_id || "",
        panel_discussion_id: record.panel_discussion_id || record.panel_discussion || "",
        recorded_by: recordedBy,
        discussed_at: record.discussed_at || record.created_at || null,
        summary: record.summary || "",
        discussion_points: toTextList(record.discussion_points),
        outcome: record.outcome || "",
        created_at: record.created_at || null,
        updated_at: record.updated_at || null,
    };
};

export const normalizeInterestRecord = (record = {}) => {
    const doctor = pickDoctor(
        record.doctor || {
            id: record.doctor_id,
            name: record.doctor_name || record.name,
            first_name: record.first_name,
            last_name: record.last_name,
        }
    );
    const interested = record.is_interested;
    return {
        id: record.id || doctor.id || "",
        doctor_id: record.doctor_id || doctor.id || "",
        doctor_name: record.doctor_name || doctor.name || "Doctor",
        is_interested: interested === undefined ? true : Boolean(interested),
        changed_at: record.updated_at || record.changed_at || record.interested_at || record.created_at || null,
        created_at: record.created_at || null,
        updated_at: record.updated_at || null,
    };
};

export const normalizePanelDiscussion = (record = {}) => {
    const initiatedBy = pickDoctor(record.initiated_by);
    const status = String(record.status || record.panel_discussion_status || "open").toLowerCase();
    const lastDiscussion = record.last_discussion
        ? normalizeDiscussionRecord(record.last_discussion)
        : null;

    return {
        id: record.id || record.panel_discussion_id || "",
        initiated_by: initiatedBy,
        appointment_id: String(record.appointment_id || record.appointment?.id || "").trim(),
        title: record.title || "",
        description: record.description || record.is_panel_discussion_description || "",
        status: STATUS_VALUES.includes(status) ? status : "open",
        outcome: record.outcome || "",
        cancellation_reason: record.cancellation_reason || "",
        interested_count: Number(record.interested_count ?? record.interest_count ?? 0) || 0,
        is_interested: Boolean(record.is_interested),
        is_initiator: Boolean(record.is_initiator),
        last_discussion: lastDiscussion,
        created_at: record.created_at || null,
        updated_at: record.updated_at || null,
        raw: record,
    };
};

const handleServiceError = (error, customMessage = "") => {
    const message = getApiErrorMessage(error, customMessage || "An unexpected error occurred");
    return Promise.reject({
        message,
        status: error?.response?.status || error?.status || 500,
        originalError: error,
        data: error?.response?.data || error?.data || null,
        apiToastShown: Boolean(error?.apiToastShown),
    });
};

const handleApiCall = async (apiCall, customMessage = "") => {
    try {
        return await apiCall();
    } catch (error) {
        return handleServiceError(error, customMessage);
    }
};

export const isOpenPanelDiscussion = (status) => String(status || "").toLowerCase() === "open";

export const getPanelDiscussionId = (record = {}) => {
    const nested = record?.panel_discussion;
    if (nested && typeof nested === "object") {
        return String(nested.id || nested.panel_discussion_id || "").trim();
    }
    return String(
        record?.panel_discussion_id ||
        (typeof nested === "string" ? nested : "") ||
        record?.pd_id ||
        ""
    ).trim();
};

export const hasPanelDiscussion = (record = {}) =>
    Boolean(record?.is_panel_discussion) || Boolean(getPanelDiscussionId(record));

const getAppointmentIdFromDiscussion = (record = {}) =>
    String(record.appointment_id || record.appointment?.id || record.raw?.appointment_id || "").trim();

export const listAllPanelDiscussions = async () => {
    const items = [];
    let page = 1;
    while (page <= 10) {
        const response = await panelDiscussionService.list({ page, page_size: 100 });
        const parsed = unwrapPaginated(response);
        items.push(...parsed.items.map(normalizePanelDiscussion));
        if (!parsed.next) break;
        page += 1;
    }
    return items;
};

export const getPanelDiscussionIdsByAppointment = async () => {
    const discussions = await listAllPanelDiscussions();
    const map = {};
    discussions.forEach((discussion) => {
        const appointmentId = getAppointmentIdFromDiscussion(discussion);
        if (!appointmentId || !discussion.id || map[appointmentId]) return;
        map[appointmentId] = discussion.id;
    });
    return map;
};

export const findPanelDiscussionIdByAppointmentId = async (appointmentId) => {
    const id = String(appointmentId || "").trim();
    if (!id) return "";
    const map = await getPanelDiscussionIdsByAppointment();
    return map[id] || "";
};

export const panelDiscussionService = {
    list: (params = {}) =>
        handleApiCall(
            () => API.get(`/doctors/panel-discussions/${buildQuery(params)}`),
            "Failed to fetch panel discussions"
        ),

    create: (payload) =>
        handleApiCall(
            () => API.post("/doctors/panel-discussions/", payload),
            "Failed to create panel discussion"
        ),

    update: (panelDiscussionId, payload) =>
        handleApiCall(
            () => API.patch(`/doctors/panel-discussions/${panelDiscussionId}/`, payload),
            "Failed to update panel discussion"
        ),

    getFullDetails: (panelDiscussionId) =>
        handleApiCall(
            () => API.get(`/doctors/panel-discussions/${panelDiscussionId}/full-details/`),
            "Failed to fetch panel discussion details"
        ),

    listInterest: (panelDiscussionId, params = {}) =>
        handleApiCall(
            () => API.get(`/doctors/panel-discussions/${panelDiscussionId}/interest/${buildQuery(params)}`),
            "Failed to fetch interest records"
        ),

    setInterest: (panelDiscussionId, isInterested) =>
        handleApiCall(
            () => API.patch(`/doctors/panel-discussions/${panelDiscussionId}/interest/`, {
                is_interested: Boolean(isInterested),
            }),
            "Failed to update interest"
        ),

    listRecords: (panelDiscussionId, params = {}) =>
        handleApiCall(
            () => API.get(`/doctors/panel-discussions/${panelDiscussionId}/records/${buildQuery(params)}`),
            "Failed to fetch discussion records"
        ),

    createRecord: (panelDiscussionId, payload) =>
        handleApiCall(
            () => API.post(`/doctors/panel-discussions/${panelDiscussionId}/records/`, payload),
            "Failed to create discussion record"
        ),

    getRecord: (panelDiscussionId, recordId) =>
        handleApiCall(
            () => API.get(`/doctors/panel-discussions/${panelDiscussionId}/records/${recordId}/`),
            "Failed to fetch discussion record"
        ),

    updateRecord: (panelDiscussionId, recordId, payload) =>
        handleApiCall(
            () => API.patch(`/doctors/panel-discussions/${panelDiscussionId}/records/${recordId}/`, payload),
            "Failed to update discussion record"
        ),

    deleteRecord: (panelDiscussionId, recordId) =>
        handleApiCall(
            () => API.delete(`/doctors/panel-discussions/${panelDiscussionId}/records/${recordId}/`),
            "Failed to delete discussion record"
        ),
};
