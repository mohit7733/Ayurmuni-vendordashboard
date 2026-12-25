// Isolated Panel Discussion data layer.
// Real endpoints will be wired here once the API is shared.
// Until then, preview records follow the shared response shape so the Doctor Dashboard UI can be reviewed.

const PREVIEW_STORAGE_KEY = "ayurmuni_panel_discussion_preview_v2";

const STATUS_VALUES = ["pending", "scheduled", "started", "completed", "cancelled"];

const PREVIEW_DISCUSSIONS = [
    {
        is_panel_discussion: true,
        is_panel_discussion_description: "Discussion about Ayurveda treatment approaches for chronic lifestyle disorders.",
        panel_discussion_id: "pd-1001",
        initiated_by: "doctor_uuid_anita",
        doctor_name: "Dr. Anita Sharma",
        specialization: "Kayachikitsa",
        interested_doctors: [
            { doctor_id: "doctor_uuid_1", doctor_name: "Dr. Rahul Mehta", specialization: "Panchakarma", interest_status: "interested", interested_at: "2026-12-20T09:15:00Z" },
            { doctor_id: "doctor_uuid_2", doctor_name: "Dr. Priya Nair", specialization: "Dravyaguna", interest_status: "not_interested", interested_at: null },
        ],
        selected_doctors: [],
        panel_discussion_status: "pending",
        meeting_date: null,
        meeting_time: null,
        meeting_link: null,
        last_result: {
            discussion_points: [],
            key_outcomes: [],
            recommendations: [],
            end_points: [],
            created_by: null,
            created_at: null,
        },
        completed_by: null,
        completed_at: null,
        created_at: "2026-12-18T08:00:00Z",
        updated_at: "2026-12-20T09:15:00Z",
    },
    {
        is_panel_discussion: true,
        is_panel_discussion_description: "Panel on integrating Panchakarma protocols with modern diagnostic support.",
        panel_discussion_id: "pd-1002",
        initiated_by: "doctor_uuid_vikram",
        doctor_name: "Dr. Vikram Joshi",
        specialization: "Panchakarma",
        interested_doctors: [
            { doctor_id: "doctor_uuid_3", doctor_name: "Dr. Meera Iyer", specialization: "Kayachikitsa", interest_status: "interested", interested_at: "2026-12-16T11:00:00Z" },
            { doctor_id: "doctor_uuid_4", doctor_name: "Dr. Arjun Patel", specialization: "Shalya Tantra", interest_status: "interested", interested_at: "2026-12-16T14:20:00Z" },
        ],
        selected_doctors: [
            { doctor_id: "doctor_uuid_vikram", doctor_name: "Dr. Vikram Joshi", specialization: "Panchakarma" },
            { doctor_id: "doctor_uuid_3", doctor_name: "Dr. Meera Iyer", specialization: "Kayachikitsa" },
            { doctor_id: "doctor_uuid_4", doctor_name: "Dr. Arjun Patel", specialization: "Shalya Tantra" },
        ],
        panel_discussion_status: "scheduled",
        meeting_date: "2026-12-28",
        meeting_time: "16:00",
        meeting_link: "https://meet.ayurmuni.in/panel-panchakarma",
        last_result: {
            discussion_points: [],
            key_outcomes: [],
            recommendations: [],
            end_points: [],
            created_by: null,
            created_at: null,
        },
        completed_by: null,
        completed_at: null,
        created_at: "2026-12-14T07:30:00Z",
        updated_at: "2026-12-22T10:00:00Z",
    },
    {
        is_panel_discussion: true,
        is_panel_discussion_description: "Live discussion on seasonal regimen and preventive Ayurveda for urban patients.",
        panel_discussion_id: "pd-1003",
        initiated_by: "doctor_uuid_kavya",
        doctor_name: "Dr. Kavya Reddy",
        specialization: "Swasthavritta",
        interested_doctors: [
            { doctor_id: "doctor_uuid_5", doctor_name: "Dr. Suresh Kumar", specialization: "Kayachikitsa", interest_status: "interested", interested_at: "2026-12-12T08:40:00Z" },
        ],
        selected_doctors: [
            { doctor_id: "doctor_uuid_kavya", doctor_name: "Dr. Kavya Reddy", specialization: "Swasthavritta" },
            { doctor_id: "doctor_uuid_5", doctor_name: "Dr. Suresh Kumar", specialization: "Kayachikitsa" },
        ],
        panel_discussion_status: "started",
        meeting_date: "2026-12-25",
        meeting_time: "11:00",
        meeting_link: "https://meet.ayurmuni.in/panel-seasonal-regimen",
        last_result: {
            discussion_points: [],
            key_outcomes: [],
            recommendations: [],
            end_points: [],
            created_by: null,
            created_at: null,
        },
        completed_by: null,
        completed_at: null,
        created_at: "2026-12-10T06:00:00Z",
        updated_at: "2026-12-25T05:30:00Z",
    },
    {
        is_panel_discussion: true,
        is_panel_discussion_description: "Completed discussion on evidence-informed use of classical formulations in metabolic care.",
        panel_discussion_id: "pd-1004",
        initiated_by: "doctor_uuid_neha",
        doctor_name: "Dr. Neha Kapoor",
        specialization: "Dravyaguna",
        interested_doctors: [
            { doctor_id: "doctor_uuid_6", doctor_name: "Dr. Amit Verma", specialization: "Kayachikitsa", interest_status: "interested", interested_at: "2026-12-02T10:00:00Z" },
            { doctor_id: "doctor_uuid_7", doctor_name: "Dr. Sana Qureshi", specialization: "Rasashastra", interest_status: "interested", interested_at: "2026-12-02T12:10:00Z" },
        ],
        selected_doctors: [
            { doctor_id: "doctor_uuid_neha", doctor_name: "Dr. Neha Kapoor", specialization: "Dravyaguna" },
            { doctor_id: "doctor_uuid_6", doctor_name: "Dr. Amit Verma", specialization: "Kayachikitsa" },
            { doctor_id: "doctor_uuid_7", doctor_name: "Dr. Sana Qureshi", specialization: "Rasashastra" },
        ],
        panel_discussion_status: "completed",
        meeting_date: "2026-12-12",
        meeting_time: "15:30",
        meeting_link: "https://meet.ayurmuni.in/panel-metabolic-care",
        last_result: {
            discussion_points: [
                "Reviewed classical indications for metabolic disorders.",
                "Compared formulation safety across age groups.",
                "Discussed follow-up intervals after the first consultation.",
            ],
            key_outcomes: [
                "Agreed on a shared screening checklist before starting formulations.",
                "Identified cases that need closer lab monitoring.",
            ],
            recommendations: [
                "Record diet, sleep, and activity along with the prescription.",
                "Schedule a review within 21 days for newly started formulations.",
            ],
            end_points: [
                "Classical formulations can be used with a documented monitoring plan.",
                "Panel members will share a common patient-education note.",
            ],
            created_by: "super_admin",
            created_at: "2026-12-12T17:10:00Z",
        },
        completed_by: "super_admin",
        completed_at: "2026-12-12T17:10:00Z",
        created_at: "2026-12-01T09:00:00Z",
        updated_at: "2026-12-12T17:10:00Z",
    },
    {
        is_panel_discussion: true,
        is_panel_discussion_description: "Cancelled discussion on collaborative care for post-Panchakarma recovery.",
        panel_discussion_id: "pd-1005",
        initiated_by: "doctor_uuid_rohan",
        doctor_name: "Dr. Rohan Desai",
        specialization: "Panchakarma",
        interested_doctors: [
            { doctor_id: "doctor_uuid_8", doctor_name: "Dr. Lata Menon", specialization: "Kayachikitsa", interest_status: "interested", interested_at: "2026-12-08T09:00:00Z" },
        ],
        selected_doctors: [],
        panel_discussion_status: "cancelled",
        meeting_date: null,
        meeting_time: null,
        meeting_link: null,
        last_result: {
            discussion_points: [],
            key_outcomes: [],
            recommendations: [],
            end_points: [],
            created_by: null,
            created_at: null,
        },
        completed_by: null,
        completed_at: null,
        created_at: "2026-12-06T08:00:00Z",
        updated_at: "2026-12-09T12:00:00Z",
    },
];

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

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

