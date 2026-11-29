from __future__ import annotations

import logging
import threading
import time
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timezone

from app.clients.makrshakr import MakrShakrClient
from app.clients.toast import ToastClient
from app.config import Settings
from app.database import SessionLocal
from app.services.processor import process_order

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class PollBeat:
    """One poll cycle, kept in memory for the dashboard's heartbeat strip."""

    at: datetime
    ok: bool
    latency_ms: int
    orders: int
    error: str | None = None


class OrderPoller:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._lock = threading.Lock()
        self._toast: ToastClient | None = None
        self._makr: MakrShakrClient | None = None
        self.started_at = datetime.now(timezone.utc)
        self.beats: deque[PollBeat] = deque(maxlen=60)

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="order-poller", daemon=True)
        self._thread.start()
        logger.info(
            "Order poller started interval=%ss trigger=%s",
            self.settings.poll_interval_seconds,
            self.settings.order_trigger,
        )

    def stop(self) -> None:
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=5)
        self._close_clients()

    def _clients(self) -> tuple[ToastClient, MakrShakrClient]:
        if self._toast is None or self._makr is None:
            self._toast = ToastClient(self.settings)
            self._makr = MakrShakrClient(self.settings)
        return self._toast, self._makr

    def _close_clients(self) -> None:
        if self._toast is not None:
            self._toast.close()
            self._toast = None
        if self._makr is not None:
            self._makr.close()
            self._makr = None

    def _run(self) -> None:
        while not self._stop.is_set():
            try:
                self.poll_once()
            except Exception:
                logger.exception("Poll cycle failed")
            self._stop.wait(self.settings.poll_interval_seconds)

    def poll_once(self) -> int:
        if not self.settings.toast_client_id or not self.settings.toast_client_secret:
            logger.warning("Toast credentials missing; skip poll")
            return 0
        with self._lock:
            toast, makr = self._clients()
            db = SessionLocal()
            processed = 0
            started = time.monotonic()
            orders: list[dict] = []
            try:
                orders = toast.fetch_orders(self.settings.poll_lookback_minutes)
                for order in orders:
                    rows = process_order(db, self.settings, makr, order)
                    processed += len(rows)
            except Exception as exc:
                self._beat(started, ok=False, orders=len(orders), error=str(exc))
                raise
            finally:
                db.close()
            self._beat(started, ok=True, orders=len(orders))
            return processed

    def _beat(self, started: float, *, ok: bool, orders: int, error: str | None = None) -> None:
        self.beats.append(
            PollBeat(
                at=datetime.now(timezone.utc),
                ok=ok,
                latency_ms=int((time.monotonic() - started) * 1000),
                orders=orders,
                error=error,
            )
        )
