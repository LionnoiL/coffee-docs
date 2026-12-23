"""Запуск програми з вигаданими ПРРО й терміналом у пам'яті — лише для демо-екземпляра.

Вбудована заглушка програми означає «ПРРО не налаштовано», тому з нею не показати
фіскальний чек, X- і Z-звіт. Те саме з терміналом. Обидва відповідають самі й назовні не звертаються.
"""

import sys
import time
import uuid
from datetime import datetime
from decimal import Decimal

import app.integrations.fiscal as fiscal
import app.integrations.terminal as terminal
from app.integrations.fiscal import base as b
from app.integrations.terminal import base as tb


class DemoProvider(b.FiscalProvider):
    name = "demo"

    def __init__(self):
        self.safe, self.number = Decimal(0), 4001273150
        self.shift = self.opened = None
        self.no = 40

    def _next(self):
        self.number += 1
        return str(self.number)

    def open_shift(self, device_name):
        self.no += 1
        self.shift, self.opened = str(uuid.uuid4()), datetime.now()
        return b.ShiftResult(status="done", external_id=self.shift, safe=self.safe)

    def close_shift(self, device_name):
        self.shift = None
        return b.ReportResult(status="done", payload={"info": {"doccode": self._next()}})

    def _receipt(self, req, sign):
        cash = sum((p.amount for p in req.payments if p.kind == "cash"), Decimal(0))
        self.safe += sign * cash
        n = self._next()
        return b.FiscalReceiptResult(status="done", external_id=req.idempotency_key,
                                     fiscal_number=n, qr=f"https://example.com/check/{n}",
                                     fiscal_url=f"https://example.com/check/{n}")

    def register_sale(self, req):
        return self._receipt(req, 1)

    def register_return(self, req):
        return self._receipt(req, -1)

    def receipt_status(self, external_id):
        return b.FiscalReceiptResult(status="done", external_id=external_id)

    def x_report(self, device_name):
        return b.ReportResult(status="done")

    z_report = x_report

    def cash_in(self, device_name, amount, comment=""):
        self.safe += amount
        return b.CashOpResult(status="done", fiscal_number=self._next())

    def cash_out(self, device_name, amount, comment=""):
        self.safe -= amount
        return b.CashOpResult(status="done", fiscal_number=self._next())

    def get_shift_status(self, device_name):
        info = {"shift_status": 1 if self.shift else 0, "safe": str(self.safe)}
        if self.shift:
            info |= {"shift_id": self.shift, "shift_link": self.no,
                     "shift_dt": self.opened.strftime("%Y%m%d%H%M%S")}
        return info


class DemoTerminal(tb.PaymentTerminal):
    name = "demo"
    count = 0

    def _ok(self, req):
        self.count += 1
        time.sleep(2)  # щоб устигнути зняти вікно очікування
        return tb.TerminalResult(
            status=tb.RESULT_APPROVED, rrn=f"5012340000{self.count:02d}", auth_code="482913",
            card_pan_masked="**** 1234", card_type="Visa", cancel_id=str(self.count))

    pay = refund = cancel = _ok

    def status(self, req):
        return tb.TerminalResult(status=tb.RESULT_NOT_FOUND)


TERMINAL = DemoTerminal()
terminal.get_payment_terminal = lambda *_a, **_k: TERMINAL
PROVIDER = DemoProvider()
fiscal.get_fiscal_provider = lambda *_a, **_k: PROVIDER  # до імпорту решти програми

from app.server import main  # noqa: E402

sys.argv = ["server", "serve"]
sys.exit(main())
