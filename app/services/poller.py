from __future__ import annotations

import logging
import threading
import time

from app.clients.makrshakr import MakrShakrClient
from app.clients.toast import ToastClient
from app.config import Settings
from app.database import SessionLocal
from app.services.processor import process_order

logger = logging.getLogger(__name__)


class OrderPoller:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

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
        toast = ToastClient(self.settings)
        makr = MakrShakrClient(self.settings)
        db = SessionLocal()
        processed = 0
        try:
            orders = toast.fetch_orders(self.settings.poll_lookback_minutes)
            for order in orders:
                rows = process_order(db, self.settings, makr, order)
                processed += len(rows)
        finally:
            db.close()
            toast.close()
            makr.close()
        return processed
