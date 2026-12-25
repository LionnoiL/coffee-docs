"""Вигадана історія для звітів і зарплати: продажі, зміни й витрати з 1-го числа місяця.

Продажі йдуть через звичайний API (техкарти, бонуси, зміни ПРРО — справжні), а дати
проставляє SQL, який цей сценарій друкує: tools/demo.sh передає його в базу демо.
"""

import json
import random
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta

BASE = f"http://localhost:{sys.argv[1]}/api"
random.seed(7)


def call(method, path, body=None, token="", form=None, device=""):
    headers = {"X-Location-Id": "1", "X-Device-Token": device}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = urllib.parse.urlencode(form).encode() if form else None
    if body is not None:
        data, headers["Content-Type"] = json.dumps(body).encode(), "application/json"
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read() or "null")
    except urllib.error.HTTPError as exc:
        raise SystemExit(f"{method} {path}: {exc.code} {exc.read().decode()}") from exc


def login(user, password):
    return call("POST", "/auth/login", form={"username": user, "password": password})["access_token"]


def rows(data):
    return data["items"] if isinstance(data, dict) and "items" in data else data


T = login("admin", "demo-docs")
api = lambda m, p, b=None: call(m, p, b, T)  # noqa: E731
staff = {u: login(u, "demo-docs-2") for u in ("olena", "taras")}
emp = {e["username"]: e["id"] for e in rows(api("GET", "/employees?limit=50"))}
products = [p for p in rows(api("GET", "/menu/products?limit=200"))]
reg = rows(api("GET", "/cash-registers?location_id=1"))[0]
fop = api("POST", "/taxpayers", {"name": "ФОП Бойко А. В.", "tax_system": "single_3"})
# Термінал-заглушка «думає» кілька секунд на чек — на час засіву вимкнено, RRN дописує SQL.
api("PUT", f"/cash-registers/{reg['id']}", {"taxpayer_id": fop["id"], "terminal_active": False})
device = api("POST", f"/cash-registers/{reg['id']}/device", {"name": "Історія"})["token"]
guests = [rows(api("GET", "/loyalty/customers"))[0]["id"]] + [
    api("POST", "/loyalty/customers", {"phone": f"+3800000001{k}", "name": n, "consent": True})["id"]
    for k, n in ((11, "Андрій"), (12, "Марія"), (13, "Богдан"))]
api("PUT", "/settings", {"loyalty_gift_every": 7, "loyalty_earn_percent": 3})

# Початковий залишок — до першого продажу: потім його змінити не можна.
bank = next(a for a in api("GET", "/accounts")["items"] if a["kind"] == "bank")
api("PUT", f"/accounts/{bank['id']}", {"name": bank["name"], "kind": "bank", "opening_balance": "40000"})

today = date.today()
start = min(today.replace(day=1), today - timedelta(days=6))
ingredients = rows(api("GET", "/ingredients?limit=200"))
sup = rows(api("GET", "/suppliers?limit=50"))
costs = {"Кава": (20, 640), "Молоко 3": (120, 44), "Вершки": (30, 120), "Сироп": (6, 250), "Какао": (8, 420)}
big = [{"ingredient_id": i["id"], "qty": str(q), "unit_cost": str(c)}
       for i in ingredients for k, (q, c) in costs.items() if i["name"].startswith(k) and i["kind"] == "raw"]
for prefix, qty, c in (("Стакан", "600", "2.6"), ("Кришка", "900", "1.1"), ("Вода", "300", "4")):
    big += [{"ingredient_id": i["id"], "qty": qty, "unit_cost": c}
            for i in ingredients if i["name"].startswith(prefix) and i["kind"] in ("raw", "packaging")]
goods = [p for p in products if p["name"] in ("Печиво вівсяне", "Вода мінеральна 0,5 л")]
big += [{"ingredient_id": p["id"], "qty": "60", "unit_cost": "17"} for p in goods]
d = api("POST", "/stock/documents", {"location_id": 1, "kind": "receipt", "supplier_id": sup[0]["id"],
                                     "document_date": str(start), "items": big})
api("POST", f"/stock/documents/{d['id']}/post")

