import API from "./api";
import { getApiErrorMessage } from "../utils/apiError";
import { dedupeInflight } from "../utils/inflight";
import { getRequiredconfigurationsPolicies } from "./policyService";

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

const asArray = (value) => (Array.isArray(value) ? value : []);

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
                    : Array.isArray(body?.doctors)
                        ? body.doctors
                        : Array.isArray(nested?.doctors)
                            ? nested.doctors
                            : Array.isArray(body?.dietitians)
                                ? body.dietitians
                                : Array.isArray(nested?.dietitians)
                                    ? nested.dietitians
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
        if (data.referral && typeof data.referral === "object") return data.referral;
        if (data.doctor && typeof data.doctor === "object" && !data.id) return data.doctor;
        return data;
    }
    return null;
};

const pickName = (value = {}) => {
    if (!value || typeof value !== "object") return "";
    const fullName = `${value.first_name || ""} ${value.last_name || ""}`.trim();
    return value.name || value.doctor_name || value.full_name || (fullName ? `Dr. ${fullName}` : "");
};

const formatExperience = (value) => {
    if (value === undefined || value === null || value === "") return "";
    const numeric = Number(value);
    if (Number.isFinite(numeric) && String(value).trim() !== "") {
        const years = Number.isInteger(numeric) ? String(numeric) : String(numeric);
        return `${years} years`;
    }
    return String(value);
};

const pickSpecialization = (value = {}) => {
    if (!value || typeof value !== "object") return "";
    if (Array.isArray(value.specializations)) {
        return value.specializations
            .map((item) => (typeof item === "string" ? item : item?.name || item?.title || ""))
            .filter(Boolean)
            .join(", ");
    }
    return value.specialization || value.speciality || value.specialty || "";
};

export const normalizeReferralDoctor = (record = {}) => {
    if (!record || typeof record !== "object") return null;
    const nested = record.doctor && typeof record.doctor === "object" ? record.doctor : record;
    const id = String(nested.id || nested.doctor_id || record.referred_doctor_id || record.id || "").trim();
    if (!id) return null;
    return {
        id,
        name: pickName(nested) || pickName(record) || "Doctor",
        specialization: pickSpecialization(nested) || pickSpecialization(record),
        qualification: nested.qualification || nested.qualifications || record.qualification || "",
        experience: formatExperience(nested.experience || nested.experience_years || nested.years_of_experience || record.experience || record.experience_years || ""),
        languages: asArray(nested.languages || record.languages),
        consultationFee: nested.actual_fee ?? nested.consultation_fee ?? nested.fee ?? nested.consultationFee ?? record.actual_fee ?? record.consultation_fee ?? "",
        actualFee: nested.actual_fee ?? nested.consultation_fee ?? nested.fee ?? nested.consultationFee ?? record.actual_fee ?? record.consultation_fee ?? "",
        globalFee: nested.global_fee ?? record.global_fee ?? "",
        rating: nested.rating ?? nested.average_rating ?? record.rating ?? "",
        clinic: nested.clinic || nested.clinic_name || nested.hospital || nested.city || record.clinic || record.city || "",
        bio: nested.bio || nested.about || nested.description || record.bio || "",
        profileImage: nested.profile_image || nested.image || nested.photo || "",
        slots: asArray(nested.available_slots || nested.slots || record.available_slots),
        raw: record,
    };
};

const normalizeOneSlot = (slot = {}, fallbackDate = "") => {
    if (!slot || typeof slot !== "object") return null;
    const id = String(slot.id || slot.slot_id || slot.availability_id || "").trim();
    const date = slot.date || slot.appointment_date || slot.slot_date || fallbackDate || "";
    const start = slot.start_time || slot.start || slot.from_time || "";
    const end = slot.end_time || slot.end || slot.to_time || "";
    if (!id && !start) return null;
    const unavailable = slot.available === false
        || slot.is_available === false
        || slot.is_booked === true
        || (slot.status && String(slot.status).toLowerCase() !== "available");
    return {
        id: id || `${date}-${String(start).slice(0, 5)}`,
        date,
        start_time: start,
        end_time: end,
        available: !unavailable,
        raw: slot,
    };
};

