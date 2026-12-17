import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { Minus, PictureInPicture2, Plus, X } from "lucide-react";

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

function readSafeInsets() {
  if (typeof document === "undefined") {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  const style = getComputedStyle(document.documentElement);
  const px = (name) => {
    const value = parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? value : 0;
  };
  return {
    top: px("--call-safe-top"),
    right: px("--call-safe-right"),
    bottom: px("--call-safe-bottom"),
    left: px("--call-safe-left"),
  };
}

function viewportBox() {
  if (typeof window === "undefined") {
    return { left: 0, top: 0, width: 1280, height: 800, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
  }
  const visual = window.visualViewport;
  const safe = readSafeInsets();
  return {
    left: (visual?.offsetLeft || 0) + safe.left,
    top: (visual?.offsetTop || 0) + safe.top,
    width: Math.max(0, (visual?.width || window.innerWidth) - safe.left - safe.right),
    height: Math.max(0, (visual?.height || window.innerHeight) - safe.top - safe.bottom),
    safe,
  };
}

function preferredSize(viewportWidth, viewportHeight) {
  if (viewportWidth < 640) {
    return {
      width: Math.min(300, Math.max(220, viewportWidth - 72)),
      height: Math.min(400, Math.max(240, Math.round(viewportHeight * 0.48))),
    };
  }
  if (viewportWidth < 1024) {
    return {
      width: Math.min(360, Math.max(260, viewportWidth - 48)),
      height: Math.min(500, Math.max(280, Math.round(viewportHeight * 0.58))),
    };
  }
  return {
    width: Math.min(380, Math.max(MIN_WIDTH, viewportWidth - 24)),
    height: Math.min(520, Math.max(MIN_HEIGHT, viewportHeight - 24)),
  };
}

function initialFrame() {
  const viewport = viewportBox();
  const size = preferredSize(viewport.width, viewport.height);
  return clampFrame({
    width: size.width,
    height: size.height,
    x: viewport.left + viewport.width - size.width - 12,
    y: viewport.top + viewport.height - size.height - 12,
  });
}

function clampFrame(frame) {
  const viewport = viewportBox();
  // A hidden tab often reports a 0×0 viewport. Keep the last real size.
  if (viewport.width < 240 || viewport.height < 180) return frame;
  const maxWidth = Math.max(0, viewport.width - MARGIN * 2);
  const maxHeight = Math.max(0, viewport.height - MARGIN * 2);
  const width = Math.min(Math.max(frame.width, Math.min(MIN_WIDTH, maxWidth)), maxWidth);
  const height = Math.min(Math.max(frame.height, Math.min(MIN_HEIGHT, maxHeight)), maxHeight);
  const minX = viewport.left + MARGIN;
  const minY = viewport.top + MARGIN;
  const maxX = viewport.left + viewport.width - width - MARGIN;
  const maxY = viewport.top + viewport.height - height - MARGIN;
  return {
    width,
    height,
    x: Math.min(Math.max(minX, frame.x), Math.max(minX, maxX)),
    y: Math.min(Math.max(minY, frame.y), Math.max(minY, maxY)),
  };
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

const MINIMIZED_WIDTH = 320;
const MINIMIZED_HEIGHT = 400;

function applyFrame(node, frame, pipWindow) {
  if (!node) return;
  const external = Boolean(pipWindow && !pipWindow.closed);
  const next = external
    ? { left: "0px", top: "0px", width: "100%", height: "100%" }
    : {
      left: `${frame.x}px`,
      top: `${frame.y}px`,
      width: `${frame.width}px`,
      height: `${frame.height}px`,
    };
  if (
    node.style.left === next.left &&
    node.style.top === next.top &&
    node.style.width === next.width &&
    node.style.height === next.height &&
    node.classList.contains("video-call-frame--external") === external
  ) {
    return;
  }
  node.classList.toggle("video-call-frame--external", external);
  node.style.left = next.left;
  node.style.top = next.top;
  node.style.width = next.width;
  node.style.height = next.height;
}

function copyDocumentStyles(pipWindow) {
  const head = pipWindow.document.head;
  document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
    try {
      head.appendChild(node.cloneNode(true));
    } catch {
      // A stylesheet that cannot be copied stays on the main page.
    }
  });
  const base = pipWindow.document.createElement("style");
  base.textContent = "html,body{margin:0;width:100%;height:100%;background:#0c1210;overflow:hidden;}";
  head.appendChild(base);
}

function playingVideo(root) {
  if (!root) return null;
  const remote = root.querySelector(".video-call-player video");
  const local = root.querySelector(".video-pip video");
  return [remote, local].find((video) => video && (video.srcObject || video.videoWidth)) || remote || local || null;
}

export default function FloatingVideoWindow({ children, onClose }) {
  const nodeRef = useRef(null);
  const frameRef = useRef(clampFrame(initialFrame()));
  const dragCleanupRef = useRef(null);
  const pipRef = useRef(null);
  const openingRef = useRef(false);
  const openPipRef = useRef(async () => {});
  const hostRef = useRef(null);
  const [external, setExternal] = useState(false);

  if (hostRef.current == null && typeof document !== "undefined") {
    const host = document.createElement("div");
    host.className = "video-call-host";
    document.body.appendChild(host);
    hostRef.current = host;
  }

  const restoreCall = () => {
    const host = hostRef.current;
    if (host && (!host.isConnected || host.ownerDocument !== document)) {
      document.body.appendChild(host);
    }
    pipRef.current = null;
    applyFrame(nodeRef.current, frameRef.current, null);
    setExternal(false);
  };

  openPipRef.current = async (minimized = false) => {
    const current = pipRef.current;
    if (openingRef.current || (current && !current.closed)) return;

    const frame = frameRef.current;
    const width = minimized ? MINIMIZED_WIDTH : Math.max(MINIMIZED_WIDTH, Math.round(frame.width));
    const height = minimized ? MINIMIZED_HEIGHT : Math.max(MINIMIZED_HEIGHT, Math.round(frame.height));
    openingRef.current = true;
    try {
      if (typeof window.documentPictureInPicture?.requestWindow === "function") {
        try {
          const pip = await window.documentPictureInPicture.requestWindow({ width, height });
          copyDocumentStyles(pip);
          pip.document.title = "Consultation";
          if (hostRef.current) pip.document.body.appendChild(hostRef.current);
          pipRef.current = pip;
          applyFrame(nodeRef.current, frameRef.current, pip);
          setExternal(true);
          pip.addEventListener("pagehide", () => {
            if (pipRef.current === pip) restoreCall();
          }, { once: true });
          return;
        } catch (error) {
          if (error?.name !== "NotAllowedError" && error?.name !== "NotSupportedError") throw error;
        }
      }

      const video = playingVideo(hostRef.current);
      if (!video || typeof video.requestPictureInPicture !== "function") {
        throw new Error("Picture-in-picture is not supported in this browser");
      }
      if (document.pictureInPictureElement !== video) {
        await video.requestPictureInPicture();
      }
    } finally {
      openingRef.current = false;
    }
  };

  useEffect(() => {
    const node = nodeRef.current;
    if (node) applyFrame(node, frameRef.current, pipRef.current);

    let frameId = 0;
    const onViewportResize = () => {
      if (document.visibilityState === "hidden") return;
      if (pipRef.current && !pipRef.current.closed) return;
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        const next = clampFrame(frameRef.current);
        const current = frameRef.current;
        if (
          next.x === current.x &&
          next.y === current.y &&
          next.width === current.width &&
          next.height === current.height
        ) {
          return;
        }
        frameRef.current = next;
        applyFrame(nodeRef.current, next, null);
      });
    };

    window.addEventListener("resize", onViewportResize);
    window.addEventListener("orientationchange", onViewportResize);
    window.visualViewport?.addEventListener("resize", onViewportResize);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onViewportResize);
      window.removeEventListener("orientationchange", onViewportResize);
      window.visualViewport?.removeEventListener("resize", onViewportResize);
      document.body.style.cursor = "";
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (host && !host.isConnected) document.body.appendChild(host);

    const enter = () => {
      openPipRef.current(true)?.catch((error) => {
        if (error?.name === "NotAllowedError") return;
        console.warn("Could not keep the call on screen:", error);
      });
    };
    const registerAutoFloat = () => {
      try {
        navigator.mediaSession?.setActionHandler?.("enterpictureinpicture", enter);
      } catch {
        // This browser does not auto-float on tab switch.
      }
      if (!navigator.mediaSession || typeof MediaMetadata === "undefined") return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: "AyurMuni consultation",
          artist: "Telemedicine",
        });
        navigator.mediaSession.playbackState = "playing";
      } catch {
        // Media metadata is optional.
      }
    };
    // Chrome calls this handler, with permission to open a window, when the
    // tab is hidden. A blur listener races that call and cancels it.
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      window.setTimeout(() => {
        if (document.visibilityState !== "hidden") return;
        if (pipRef.current && !pipRef.current.closed) return;
        enter();
      }, 250);
    };
    registerAutoFloat();
    const keepRegistered = window.setInterval(registerAutoFloat, 2000);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(keepRegistered);
      document.removeEventListener("visibilitychange", onHide);
      try {
        navigator.mediaSession?.setActionHandler?.("enterpictureinpicture", null);
      } catch {
        // The browser has no media session action to clear.
      }
      const pip = pipRef.current;
      pipRef.current = null;
      if (pip && !pip.closed) {
        try { pip.close(); } catch { /* already closed */ }
      }
      hostRef.current?.remove();
    };
  }, []);

  const commit = (next) => {
    const frame = clampFrame(next);
    frameRef.current = frame;
    const pip = pipRef.current;
    if (pip && !pip.closed) {
      try { pip.resizeTo(Math.round(frame.width), Math.round(frame.height)); } catch { /* ignore */ }
      applyFrame(nodeRef.current, frame, pip);
      return;
    }
    if (nodeRef.current) applyFrame(nodeRef.current, frame, null);
  };

  const startInteraction = (event, mode) => {
    if (pipRef.current && !pipRef.current.closed) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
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

  const windowNode = (
    <div
      ref={nodeRef}
      className={`video-call-frame${external ? " video-call-frame--external" : ""}`}
      style={external
        ? { left: 0, top: 0, width: "100%", height: "100%" }
        : { left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
      onPointerDown={(event) => startInteraction(event, "move")}
      onDragStart={(event) => event.preventDefault()}
    >
      <div className="video-call-window relative h-full w-full overflow-hidden rounded-3xl bg-black">
        {children}
      </div>

      {!external && HANDLES.map((direction) => (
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
            <button type="button" aria-label="Make call window smaller" title="Smaller" onClick={() => stepSize(-1)}>
              <Minus size={14} strokeWidth={2.25} />
            </button>
            <button type="button" aria-label="Make call window larger" title="Larger" onClick={() => stepSize(1)}>
              <Plus size={14} strokeWidth={2.25} />
            </button>
            <span className="video-call-tool-split" aria-hidden="true" />
            <button
              type="button"
              className="video-call-pin"
              aria-pressed={external}
              aria-label={external ? "Return call to AyurMuni" : "Keep call on top"}
              title={external ? "Return call to the page" : "Keep on top"}
              onClick={() => {
                const pip = pipRef.current;
                if (pip && !pip.closed) {
                  pip.close();
                  return;
                }
                openPipRef.current()?.catch(() => {
                  toast.error("Open this dashboard in Chrome or Edge to keep the video on top of other windows.");
                });
              }}
            >
              <PictureInPicture2 size={14} strokeWidth={2.25} />
            </button>
            <button type="button" className="video-call-close" aria-label="Close call window" title="Close" onClick={onClose}>
              <X size={14} strokeWidth={2.25} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined" || !hostRef.current) return windowNode;
  return createPortal(windowNode, hostRef.current);
}