const ACTIVE_STATUSES = ["pending", "scheduled", "started"];

export const isActivePanelDiscussion = (status) => ACTIVE_STATUSES.includes(String(status || "").toLowerCase());

export const isMyPanelDiscussion = (discussion, currentDoctor = getCurrentDoctorIdentity()) => {
    const doctorId = String(currentDoctor?.id || "").trim();
    if (!doctorId) return false;
    return String(discussion?.initiated_by || "") === doctorId;
};

const buildMyPreviewDiscussion = () => {
    const currentDoctor = getCurrentDoctorIdentity();
    const doctorId = currentDoctor.id || "current_doctor";
    return {
        is_panel_discussion: true,
        is_panel_discussion_description: "Active discussion on practical Ayurveda protocols for follow-up care after consultation.",
        panel_discussion_id: "pd-mine-1000",
        initiated_by: doctorId,
        doctor_name: currentDoctor.name,
        specialization: currentDoctor.specialization || "Ayurveda",
        interested_doctors: [
            { doctor_id: "doctor_uuid_1", doctor_name: "Dr. Rahul Mehta", specialization: "Panchakarma", interest_status: "interested", interested_at: "2026-12-21T09:15:00Z" },
            { doctor_id: "doctor_uuid_3", doctor_name: "Dr. Meera Iyer", specialization: "Kayachikitsa", interest_status: "interested", interested_at: "2026-12-21T11:40:00Z" },
        ],
        selected_doctors: [
            { doctor_id: doctorId, doctor_name: currentDoctor.name, specialization: currentDoctor.specialization || "Ayurveda" },
            { doctor_id: "doctor_uuid_1", doctor_name: "Dr. Rahul Mehta", specialization: "Panchakarma" },
            { doctor_id: "doctor_uuid_3", doctor_name: "Dr. Meera Iyer", specialization: "Kayachikitsa" },
        ],
        panel_discussion_status: "started",
        meeting_date: "2026-12-25",
        meeting_time: "12:00",
        meeting_link: "https://meet.ayurmuni.in/panel-my-discussion",
        last_result: {
            discussion_points: [],
            key_outcomes: [],
            recommendations: [],
            end_points: [],
            created_by: null,
            created_at: null,
        },
        completed_by: null,
        completed_at: null,
        created_at: "2026-12-19T08:00:00Z",
        updated_at: "2026-12-25T06:00:00Z",
    };
};