export const normalizeReferralSlots = (payload) => {
    const body = payload?.data ?? payload ?? {};
    const nested = body?.data ?? body;
    const collected = [];

    const pushSlots = (list, fallbackDate = "") => {
        asArray(list).forEach((slot) => {
            const normalized = normalizeOneSlot(slot, fallbackDate);
            if (normalized?.available) collected.push(normalized);
        });
    };

    if (Array.isArray(nested)) {
        pushSlots(nested);
    } else if (Array.isArray(nested?.slots)) {
        pushSlots(nested.slots, nested.date);
    } else if (Array.isArray(nested?.results)) {
        pushSlots(nested.results);
    } else if (Array.isArray(nested?.available_slots)) {
        pushSlots(nested.available_slots, nested.date);
    } else if (nested && typeof nested === "object") {
        Object.entries(nested).forEach(([key, value]) => {
            if (Array.isArray(value) && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
                pushSlots(value, key);
            }
        });
        if (!collected.length && Array.isArray(body?.slots)) {
            pushSlots(body.slots, body.date);
        }
    }

    return collected;
};

const pickAppointmentId = (record = {}) =>
    record.source_appointment_id
    || record.appointment_id
    || record.source_appointment?.id
    || record.consultation_id
    || record.appointment?.id
    || "";

const pickReferredAppointmentId = (record = {}) =>
    record.referred_appointment_id
    || record.referred_appointment?.id
    || record.booked_appointment_id
    || record.new_appointment_id
    || record.follow_up_appointment_id
    || "";

const pickSlot = (record = {}) => {
    const slotSource = record.slot || record.selected_slot || record.appointment_slot || record.preferred_slot || {};
    const date = slotSource.date || record.proposed_date || record.appointment_date || record.slot_date || record.referred_appointment?.appointment_date || "";
    const start = slotSource.start_time || record.proposed_start_time || record.start_time || record.referred_appointment?.start_time || "";
    const end = slotSource.end_time || record.proposed_end_time || record.end_time || record.referred_appointment?.end_time || "";
    const id = slotSource.id || record.slot_id || "";
    const consultationType = slotSource.consultation_type || record.consultation_type || "";
    if (!date && !start && !id) return null;
    return {
        id,
        date,
        start_time: start,
        end_time: end,
        consultation_type: consultationType,
    };
};

const pickReferralType = (record = {}, fallbackType = "doctor") => {
    const value = String(record.referral_type || record.type || fallbackType || "doctor").toLowerCase();
    if (value === "diet") return "diet";
    if (value === "allopathy") return "allopathy";
    return "doctor";
};

const pickAllopathySpecialty = (record = {}) => {
    const specialty = record.specialty;
    if (record.specialty_other) return record.specialty_other;
    if (record.specialty_name) return record.specialty_name;
    if (typeof specialty === "string") return specialty;
    if (specialty && typeof specialty === "object") return specialty.name || specialty.title || "";
    return "";
};

const normalizeAllopathySpecialty = (record = {}) => {
    if (!record || typeof record !== "object") return null;
    const id = String(record.id || "").trim();
    const name = String(record.name || "").trim();
    if (!id || !name || record.is_active === false) return null;
    return {
        id,
        name,
        isOther: record.is_other === true || name.toLowerCase() === "other",
        sequence: Number(record.sequence) || 0,
    };
};

