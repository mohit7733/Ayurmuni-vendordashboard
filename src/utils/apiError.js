import toast from "react-hot-toast";

const SKIP_KEYS = new Set([
    "success",
    "message",
    "detail",
    "status",
    "code",
    "error",
    "status_code",
]);

const humanizeField = (field) => {
    if (!field || field === "non_field_errors" || field === "detail") return "";
    return String(field)
        .replace(/[_\-.]+/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/\b\w/g, (char) => char.toUpperCase());
};

const pushMessage = (bucket, field, text) => {
    const clean = String(text ?? "").trim();
    if (!clean) return;
    const label = humanizeField(field);
    bucket.push(label ? `${label}: ${clean}` : clean);
};

const walkErrors = (value, field, bucket) => {
    if (value == null || value === false || value === true) return;

    if (typeof value === "string" || typeof value === "number") {
        pushMessage(bucket, field, value);
        return;
    }

    if (Array.isArray(value)) {
        value.forEach((item) => {
            if (item && typeof item === "object" && !Array.isArray(item)) {
                Object.entries(item).forEach(([key, nested]) => walkErrors(nested, key, bucket));
            } else {
                walkErrors(item, field, bucket);
            }
        });
        return;
    }

    if (typeof value === "object") {
        Object.entries(value).forEach(([key, nested]) => walkErrors(nested, key, bucket));
    }
};

export const getApiErrorPayload = (error) => {
    if (!error) return null;
    if (typeof error === "string") return error;
    return (
        error?.response?.data ||
        error?.data ||
        error?.originalError?.response?.data ||
        null
    );
};

/**
 * Prefer field errors such as errors.gender over a generic wrapper
 * message like "Invalid data provided".
 */
export const formatApiErrorData = (data, fallback = "") => {
    if (data == null || data === "") return fallback;
    if (typeof data === "string" || typeof data === "number") return String(data);

    const fieldMessages = [];
    if (data.errors) {
        walkErrors(data.errors, "", fieldMessages);
    } else {
        // Django-style bodies put field errors on the root: { gender: ["..."] }.
        // Ignore nested objects such as `data`, which are payloads, not validation errors.
        Object.entries(data).forEach(([key, value]) => {
            if (SKIP_KEYS.has(key) || !Array.isArray(value)) return;
            if (value.every((item) => item == null || ["string", "number"].includes(typeof item))) {
                walkErrors(value, key, fieldMessages);
            }
        });
    }

    if (fieldMessages.length > 0) {
        return [...new Set(fieldMessages)].join(" • ");
    }

    const nestedErrorMessage = typeof data.error === "string"
        ? data.error
        : (typeof data.error?.message === "string" ? data.error.message : "");
    const message = data.detail || data.message || nestedErrorMessage;
    if (typeof message === "string" && message.trim()) return message.trim();
    if (Array.isArray(message)) {
        const joined = message.map((item) => String(item || "").trim()).filter(Boolean).join(" • ");
        if (joined) return joined;
    }

    return fallback;
};

export const applyDetailedApiMessage = (data) => {
    if (!data || typeof data !== "object" || Array.isArray(data)) return "";
    const detailed = formatApiErrorData(data, "");
    if (!detailed) return "";
    const current = typeof data.message === "string" ? data.message.trim() : "";
    if (detailed !== current) {
        data.message = detailed;
    }
    return data.message || detailed;
};

export const getApiErrorMessage = (error, fallback = "Something went wrong") => {
    const fromPayload = formatApiErrorData(getApiErrorPayload(error), "");
    if (fromPayload) return fromPayload;

    const rawMessage = typeof error?.message === "string" ? error.message.trim() : "";
    if (rawMessage && !/^Request failed with status code \d+$/i.test(rawMessage)) {
        return rawMessage;
    }

    return fallback;
};

export const getApiFieldErrors = (errorOrData) => {
    const data = getApiErrorPayload(errorOrData) || errorOrData;
    const errors = data?.errors;
    const map = {};
    if (!errors || typeof errors !== "object" || Array.isArray(errors)) return map;

    Object.entries(errors).forEach(([field, value]) => {
        const messages = [];
        walkErrors(value, "", messages);
        if (messages.length) map[field] = [...new Set(messages)].join(" ");
    });

    return map;
};

export const wasApiErrorToasted = (error) =>
    Boolean(error?.apiToastShown || error?.originalError?.apiToastShown);

/** Toast only when the axios interceptor has not already shown this failure. */
export const notifyApiError = (error, fallback = "Something went wrong") => {
    if (wasApiErrorToasted(error)) return;
    toast.error(getApiErrorMessage(error, fallback));
};