const ensureMyPreviewDiscussion = (items) => {
    const currentDoctor = getCurrentDoctorIdentity();
    const doctorId = currentDoctor.id || "current_doctor";
    const hasMine = items.some((item) => String(item.initiated_by) === String(doctorId));
    if (hasMine) return items;
    return [buildMyPreviewDiscussion(), ...items];
};

const readPreviewStore = () => {
    try {
        const stored = JSON.parse(sessionStorage.getItem(PREVIEW_STORAGE_KEY) || "null");
        if (Array.isArray(stored) && stored.length) return ensureMyPreviewDiscussion(stored);
    } catch {
        // ignore malformed preview cache
    }
    return ensureMyPreviewDiscussion(
        PREVIEW_DISCUSSIONS.map((item) => ({ ...item, interested_doctors: [...(item.interested_doctors || [])] }))
    );
};

const writePreviewStore = (items) => {
    sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(items));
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

const pickSpecialization = (record) => {
    if (Array.isArray(record?.specializations) && record.specializations.length) {
        return record.specializations.filter(Boolean).join(", ");
    }
    return record?.specialization || record?.speciality || record?.doctor_specialization || "";
};

const pickDoctorName = (record) => {
    if (record?.doctor_name) return record.doctor_name;
    if (record?.name) return record.name;
    const fullName = `${record?.first_name || ""} ${record?.last_name || ""}`.trim();
    return fullName || "Doctor";
};

const normalizeDoctor = (doctor) => ({
    doctor_id: doctor?.doctor_id || doctor?.id || "",
    doctor_name: pickDoctorName(doctor),
    specialization: pickSpecialization(doctor),
    interest_status: doctor?.interest_status || "",
    interested_at: doctor?.interested_at || null,
});