export const normalizeDoctorReferral = (record = {}, fallbackType = "doctor") => {
    if (!record || typeof record !== "object") return null;
    const referredDoctor = normalizeReferralDoctor(
        record.referred_doctor || record.referred_to || record.dietitian || record.doctor || {
            id: record.referred_doctor_id || record.referred_dietitian_id,
            name: record.referred_doctor_name || record.referred_dietitian_name,
            specialization: record.specialization,
        }
    );
    const referringDoctor = record.referring_doctor || record.referred_by || {};
    const paymentWaived = record.payment_waived === true;
    const fee = record.consultation_fee ?? record.amount ?? referredDoctor?.consultationFee ?? 0;

    const type = pickReferralType(record, fallbackType);
    const isAllopathy = type === "allopathy";

    return {
        id: record.id || record.referral_id,
        type,
        status: record.status || (isAllopathy ? "submitted" : "pending_patient_confirmation"),
        appointmentId: pickAppointmentId(record),
        referredAppointmentId: pickReferredAppointmentId(record),
        patientId: record.patient_id || record.patient?.id || "",
        referredBy: pickName(referringDoctor) || record.referring_doctor_name || record.shared_by_name || "Current doctor",
        referredById: referringDoctor.id || record.referring_doctor_id || "",
        referredTo: isAllopathy ? null : referredDoctor,
        specialty: isAllopathy ? pickAllopathySpecialty(record) : "",
        specialtyId: record.specialty_id || record.specialty?.id || "",
        reason: record.reason || "",
        notes: record.additional_notes || record.notes || "",
        shareRecords: isAllopathy ? record.share_records === true : record.share_records !== false,
        slot: isAllopathy ? null : pickSlot(record),
        payment: isAllopathy ? null : {
            bookedWithinWindow: paymentWaived,
            amount: paymentWaived ? 0 : Number(fee) || 0,
            paymentRequired: record.payment_required === true,
            waiverEligible: record.waiver_eligible,
            waiverBlockReason: record.waiver_block_reason || "",
        },
        payment_waived: paymentWaived,
        payment_required: record.payment_required === true,
        waiver_eligible: record.waiver_eligible,
        waiver_block_reason: record.waiver_block_reason || "",
        createdAt: record.created_at || record.createdAt || new Date().toISOString(),
        bookedAt: record.booked_at || record.confirmed_at || null,
        bookingCode: record.booking_code || "",
        raw: record,
    };
};

const firstArray = (...values) => values.find((value) => Array.isArray(value)) || [];

const uniqueById = (items = []) => {
    const seen = new Set();
    return items.filter((item) => {
        const key = item?.id || item?.url || item?.name;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    });
};

const normalizeSharedConsultation = (record = {}) => {
    if (!record || typeof record !== "object") return null;
    return {
        id: record.id || record.appointment_id || record.prescription_id || "",
        appointmentDate: record.appointment_date || record.date || record.created_at || "",
        startTime: record.start_time || "",
        endTime: record.end_time || "",
        doctorName: record.doctor_name || record.doctor?.full_name || record.doctor?.name || pickName(record.doctor || {}),
        symptomDescription: record.symptom_description || record.chief_complaint || record.complaint || record.concern || "",
        diagnosis: record.diagnosis_advice || record.diagnosis || "",
        clinicalNotes: record.clinical_notes || record.notes || "",
        prescriptions: firstArray(record.prescription_items, record.prescriptions, record.medicines),
        raw: record,
    };
};

const normalizeSharedDocument = (record = {}) => {
    if (!record || typeof record !== "object") return null;
    return {
        id: record.id || record.document_id || record.file || record.url || "",
        name: record.name || record.title || record.file_name || record.document_name || record.description || "Medical record",
        type: record.medical_record_type || record.file_type || record.type || record.document_type || "",
        url: record.file || record.url || record.document_url || record.file_url || "",
        createdAt: record.created_at || record.uploaded_at || "",
        raw: record,
    };
};

export const normalizeSharedRecords = (payload, referral = {}) => {
    const body = payload?.data ?? payload ?? {};
    const data = body?.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : body;
    const referringDoctor = data.referring_doctor
        || data.referral?.referring_doctor
        || data.referred_by
        || data.shared_by
        || {};
    const consultations = firstArray(
        data.consultation_history,
        data.consultations,
        data.history,
        data.prescriptions,
        data.medical_history,
        data.shared_history,
        data.appointment_history,
        Array.isArray(data.records) ? data.records : null
    ).map(normalizeSharedConsultation).filter(Boolean);
    const documents = uniqueById(firstArray(
        data.documents,
        data.shared_documents,
        data.medical_records,
        data.files,
        data.patient_documents
    ).map(normalizeSharedDocument).filter(Boolean));
    const uniqueConsultations = uniqueById(consultations);

    return {
        referralId: data.referral_id || data.id || referral.id || "",
        sharedBy: pickName(referringDoctor) || data.referring_doctor_name || data.referral?.referring_doctor_name || data.shared_by_name || referral.referredBy || "",
        reason: data.reason || data.referral?.reason || referral.reason || "",
        consultations: uniqueConsultations,
        documents,
        raw: data,
    };
};

export const resolveDisplayedFee = (globalFee, actualFee) => {
    const globalNumber = Number(globalFee);
    if (!Number.isFinite(globalNumber) || globalNumber === 0) {
        return actualFee;
    }
    return globalFee;
};

let cachedGlobalFee;
let globalFeeRequest;

