import { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import Modal from "../Vendor_dashboard/components/shared/Modal";
import Button from "../Vendor_dashboard/components/shared/Button";
import { allowPageLeave, shouldConfirmPageLeave } from "../utils/pageLeave";

const MESSAGE = "If you refresh, your current action will be removed.";

function isRefreshShortcut(event) {
    if (event.key === "F5") return true;
    return (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "r";
}

export default function RefreshWarning() {
    const [open, setOpen] = useState(false);

    const cancelRefresh = useCallback(() => {
        setOpen(false);
    }, []);

    const confirmRefresh = useCallback(() => {
        allowPageLeave();
        window.location.reload();
    }, []);

    useEffect(() => {
        const onBeforeUnload = (event) => {
            if (!shouldConfirmPageLeave()) return;
            event.preventDefault();
            event.returnValue = MESSAGE;
        };

        const onKeyDown = (event) => {
            if (!isRefreshShortcut(event)) return;
            event.preventDefault();
            event.stopPropagation();
            setOpen(true);
        };

        window.addEventListener("beforeunload", onBeforeUnload);
        window.addEventListener("keydown", onKeyDown, true);
        return () => {
            window.removeEventListener("beforeunload", onBeforeUnload);
            window.removeEventListener("keydown", onKeyDown, true);
        };
    }, []);

    return (
        <Modal
            open={open}
            onClose={cancelRefresh}
            title="Refresh this page?"
            size="sm"
            footer={
                <>
                    <Button variant="secondary" onClick={cancelRefresh}>
                        Cancel
                    </Button>
                    <Button variant="danger" onClick={confirmRefresh}>
                        Yes, refresh
                    </Button>
                </>
            }
        >
            <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                    <AlertTriangle size={18} />
                </span>
                <p className="text-sm leading-6 text-gray-600">{MESSAGE}</p>
            </div>
        </Modal>
    );
}