export const normalizePanelDiscussion = (record = {}) => {
    const lastResult = record.last_result || {};
    const status = String(record.panel_discussion_status || record.status || "pending").toLowerCase();
    return {
        is_panel_discussion: Boolean(record.is_panel_discussion),
        is_panel_discussion_description: record.is_panel_discussion_description || record.description || "",
        panel_discussion_id: record.panel_discussion_id || record.id || "",
        initiated_by: record.initiated_by || record.doctor_id || "",
        doctor_name: pickDoctorName(record),
        specialization: pickSpecialization(record),
        interested_doctors: asList(record.interested_doctors).map(normalizeDoctor),
        selected_doctors: asList(record.selected_doctors || record.scheduled_doctors).map(normalizeDoctor),
        panel_discussion_status: STATUS_VALUES.includes(status) ? status : "pending",
        meeting_date: record.meeting_date || record.scheduled_date || null,
        meeting_time: record.meeting_time || record.scheduled_time || null,
        meeting_link: record.meeting_link || record.meeting_url || record.join_link || null,
        last_result: {
            discussion_points: toTextList(lastResult.discussion_points),
            key_outcomes: toTextList(lastResult.key_outcomes),
            recommendations: toTextList(lastResult.recommendations),
            end_points: toTextList(lastResult.end_points || lastResult.final_conclusions || lastResult.conclusions),
            created_by: lastResult.created_by || null,
            created_at: lastResult.created_at || null,
        },
        completed_by: record.completed_by || null,
        completed_at: record.completed_at || null,
        created_at: record.created_at || null,
        updated_at: record.updated_at || null,
    };
};

const unwrapList = (payload) => {
    const data = payload?.data?.data ?? payload?.data ?? payload;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data?.panel_discussions)) return data.panel_discussions;
    return [];
};

export const panelDiscussionService = {
    list: async () => {
        await delay();
        const items = readPreviewStore()
            .map(normalizePanelDiscussion)
            .filter((item) => item.is_panel_discussion);
        return { data: { success: true, data: items } };
    },

    getById: async (panelDiscussionId) => {
        await delay();
        const item = readPreviewStore()
            .map(normalizePanelDiscussion)
            .find((discussion) => discussion.panel_discussion_id === panelDiscussionId);
        if (!item) {
            return Promise.reject({ message: "Panel discussion not found", status: 404 });
        }
        return { data: { success: true, data: item } };
    },

    expressInterest: async (panelDiscussionId) => {
        await delay();
        const currentDoctor = getCurrentDoctorIdentity();
        const items = readPreviewStore();
        const index = items.findIndex((item) => item.panel_discussion_id === panelDiscussionId);
        if (index < 0) {
            return Promise.reject({ message: "Panel discussion not found", status: 404 });
        }

        const discussion = { ...items[index] };
        const interestedDoctors = asList(discussion.interested_doctors).map((doctor) => ({ ...doctor }));
        const doctorId = currentDoctor.id || "current_doctor";
        const existingIndex = interestedDoctors.findIndex((doctor) => String(doctor.doctor_id) === String(doctorId));
        const interestRecord = {
            doctor_id: doctorId,
            doctor_name: currentDoctor.name,
            specialization: currentDoctor.specialization,
            interest_status: "interested",
            interested_at: new Date().toISOString(),
        };

        if (existingIndex >= 0) {
            interestedDoctors[existingIndex] = { ...interestedDoctors[existingIndex], ...interestRecord };
        } else {
            interestedDoctors.push(interestRecord);
        }

        discussion.interested_doctors = interestedDoctors;
        discussion.updated_at = new Date().toISOString();
        items[index] = discussion;
        writePreviewStore(items);

        return { data: { success: true, data: normalizePanelDiscussion(discussion) } };
    },

    complete: async (panelDiscussionId, payload = {}) => {
        await delay();
        const currentDoctor = getCurrentDoctorIdentity();
        const items = readPreviewStore();
        const index = items.findIndex((item) => item.panel_discussion_id === panelDiscussionId);
        if (index < 0) {
            return Promise.reject({ message: "Panel discussion not found", status: 404 });
        }

        const discussion = { ...items[index] };
        if (!isMyPanelDiscussion(discussion, currentDoctor)) {
            return Promise.reject({ message: "Only the initiating doctor can complete this discussion", status: 403 });
        }
        if (String(discussion.panel_discussion_status) !== "started") {
            return Promise.reject({ message: "This discussion can be completed after it has started", status: 400 });
        }

        const now = new Date().toISOString();
        discussion.panel_discussion_status = "completed";
        discussion.last_result = {
            discussion_points: toTextList(payload.discussion_points),
            key_outcomes: toTextList(payload.key_outcomes),
            recommendations: toTextList(payload.recommendations),
            end_points: toTextList(payload.end_points || payload.final_conclusions),
            created_by: currentDoctor.id || "current_doctor",
            created_at: now,
        };
        discussion.completed_by = currentDoctor.id || "current_doctor";
        discussion.completed_at = now;
        discussion.updated_at = now;
        items[index] = discussion;
        writePreviewStore(items);

        return { data: { success: true, data: normalizePanelDiscussion(discussion) } };
    },

    unwrapList,
};
