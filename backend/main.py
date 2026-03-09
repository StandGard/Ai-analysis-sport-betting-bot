"""
BS-MASM Backend: FastAPI WebSocket Server
Black-Scholes Multi-Agent Sports Monitoring System

Architecture:
  - 4 dedicated WebSocket routes (one per agent)
  - YOLOv11 inference pipeline placeholders (ultralytics)
  - GStreamer RTSP ingestion skeleton
  - Black-Scholes EV calculation in Python
  - Real-time JSON message streaming

Dependencies:
  pip install fastapi uvicorn ultralytics websockets numpy opencv-python

Run:
  uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import asyncio
import json
import logging
import math
import random
import time
from datetime import datetime, timezone
from typing import Any, Optional
from enum import Enum

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

# ─── Logging ──────────────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
)
logger = logging.getLogger("bs-masm")

# ─── Application ──────────────────────────────────────────────────────────────

app = FastAPI(
    title="BS-MASM API",
    description="Black-Scholes Multi-Agent Sports Monitoring System",
    version="2.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Enumerations ─────────────────────────────────────────────────────────────

class AgentID(str, Enum):
    NERVE = "NERVE"
    PHANTOM = "PHANTOM"
    FROST = "FROST"
    STAGE = "STAGE"


class SportType(str, Enum):
    TENNIS = "TENNIS"
    NBA = "NBA"
    NHL = "NHL"
    SOCCER = "SOCCER"


AGENT_SPORT_MAP = {
    AgentID.NERVE: SportType.TENNIS,
    AgentID.PHANTOM: SportType.NBA,
    AgentID.FROST: SportType.NHL,
    AgentID.STAGE: SportType.SOCCER,
}


# ─── Black-Scholes EV Engine (Python) ─────────────────────────────────────────

def standard_normal_cdf(x: float) -> float:
    """Abramowitz & Stegun approximation of the standard normal CDF."""
    a1, a2, a3, a4, a5 = 0.254829592, -0.284496736, 1.421413741, -1.453152027, 1.061405429
    p = 0.3275911
    sign = -1 if x < 0 else 1
    x = abs(x)
    t = 1.0 / (1.0 + p * x)
    poly = t * (a1 + t * (a2 + t * (a3 + t * (a4 + t * a5))))
    y = 1.0 - poly * math.exp(-x * x)
    return 0.5 * (1.0 + sign * y)


def calculate_ev(
    decimal_odds: float,
    true_probability: float,
    stake: float = 100.0,
    implied_volatility: float = 0.15,
    time_to_event: float = 0.5,
    risk_free_drift: float = 0.02,
) -> dict[str, Any]:
    """
    Black-Scholes-inspired Expected Value Calculator.

    EV = (P_win × Net_Payout) - (P_loss × Stake)
    EV_adj = EV × e^(σ√T) / (1 + r×T)

    Returns a dict with all EV metrics.
    """
    safe_odds = max(decimal_odds, 1.001)
    safe_prob = max(0.001, min(0.999, true_probability))
    safe_stake = max(0.01, stake)
    safe_vol = max(0.001, implied_volatility)
    safe_t = max(0.001, min(1.0, time_to_event))

    implied_probability = 1.0 / safe_odds
    prob_arbitrage = safe_prob - implied_probability

    # Raw EV
    net_payout = (safe_odds - 1) * safe_stake
    raw_ev = safe_prob * net_payout - (1 - safe_prob) * safe_stake

    # BS Volatility adjustment
    vol_expansion = math.exp(safe_vol * math.sqrt(safe_t))
    drift_discount = 1.0 + risk_free_drift * safe_t
    adjusted_ev = raw_ev * (vol_expansion / drift_discount)

    edge_percent = prob_arbitrage * 100.0

    # Kelly Criterion: f* = (b×p - q) / b
    b = safe_odds - 1.0
    kelly_fraction = max(0.0, (b * safe_prob - (1 - safe_prob)) / b)

    # BS d1/d2 confidence
    if safe_prob > 0 and implied_probability > 0:
        log_ratio = math.log(safe_prob / implied_probability)
        d1_num = log_ratio + (risk_free_drift + safe_vol**2 / 2) * safe_t
        d1_den = safe_vol * math.sqrt(safe_t)
        d1 = d1_num / d1_den if d1_den > 0 else 0.0
    else:
        d1 = 0.0

    d2 = d1 - safe_vol * math.sqrt(safe_t)
    nd1 = standard_normal_cdf(d1)
    nd2 = standard_normal_cdf(d2)
    confidence = min(99.0, max(1.0, (nd1 * 0.6 + nd2 * 0.4) * 100.0))

    sharp_ratio = adjusted_ev / (safe_vol * safe_stake) if safe_vol > 0 else 0.0

    # Signal
    if edge_percent >= 8 and kelly_fraction >= 0.05:
        signal = "STRONG_BUY"
    elif edge_percent >= 3 and kelly_fraction >= 0.02:
        signal = "BUY"
    elif edge_percent >= -1:
        signal = "NEUTRAL"
    elif edge_percent >= -5:
        signal = "SELL"
    else:
        signal = "STRONG_SELL"

    return {
        "raw_ev": round(raw_ev, 4),
        "adjusted_ev": round(adjusted_ev, 4),
        "edge_percent": round(edge_percent, 4),
        "kelly_fraction": round(kelly_fraction, 6),
        "implied_probability": round(implied_probability, 6),
        "prob_arbitrage": round(prob_arbitrage, 6),
        "confidence": round(confidence, 2),
        "sharp_ratio": round(sharp_ratio, 4),
        "signal": signal,
    }


# ─── YOLO Inference Placeholder ───────────────────────────────────────────────

class YOLOInferenceEngine:
    """
    Placeholder for ultralytics YOLOv11 inference.

    Production usage:
        from ultralytics import YOLO
        self.model = YOLO("yolo11n.pt")
        results = self.model(frame, stream=True, verbose=False)

    This class provides the interface contract without requiring
    GPU/model to be available in skeleton mode.
    """

    def __init__(self, model_path: str = "yolo11n.pt", agent_id: str = "NERVE"):
        self.model_path = model_path
        self.agent_id = agent_id
        self.model = None  # YOLO(model_path) in production
        self.is_loaded = False
        logger.info(f"[{agent_id}] YOLOv11 engine initialized (skeleton mode)")

    def load_model(self) -> bool:
        """Load YOLOv11 model. Returns True on success."""
        try:
            # Production: from ultralytics import YOLO; self.model = YOLO(self.model_path)
            self.is_loaded = True
            logger.info(f"[{self.agent_id}] Model loaded: {self.model_path}")
            return True
        except Exception as e:
            logger.error(f"[{self.agent_id}] Model load failed: {e}")
            return False

    def infer(self, frame: Any) -> list[dict[str, Any]]:
        """
        Run inference on a single frame.

        Production:
            results = self.model(frame, stream=False, verbose=False)
            detections = []
            for r in results:
                for box in r.boxes:
                    detections.append({
                        "track_id": int(box.id) if box.id else -1,
                        "class_id": int(box.cls),
                        "class_name": self.model.names[int(box.cls)],
                        "confidence": float(box.conf),
                        "bbox": box.xyxyn[0].tolist(),  # normalized xywh
                    })
            return detections

        Skeleton returns simulated detections:
        """
        if frame is None:
            return []

        # Simulated detections
        sim_count = random.randint(2, 6)
        detections = []
        for i in range(sim_count):
            x = random.uniform(0.05, 0.85)
            y = random.uniform(0.05, 0.85)
            detections.append({
                "track_id": i + 1,
                "class_id": i,
                "class_name": f"OBJECT_{i}",
                "confidence": random.uniform(0.72, 0.99),
                "bbox": [x, y, x + random.uniform(0.05, 0.15), y + random.uniform(0.08, 0.2)],
            })
        return detections

    def infer_with_tracking(self, frame: Any) -> list[dict[str, Any]]:
        """
        Run inference with ByteTrack/BoT-SORT tracking enabled.

        Production:
            results = self.model.track(
                frame, persist=True, tracker="bytetrack.yaml", verbose=False
            )
            # Same extraction as infer() but box.id is guaranteed
        """
        return self.infer(frame)


# ─── GStreamer RTSP Pipeline Skeleton ─────────────────────────────────────────

class RTSPIngestionPipeline:
    """
    GStreamer-based low-latency RTSP stream ingestion.

    Production pipeline string (for NERVE agent):
        rtspsrc location=rtsp://... latency=0 !
        rtph264depay !
        h264parse !
        avdec_h264 !
        videoconvert !
        video/x-raw,format=BGR !
        appsink name=sink max-buffers=1 drop=true emit-signals=true

    Requires: gst-python (gi.repository.Gst, gi.repository.GstApp)
    """

    def __init__(self, rtsp_url: str, agent_id: str):
        self.rtsp_url = rtsp_url
        self.agent_id = agent_id
        self.pipeline = None
        self.appsink = None
        self.is_running = False
        logger.info(f"[{agent_id}] RTSP pipeline initialized for: {rtsp_url}")

    def start(self) -> bool:
        """Start GStreamer pipeline. Returns True on success."""
        try:
            # Production:
            # import gi
            # gi.require_version('Gst', '1.0')
            # from gi.repository import Gst, GstApp
            # Gst.init(None)
            # pipeline_str = f"rtspsrc location={self.rtsp_url} latency=0 ! ..."
            # self.pipeline = Gst.parse_launch(pipeline_str)
            # self.appsink = self.pipeline.get_by_name("sink")
            # self.pipeline.set_state(Gst.State.PLAYING)
            self.is_running = True
            logger.info(f"[{self.agent_id}] RTSP pipeline started (skeleton mode)")
            return True
        except Exception as e:
            logger.error(f"[{self.agent_id}] Pipeline start failed: {e}")
            return False

    def read_frame(self) -> Optional[Any]:
        """
        Pull one frame from the appsink.

        Production:
            sample = self.appsink.emit("pull-sample")
            if sample is None: return None
            buf = sample.get_buffer()
            caps = sample.get_caps()
            h = caps.get_structure(0).get_value("height")
            w = caps.get_structure(0).get_value("width")
            _, map_info = buf.map(Gst.MapFlags.READ)
            frame = np.frombuffer(map_info.data, dtype=np.uint8).reshape((h, w, 3))
            buf.unmap(map_info)
            return frame
        """
        if not self.is_running:
            return None
        # Return simulated frame placeholder
        return object()

    def stop(self):
        """Stop GStreamer pipeline."""
        self.is_running = False
        if self.pipeline is not None:
            pass  # self.pipeline.set_state(Gst.State.NULL)
        logger.info(f"[{self.agent_id}] RTSP pipeline stopped")


# ─── Agent Data Generators (Simulation) ───────────────────────────────────────

def _ts() -> str:
    return datetime.now(timezone.utc).isoformat()


def generate_agent_frame(agent_id: str, sport: str) -> dict[str, Any]:
    """Generate a simulated agent data frame for WebSocket streaming."""

    # Simulated market odds
    true_prob = random.uniform(0.35, 0.65)
    bookie_margin = random.uniform(1.03, 1.08)
    implied_prob = min(0.99, true_prob * bookie_margin * random.uniform(0.88, 1.12))
    decimal_odds = max(1.01, 1.0 / implied_prob)

    ev_result = calculate_ev(
        decimal_odds=decimal_odds,
        true_probability=true_prob,
        stake=100.0,
        implied_volatility=random.uniform(0.08, 0.35),
        time_to_event=random.uniform(0.1, 0.95),
    )

    # Simulated bounding boxes
    num_boxes = random.randint(2, 8)
    boxes = []
    for i in range(num_boxes):
        x = random.uniform(0.05, 0.85)
        y = random.uniform(0.05, 0.85)
        boxes.append({
            "id": f"obj_{i}",
            "track_id": i + 1,
            "label": f"TRACK_{i + 1}",
            "confidence": round(random.uniform(0.72, 0.99), 3),
            "bbox": {
                "x": round(x, 4),
                "y": round(y, 4),
                "w": round(random.uniform(0.05, 0.15), 4),
                "h": round(random.uniform(0.08, 0.20), 4),
            },
            "velocity": {
                "dx": round(random.uniform(-0.05, 0.05), 4),
                "dy": round(random.uniform(-0.05, 0.05), 4),
            },
        })

    return {
        "agent_id": agent_id,
        "sport": sport,
        "timestamp": _ts(),
        "frame_id": random.randint(1000, 999999),
        "inference_ms": round(random.uniform(10, 45), 1),
        "fps": round(random.uniform(24, 30), 1),
        "detections": boxes,
        "market": {
            "decimal_odds": round(decimal_odds, 4),
            "true_probability": round(true_prob, 4),
            "implied_probability": round(implied_prob, 4),
            **ev_result,
        },
        "session_ev": round(random.gauss(5.0, 15.0), 2),
    }


# ─── WebSocket Connection Manager ─────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[str, list[WebSocket]] = {
            aid.value: [] for aid in AgentID
        }
        self.all_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket, agent_id: Optional[str] = None):
        await websocket.accept()
        if agent_id:
            self.active_connections[agent_id].append(websocket)
        else:
            self.all_connections.append(websocket)
        logger.info(f"WebSocket connected: {agent_id or 'ALL'}")

    def disconnect(self, websocket: WebSocket, agent_id: Optional[str] = None):
        if agent_id and agent_id in self.active_connections:
            try:
                self.active_connections[agent_id].remove(websocket)
            except ValueError:
                pass
        try:
            self.all_connections.remove(websocket)
        except ValueError:
            pass
        logger.info(f"WebSocket disconnected: {agent_id or 'ALL'}")

    async def broadcast_agent(self, agent_id: str, message: dict):
        payload = json.dumps(message)
        for ws in self.active_connections.get(agent_id, []):
            try:
                await ws.send_text(payload)
            except Exception:
                pass

    async def broadcast_all(self, message: dict):
        payload = json.dumps(message)
        for ws in self.all_connections:
            try:
                await ws.send_text(payload)
            except Exception:
                pass


manager = ConnectionManager()

# YOLO engines (one per agent)
yolo_engines: dict[str, YOLOInferenceEngine] = {
    aid.value: YOLOInferenceEngine(
        model_path=f"models/yolo11_{aid.value.lower()}.pt",
        agent_id=aid.value,
    )
    for aid in AgentID
}

# RTSP pipelines (initialized on demand)
rtsp_pipelines: dict[str, Optional[RTSPIngestionPipeline]] = {
    aid.value: None for aid in AgentID
}


# ─── HTTP Routes ──────────────────────────────────────────────────────────────

@app.get("/")
async def root():
    return {
        "system": "BS-MASM",
        "version": "2.1.0",
        "status": "operational",
        "agents": [aid.value for aid in AgentID],
        "endpoints": {
            "ws_nerve": "ws://localhost:8000/ws/NERVE",
            "ws_phantom": "ws://localhost:8000/ws/PHANTOM",
            "ws_frost": "ws://localhost:8000/ws/FROST",
            "ws_stage": "ws://localhost:8000/ws/STAGE",
            "ws_all": "ws://localhost:8000/ws/all",
        },
    }


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "timestamp": _ts(),
        "agents": {
            aid.value: {
                "yolo_loaded": yolo_engines[aid.value].is_loaded,
                "rtsp_active": (
                    rtsp_pipelines[aid.value].is_running
                    if rtsp_pipelines[aid.value]
                    else False
                ),
            }
            for aid in AgentID
        },
    }


@app.get("/ev/calculate")
async def ev_calculate(
    decimal_odds: float = 2.0,
    true_probability: float = 0.55,
    stake: float = 100.0,
    implied_volatility: float = 0.15,
    time_to_event: float = 0.5,
):
    """On-demand EV calculation endpoint."""
    result = calculate_ev(
        decimal_odds=decimal_odds,
        true_probability=true_probability,
        stake=stake,
        implied_volatility=implied_volatility,
        time_to_event=time_to_event,
    )
    return {
        "input": {
            "decimal_odds": decimal_odds,
            "true_probability": true_probability,
            "stake": stake,
            "implied_volatility": implied_volatility,
            "time_to_event": time_to_event,
        },
        "result": result,
        "timestamp": _ts(),
    }


@app.post("/rtsp/start/{agent_id}")
async def start_rtsp(agent_id: AgentID, rtsp_url: str):
    """Initialize and start an RTSP pipeline for the given agent."""
    pipeline = RTSPIngestionPipeline(rtsp_url=rtsp_url, agent_id=agent_id.value)
    success = pipeline.start()
    if success:
        rtsp_pipelines[agent_id.value] = pipeline
    return {
        "agent_id": agent_id.value,
        "rtsp_url": rtsp_url,
        "started": success,
        "timestamp": _ts(),
    }


@app.delete("/rtsp/stop/{agent_id}")
async def stop_rtsp(agent_id: AgentID):
    """Stop an active RTSP pipeline."""
    pipeline = rtsp_pipelines.get(agent_id.value)
    if pipeline:
        pipeline.stop()
        rtsp_pipelines[agent_id.value] = None
        return {"agent_id": agent_id.value, "stopped": True}
    return {"agent_id": agent_id.value, "stopped": False, "reason": "No active pipeline"}


# ─── WebSocket Routes ──────────────────────────────────────────────────────────

async def _agent_stream_loop(websocket: WebSocket, agent_id: str, sport: str):
    """Main streaming loop for a single agent WebSocket connection."""
    tick_interval = 0.4  # 400ms, matching frontend

    try:
        while True:
            frame = generate_agent_frame(agent_id, sport)

            # In production: pull from RTSP pipeline, run YOLO, compute EV
            # pipeline = rtsp_pipelines.get(agent_id)
            # raw_frame = pipeline.read_frame() if pipeline else None
            # detections = yolo_engines[agent_id].infer_with_tracking(raw_frame)
            # frame["detections"] = detections

            await websocket.send_json(frame)
            await asyncio.sleep(tick_interval)

    except WebSocketDisconnect:
        logger.info(f"[{agent_id}] Client disconnected")
    except Exception as e:
        logger.error(f"[{agent_id}] Stream error: {e}")


@app.websocket("/ws/NERVE")
async def ws_nerve(websocket: WebSocket):
    """NERVE agent WebSocket — Tennis point-by-point momentum."""
    await manager.connect(websocket, AgentID.NERVE.value)
    try:
        await _agent_stream_loop(websocket, AgentID.NERVE.value, SportType.TENNIS.value)
    finally:
        manager.disconnect(websocket, AgentID.NERVE.value)


@app.websocket("/ws/PHANTOM")
async def ws_phantom(websocket: WebSocket):
    """PHANTOM agent WebSocket — NBA shot-clock and player positioning."""
    await manager.connect(websocket, AgentID.PHANTOM.value)
    try:
        await _agent_stream_loop(websocket, AgentID.PHANTOM.value, SportType.NBA.value)
    finally:
        manager.disconnect(websocket, AgentID.PHANTOM.value)


@app.websocket("/ws/FROST")
async def ws_frost(websocket: WebSocket):
    """FROST agent WebSocket — NHL puck tracking and goal-mouth pressure."""
    await manager.connect(websocket, AgentID.FROST.value)
    try:
        await _agent_stream_loop(websocket, AgentID.FROST.value, SportType.NHL.value)
    finally:
        manager.disconnect(websocket, AgentID.FROST.value)


@app.websocket("/ws/STAGE")
async def ws_stage(websocket: WebSocket):
    """STAGE agent WebSocket — Soccer attack flow and offside projection."""
    await manager.connect(websocket, AgentID.STAGE.value)
    try:
        await _agent_stream_loop(websocket, AgentID.STAGE.value, SportType.SOCCER.value)
    finally:
        manager.disconnect(websocket, AgentID.STAGE.value)


@app.websocket("/ws/all")
async def ws_all(websocket: WebSocket):
    """Multiplexed WebSocket — streams all 4 agents in one connection."""
    await manager.connect(websocket, None)
    try:
        tick_interval = 0.1  # 4 agents × 100ms ≈ 400ms per agent

        agent_list = [
            (AgentID.NERVE.value, SportType.TENNIS.value),
            (AgentID.PHANTOM.value, SportType.NBA.value),
            (AgentID.FROST.value, SportType.NHL.value),
            (AgentID.STAGE.value, SportType.SOCCER.value),
        ]
        idx = 0

        while True:
            agent_id, sport = agent_list[idx % len(agent_list)]
            frame = generate_agent_frame(agent_id, sport)
            await websocket.send_json(frame)
            idx += 1
            await asyncio.sleep(tick_interval)

    except WebSocketDisconnect:
        logger.info("All-agent client disconnected")
    except Exception as e:
        logger.error(f"All-agent stream error: {e}")
    finally:
        manager.disconnect(websocket, None)


# ─── Startup / Shutdown ────────────────────────────────────────────────────────

@app.on_event("startup")
async def on_startup():
    logger.info("=" * 60)
    logger.info("BS-MASM Backend Starting")
    logger.info("Black-Scholes Multi-Agent Sports Monitoring System")
    logger.info("=" * 60)
    for aid in AgentID:
        logger.info(f"  Agent {aid.value} ({AGENT_SPORT_MAP[aid].value}) — ready")
    logger.info("WebSocket endpoints live on ws://0.0.0.0:8000/ws/{AGENT_ID}")
    logger.info("REST API docs: http://localhost:8000/docs")


@app.on_event("shutdown")
async def on_shutdown():
    for aid in AgentID:
        pipeline = rtsp_pipelines.get(aid.value)
        if pipeline and pipeline.is_running:
            pipeline.stop()
    logger.info("BS-MASM Backend shutdown complete")