sql, n = ["BEGIN;"], 0
hours = [8, 8, 9, 9, 10, 11, 12, 13, 13, 15, 16, 17, 18]
drinks = [p for p in products if p["kind"] == "drink" and p["name"] != "Лимонад"]
for k in range((today - start).days):
    day, user = start + timedelta(days=k), ("olena", "taras")[k // 2 % 2]
    t = staff[user]
    shift = call("POST", "/cash-shifts/open", {"cash_register_id": reg["id"]}, t, device=device)
    for hour in sorted(random.sample(hours, 6 + (day.weekday() > 4) * 3)):
        items = [{"product_id": p["id"], "size_id": p["sizes"][0]["id"], "quantity": random.randint(1, 3)}
                 for p in random.sample(drinks, 2)]
        if random.random() < 0.35:
            items.append({"product_id": random.choice(goods)["id"], "quantity": 1})
        o = call("POST", "/orders", {
            "cash_register_id": reg["id"], "items": items,
            "order_type": random.choice(["takeaway", "takeaway", "dinein"]),
            "loyalty_customer_id": random.choice(guests) if random.random() < 0.3 else None,
            "payment": {"method": (m := random.choice(["cash", "card", "card"])), "manual_card": m == "card"}}, t, device=device)
        oid, n = o.get("id") or o["order"]["id"], n + 1
        at = datetime(day.year, day.month, day.day, hour, random.randint(0, 59)).isoformat()
        sql.append(f"UPDATE \"order\" SET business_date='{day}', created_at='{at}' WHERE id={oid};"
                   f"UPDATE payment SET created_at='{at}' WHERE order_id={oid};"
                   f"UPDATE payment SET rrn='{700100200300 + n}', auth_code='{120000 + n * 37}',"
                   f" card_pan_masked='XXXXXXXXXXXX{1000 + n * 13}', card_type='VISA'"
                   f" WHERE order_id={oid} AND card_amount > 0;"
                   f"UPDATE loyalty_transaction SET created_at='{at}' WHERE order_id={oid};")
    if k % 7 == 3:  # прибране з кошика
        p = random.choice(drinks)
        call("POST", "/orders/voids", {"kind": "cleared", "reason": "Гість передумав", "cash_register_id": reg["id"], "lines": [
            {"product_id": p["id"], "product_name": p["name"], "quantity": 1, "amount": 62}]}, t, device=device)
        sql.append(f"UPDATE cart_void SET business_date='{day}', created_at='{day}T12:10' "
                   f"WHERE id=(SELECT min(id) FROM cart_void WHERE business_date='{today}');")
    if k in (6, 15):  # повернення останнього чека дня
        call("POST", f"/orders/{oid}/return", {"cash_register_id": reg["id"]}, t, device=device)
        sql.append(f"UPDATE \"order\" SET business_date='{day}', created_at='{day}T19:20' WHERE return_of_id={oid};"
                   f"UPDATE payment SET created_at='{day}T19:20' WHERE order_id IN"
                   f" (SELECT id FROM \"order\" WHERE return_of_id={oid});")
    call("POST", f"/cash-shifts/{shift['id']}/close?force=true", None, t, device=device)
    sql.append(f"UPDATE cash_shift SET opened_at='{day}T07:55', closed_at='{day}T20:05',"
               f" created_at='{day}T07:55' WHERE id={shift['id']};"
               f"UPDATE cash_operation SET business_date='{day}', created_at='{day}T20:04'"
               f" WHERE cash_shift_id={shift['id']};")
    api("POST", "/work-shifts", {"employee_id": emp[user], "started_at": f"{day}T07:50:00+02:00",
                                 "ended_at": f"{day}T{20 + (k % 5 == 0)}:10:00+02:00"})

# Графік: минулі зміни за планом і кілька днів наперед.
for k in range((today - start).days + 6):
    api("POST", "/schedule", {"employee_id": emp[("olena", "taras")[k // 2 % 2]], "start_time": "08:00",
                              "shift_date": str(start + timedelta(days=k)), "end_time": "20:00"})
# Витрати місяця.
cat = {c["name"]: c["id"] for c in api("GET", "/cash-flow/categories")}
for back, name, amount, note in ((4, "Оренда", "9000", "Оренда за місяць"), (20, "Банківська комісія", "480", "Еквайринг")):
    api("POST", "/cash-flow/entries", {"category_id": cat[name], "amount": amount, "comment": note,
        "account_id": bank["id"], "business_date": str(min(start + timedelta(days=back), today))})
api("POST", f"/cash-flow/supplier-debts/{d['id']}/pay", {
    "amount": "20000", "account_id": bank["id"], "business_date": str(min(start + timedelta(days=11), today))})
milk = next(i for i in ingredients if i["name"].startswith("Молоко 3"))
w = api("POST", "/stock/documents", {"location_id": 1, "kind": "writeoff", "document_date": str(today - timedelta(days=3)),
    "reason_id": rows(api("GET", "/writeoff-reasons"))[0]["id"], "items": [{"ingredient_id": milk["id"], "qty": "2"}]})
api("POST", f"/stock/documents/{w['id']}/post")

sql.append("TRUNCATE account_sales_snapshot; COMMIT;")
api("DELETE", f"/cash-registers/{reg['id']}/device")
api("PUT", f"/cash-registers/{reg['id']}", {"terminal_active": True})
print("\n".join(sql))
print(f"Історія: {n} чеків", file=sys.stderr)