const getGlobalConsultationFee = async () => {
    if (cachedGlobalFee !== undefined) return cachedGlobalFee;
    if (!globalFeeRequest) {
        globalFeeRequest = getRequiredconfigurationsPolicies("doctor_services")
            .then((response) => {
                cachedGlobalFee = response?.configuration?.consultation?.fee?.global_fee ?? 0;
                return cachedGlobalFee;
            })
            .catch(() => 0)
            .finally(() => {
                globalFeeRequest = null;
            });
    }
    return globalFeeRequest;
};

const applyDisplayedDoctorFee = (doctor, fallbackGlobalFee) => {
    if (!doctor) return doctor;
    const actualFee = doctor.actualFee ?? doctor.consultationFee ?? "";
    const globalFee = doctor.globalFee !== "" && doctor.globalFee != null ? doctor.globalFee : fallbackGlobalFee;
    return {
        ...doctor,
        actualFee,
        globalFee,
        consultationFee: resolveDisplayedFee(globalFee, actualFee),
    };
};

const applyDisplayedReferralFee = (referral, fallbackGlobalFee) => {
    if (!referral) return referral;
    const referredTo = applyDisplayedDoctorFee(referral.referredTo, fallbackGlobalFee);
    const actualFee = referral.payment?.amount || referredTo?.actualFee || referredTo?.consultationFee || 0;
    const displayedFee = resolveDisplayedFee(referredTo?.globalFee ?? fallbackGlobalFee, actualFee);
    return {
        ...referral,
        referredTo,
        payment: referral.payment
            ? {
                ...referral.payment,
                amount: referral.payment.bookedWithinWindow ? 0 : Number(displayedFee) || 0,
            }
            : referral.payment,
    };
};

const handleServiceError = (error, fallback) => {
    const message = getApiErrorMessage(error, fallback);
    return Promise.reject({
        message,
        status: error?.response?.status || error?.status || 500,
        originalError: error,
        data: error?.response?.data || error?.data || null,
        apiToastShown: Boolean(error?.apiToastShown),
    });
};

