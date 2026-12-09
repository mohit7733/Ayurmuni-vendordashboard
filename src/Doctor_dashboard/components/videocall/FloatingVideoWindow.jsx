import { useEffect, useRef } from "react";
import { Minus, Plus, X } from "lucide-react";

const MIN_WIDTH = 240;
const MIN_HEIGHT = 180;
const MARGIN = 8;
const SIZE_STEP = 1.18;

const CONTROL_SELECTOR =
  "button, a, input, textarea, select, label, .crossicomn, .video-call-no-drag, .video-call-resize";

const HANDLES = ["n", "s", "e", "w", "nw", "ne", "sw", "se"];
const RESIZE_CURSOR = {
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
};

function initialFrame() {
  if (typeof window === "undefined") {
    return { x: 24, y: 16, width: 380, height: 520 };
  }
  const width = Math.min(380, Math.max(MIN_WIDTH, window.innerWidth - MARGIN * 2));
  const height = Math.min(520, Math.max(MIN_HEIGHT, window.innerHeight - MARGIN * 2));
  return {
    width,
    height,
    x: Math.max(MARGIN, window.innerWidth - width - 12),
    y: Math.max(MARGIN, window.innerHeight - height - 12),
  };
}

function clampFrame(frame) {
  const viewportWidth = typeof window === "undefined" ? 1280 : window.innerWidth;
  const viewportHeight = typeof window === "undefined" ? 800 : window.innerHeight;
  const width = Math.min(
    Math.max(MIN_WIDTH, frame.width),
    Math.max(MIN_WIDTH, viewportWidth - MARGIN * 2)
  );
  const height = Math.min(
    Math.max(MIN_HEIGHT, frame.height),
    Math.max(MIN_HEIGHT, viewportHeight - MARGIN * 2)
  );
  const x = Math.min(Math.max(MARGIN, frame.x), Math.max(MARGIN, viewportWidth - width - MARGIN));
  const y = Math.min(Math.max(MARGIN, frame.y), Math.max(MARGIN, viewportHeight - height - MARGIN));
  return { x, y, width, height };
}

function resizeFrame(origin, dx, dy, direction) {
  let { x, y, width, height } = origin;

  if (direction.includes("e")) width += dx;
  if (direction.includes("w")) {
    width -= dx;
    x += dx;
  }
  if (direction.includes("s")) height += dy;
  if (direction.includes("n")) {
    height -= dy;
    y += dy;
  }

  if (width < MIN_WIDTH) {
    if (direction.includes("w")) x -= MIN_WIDTH - width;
    width = MIN_WIDTH;
  }
  if (height < MIN_HEIGHT) {
    if (direction.includes("n")) y -= MIN_HEIGHT - height;
    height = MIN_HEIGHT;
  }

  return { x, y, width, height };
}

function applyFrame(node, frame) {
  node.style.left = `${frame.x}px`;
  node.style.top = `${frame.y}px`;
  node.style.width = `${frame.width}px`;
  node.style.height = `${frame.height}px`;
}

export default function FloatingVideoWindow({ children, onClose }) {
  const nodeRef = useRef(null);
  const frameRef = useRef(clampFrame(initialFrame()));
  const dragCleanupRef = useRef(null);

  useEffect(() => {
    const node = nodeRef.current;
    if (node) applyFrame(node, frameRef.current);

    const onViewportResize = () => {
      frameRef.current = clampFrame(frameRef.current);
      if (nodeRef.current) applyFrame(nodeRef.current, frameRef.current);
    };

    window.addEventListener("resize", onViewportResize);
    return () => {
      window.removeEventListener("resize", onViewportResize);
      document.body.style.cursor = "";
    };
  }, []);

  const commit = (next) => {
    const frame = clampFrame(next);
    frameRef.current = frame;
    if (nodeRef.current) applyFrame(nodeRef.current, frame);
  };

  const startInteraction = (event, mode) => {
    if (event.button !== 0) return;
    if (mode === "move" && event.target.closest?.(CONTROL_SELECTOR)) return;

    event.preventDefault();
    dragCleanupRef.current?.();
    const origin = { ...frameRef.current };
    const startX = event.clientX;
    const startY = event.clientY;
    const direction = mode === "resize" ? event.currentTarget.dataset.resize : "";

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (mode === "move") {
        commit({ ...origin, x: origin.x + dx, y: origin.y + dy });
        return;
      }
      commit(resizeFrame(origin, dx, dy, direction));
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      document.body.style.cursor = "";
      dragCleanupRef.current = null;
    };

    dragCleanupRef.current = cleanup;
    document.body.style.cursor = mode === "move" ? "grabbing" : (RESIZE_CURSOR[direction] || "");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", cleanup);
  };

  const stepSize = (direction) => {
    const current = frameRef.current;
    const factor = direction > 0 ? SIZE_STEP : 1 / SIZE_STEP;
    const width = current.width * factor;
    const height = current.height * factor;
    const centerX = current.x + current.width / 2;
    const centerY = current.y + current.height / 2;
    commit({
      width,
      height,
      x: centerX - width / 2,
      y: centerY - height / 2,
    });
  };

  const frame = frameRef.current;

  return (
    <div
      ref={nodeRef}
      className="video-call-frame"
      style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
      onPointerDown={(event) => startInteraction(event, "move")}
      onDragStart={(event) => event.preventDefault()}
    >
      <div className="video-call-window relative h-full w-full overflow-hidden rounded-3xl bg-black">
        {children}
      </div>

      {HANDLES.map((direction) => (
        <span
          key={direction}
          data-resize={direction}
          className={`video-call-resize video-call-resize-${direction}`}
          onPointerDown={(event) => startInteraction(event, "resize")}
        />
      ))}

      <div className="video-call-chrome">
        <span className="video-call-chrome-grip" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </span>
        <span className="video-call-chrome-title">Consultation</span>
        <div className="video-call-chrome-actions video-call-no-drag">
          <div className="video-call-size-group">
            <button type="button" aria-label="Make call window smaller" onClick={() => stepSize(-1)}>
              <Minus size={14} strokeWidth={2.25} />
            </button>
            <button type="button" aria-label="Make call window larger" onClick={() => stepSize(1)}>
              <Plus size={14} strokeWidth={2.25} />
            </button>
          </div>
          <button type="button" className="video-call-close" aria-label="Close call window" onClick={onClose}>
            <X size={14} strokeWidth={2.25} />
          </button>
        </div>
      </div>
    </div>
  );
}
