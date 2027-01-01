const inflightRequests = new Map();

export const dedupeInflight = (key, factory) => {
    if (!key) return Promise.resolve().then(factory);
    if (inflightRequests.has(key)) return inflightRequests.get(key);

    const request = Promise.resolve()
        .then(factory)
        .finally(() => {
            if (inflightRequests.get(key) === request) {
                inflightRequests.delete(key);
            }
        });

    inflightRequests.set(key, request);
    return request;
};