export const referralService = {
    getReferralDoctors: async (params = {}) => {
        try {
            const [response, globalFee] = await Promise.all([
                API.get(`/doctors/referrals/doctors/${buildQuery(params)}`),
                getGlobalConsultationFee(),
            ]);
            const paginated = unwrapPaginated(response);
            return {
                ...paginated,
                items: paginated.items
                    .map(normalizeReferralDoctor)
                    .filter(Boolean)
                    .map((doctor) => applyDisplayedDoctorFee(doctor, globalFee)),
            };
        } catch (error) {
            return handleServiceError(error, "Unable to load doctors for referral");
        }
    },

    getReferralDoctorSlots: async (doctorId, params = {}) => {
        if (!doctorId) {
            return Promise.reject({ message: "Doctor ID is required", status: 400, data: null });
        }
        try {
            const response = await API.get(`/doctors/referrals/doctors/${doctorId}/slots/${buildQuery(params)}`);
            return {
                items: normalizeReferralSlots(response),
                body: unwrapBody(response),
            };
        } catch (error) {
            return handleServiceError(error, "Unable to load referred doctor slots");
        }
    },

    createDoctorReferral: async (payload) => {
        const referralType = payload?.referral_type === "diet" ? "diet" : "";
        try {
            const [response, globalFee] = await Promise.all([
                API.post(`/doctors/referrals/${buildQuery(referralType ? { referral_type: referralType } : {})}`, payload),
                getGlobalConsultationFee(),
            ]);
            return applyDisplayedReferralFee(
                normalizeDoctorReferral(unwrapItem(response), referralType || "doctor"),
                globalFee
            );
        } catch (error) {
            return handleServiceError(error, referralType === "diet" ? "Unable to create diet referral" : "Unable to create doctor referral");
        }
    },

    getAllopathySpecialties: async () => {
        try {
            const response = await dedupeInflight(
                "referrals:allopathy-specialties",
                () => API.get("/doctors/referrals/allopathy-specialties/")
            );
            const body = unwrapBody(response);
            const data = body?.data ?? body;
            const items = Array.isArray(data)
                ? data
                : Array.isArray(data?.results)
                    ? data.results
                    : [];
            return items
                .map(normalizeAllopathySpecialty)
                .filter(Boolean)
                .sort((a, b) => a.sequence - b.sequence);
        } catch (error) {
            return handleServiceError(error, "Unable to load allopathy specialties");
        }
    },

    createAllopathyReferral: async (payload) => {
        try {
            const response = await API.post("/doctors/referrals/", {
                referral_type: "allopathy",
                appointment_id: payload.appointment_id,
                specialty_id: payload.specialty_id,
                ...(payload.specialty_other ? { specialty_other: payload.specialty_other } : {}),
                reason: payload.reason,
                additional_notes: payload.additional_notes || "",
            });
            return normalizeDoctorReferral(unwrapItem(response), "allopathy");
        } catch (error) {
            return handleServiceError(error, "Unable to create allopathy referral");
        }
    },

    listDoctorReferrals: async (params = {}) => {
        const fallbackType = params?.referral_type === "diet"
            ? "diet"
            : params?.referral_type === "allopathy"
                ? "allopathy"
                : "doctor";
        try {
            const requests = [
                dedupeInflight(
                    `referrals:${buildQuery(params)}`,
                    () => API.get(`/doctors/referrals/${buildQuery(params)}`)
                ),
            ];
            if (fallbackType !== "allopathy") {
                requests.push(getGlobalConsultationFee());
            }
            const [response, globalFee] = await Promise.all(requests);
            const paginated = unwrapPaginated(response);
            return {
                ...paginated,
                items: paginated.items
                    .map((item) => normalizeDoctorReferral(item, fallbackType))
                    .filter((item) => item?.id)
                    .map((item) => fallbackType === "allopathy" ? item : applyDisplayedReferralFee(item, globalFee)),
            };
        } catch (error) {
            const fallbackMessage = fallbackType === "diet"
                ? "Unable to load diet referrals"
                : fallbackType === "allopathy"
                    ? "Unable to load allopathy referrals"
                    : "Unable to load doctor referrals";
            return handleServiceError(error, fallbackMessage);
        }
    },

    listReferralsByDirection: async (params = {}) => {
        const baseParams = { ...params };
        delete baseParams.referral_type;
        const includeAllopathy = (params.direction || "outgoing") !== "incoming";
        const requests = [
            referralService.listDoctorReferrals({ ...baseParams, referral_type: "doctor" }),
            referralService.listDoctorReferrals({ ...baseParams, referral_type: "diet" }),
        ];
        if (includeAllopathy) {
            requests.push(referralService.listDoctorReferrals({ ...baseParams, referral_type: "allopathy" }));
        }
        const results = await Promise.allSettled(requests);
        const items = [];
        const errors = [];
        results.forEach((result) => {
            if (result.status === "fulfilled") {
                items.push(...(result.value.items || []));
            } else {
                errors.push(result.reason);
            }
        });
        if (!items.length && errors.length === results.length) {
            return Promise.reject(errors[0]);
        }
        return { items, errors };
    },

    listOutgoingReferrals: async (params = {}) =>
        referralService.listReferralsByDirection({ ...params, direction: params.direction || "outgoing" }),

    listIncomingReferrals: async (params = {}) =>
        referralService.listReferralsByDirection({ ...params, direction: "incoming" }),

    actOnDoctorReferral: async (referralId, action) => {
        if (!referralId) {
            return Promise.reject({ message: "Referral ID is required", status: 400, data: null });
        }
        try {
            const [response, globalFee] = await Promise.all([
                API.post(`/doctors/referrals/${referralId}/action/`, { action }),
                getGlobalConsultationFee(),
            ]);
            return applyDisplayedReferralFee(normalizeDoctorReferral(unwrapItem(response)), globalFee)
                || { id: referralId, status: action === "confirm" ? "booked" : "declined" };
        } catch (error) {
            return handleServiceError(error, action === "decline" ? "Unable to decline referral" : "Unable to confirm referral");
        }
    },

    getSharedRecords: async (referralId, params = {}) => {
        if (!referralId) {
            return Promise.reject({ message: "Referral ID is required", status: 400, data: null });
        }
        try {
            const response = await dedupeInflight(
                `shared-records:${referralId}:${buildQuery(params)}`,
                () => API.get(`/doctors/referrals/${referralId}/shared-records/${buildQuery(params)}`)
            );
            return normalizeSharedRecords(unwrapBody(response));
        } catch (error) {
            return handleServiceError(error, "Unable to load shared patient records");
        }
    },
};

export default referralService;
