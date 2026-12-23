"""Вигадані дані для скріншотів: меню, склад, постачальники, співробітники.

Назви, ціни й залишки придумані; даних клієнтів тут немає і бути не повинно —
репозиторій інструкції призначено для публікації.
"""

import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

BASE = f"http://localhost:{sys.argv[1]}/api"


def call(method, path, body=None, token="", form=None):
    headers = {"X-Location-Id": "1"}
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


T = login("admin", "demo-docs")


def api(method, path, body=None):
    return call(method, path, body, T)


# ─── Співробітники ───────────────────────────────────────────────────────────
barista = api("POST", "/roles", {"name": "Бариста", "permissions": [
    "op.sale", "op.returns", "op.shift", "op.discount", "op.promo_code", "op.writeoff",
    "op.kitchen", "loyalty.edit"]})
for user, name, pin in [("olena", "Мельник Олена", "1470"), ("taras", "Бондар Тарас", "2580")]:
    api("POST", "/employees", {"username": user, "full_name": name, "password": "demo-docs",
                               "role_ids": [barista["id"]], "location_ids": [1]})
    t = login(user, "demo-docs")  # перший вхід вимагає змінити пароль
    call("POST", "/auth/change-password",
         {"current_password": "demo-docs", "new_password": "demo-docs-2"}, t)
    call("PUT", "/auth/pin", {"pin": pin, "current_password": "demo-docs-2"},
         login(user, "demo-docs-2"))

# ─── Склад ───────────────────────────────────────────────────────────────────
STOCK = {  # назва: (вид, одиниця, кількість, ціна, постачальник)
    "Кава в зернах «Бразилія»": ("raw", "kg", "6", "640", 0),
    "Молоко 3,2%": ("raw", "l", "24", "44", 1),
    "Молоко вівсяне": ("raw", "l", "8", "88", 1),
    "Вершки 15%": ("raw", "l", "4", "120", 1),
    "Какао": ("raw", "kg", "1.5", "420", 0),
    "Сироп карамельний": ("raw", "l", "2", "250", 0),
    "Чай чорний (пакетик)": ("raw", "pcs", "80", "5", 0),
    "Чай трав'яний (пакетик)": ("raw", "pcs", "60", "6", 0),
    "Лимон": ("raw", "kg", "3", "85", 1),
    "Цукор": ("raw", "kg", "5", "32", 1),
    "Вода": ("raw", "l", "76", "4", 1),
    "Стакан 250 мл": ("packaging", "pcs", "300", "2.4", 2),
    "Стакан 350 мл": ("packaging", "pcs", "300", "2.9", 2),
    "Кришка": ("packaging", "pcs", "600", "1.1", 2),
    "Серветки": ("packaging", "pcs", "500", "0.3", 2),
}
SUPPLIERS = [("ТОВ «Зерно і Ко»", "40100200", 14), ("ФОП Коваленко С. П.", None, 7),
             ("ТОВ «Пак-Сервіс»", "40300400", None)]
sup = [api("POST", "/suppliers", {"name": n, "tax_id": t, "payment_days": d,
                                  "phone": f"+38000000000{i + 1}"})["id"]
       for i, (n, t, d) in enumerate(SUPPLIERS)]
ids = {n: api("POST", "/ingredients", {"name": n, "kind": k, "unit": u})["id"]
       for n, (k, u, *_r) in STOCK.items()}
base = api("POST", "/ingredients", {"name": "Лимонна основа", "kind": "semi", "unit": "l"})["id"]
api("PUT", f"/recipes/product/{base}", {"items": [
    {"ingredient_id": ids["Лимон"], "qty": "0.4"}, {"ingredient_id": ids["Цукор"], "qty": "0.25"},
    {"ingredient_id": ids["Вода"], "qty": "0.6"}]})

# ─── Меню ────────────────────────────────────────────────────────────────────
C, M = "Кава в зернах «Бразилія»", "Молоко 3,2%"
S, L = ("S", "250 мл", 250), ("M", "350 мл", 350)
MENU = {
    "Кава": {
        "Еспресо": {S: ("42", {C: "0.009"})},
        "Американо": {S: ("48", {C: "0.018", "Вода": "0.15"})},
        "Капучино": {S: ("62", {C: "0.018", M: "0.16"}), L: ("74", {C: "0.018", M: "0.24"})},
        "Лате": {L: ("78", {C: "0.018", M: "0.26"})},
        "Флет-вайт": {S: ("72", {C: "0.018", M: "0.15"})},
        "Раф карамельний": {L: ("92", {C: "0.018", "Вершки 15%": "0.2",
                                       "Сироп карамельний": "0.02"})},
        "Какао": {L: ("70", {"Какао": "0.015", M: "0.26"})},
    },
    "Чай і лимонади": {
        "Чай чорний": {L: ("38", {"Чай чорний (пакетик)": "1", "Вода": "0.3"})},
        "Чай трав'яний": {L: ("38", {"Чай трав'яний (пакетик)": "1", "Вода": "0.3"})},
        "Лимонад": {L: ("68", {"Лимонна основа": "0.1", "Вода": "0.2"})},
    },
}
milk = api("POST", "/modifiers/groups", {"name": "Молоко", "max_select": 1, "modifiers": [
    {"name": "Вівсяне", "price_delta": "18"}]})
extra = api("POST", "/modifiers/groups", {"name": "Додатки", "max_select": 2, "modifiers": [
    {"name": "Подвійна кава", "price_delta": "20"}, {"name": "Карамельний сироп", "price_delta": "12"}]})
for mid, ing, qty, rep in [
    (milk["modifiers"][0]["id"], "Молоко вівсяне", "1", ids[M]),
    (extra["modifiers"][0]["id"], C, "0.009", None),
    (extra["modifiers"][1]["id"], "Сироп карамельний", "0.015", None),
]:
    api("PUT", f"/recipes/modifier/{mid}", {"items": [
        {"ingredient_id": ids[ing], "qty": qty, "replaces_ingredient_id": rep}]})
for order, (cat, drinks) in enumerate(MENU.items(), 1):
    cat_id = api("POST", "/menu/categories", {"name": cat, "sort_order": order})["id"]
    for name, sizes in drinks.items():
        groups = []
        if any(M in r for _p, r in sizes.values()):
            groups.append(milk["id"])
        if cat == "Кава":
            groups.append(extra["id"])
        p = api("POST", "/menu/products", {
            "name": name, "category_id": cat_id, "kind": "drink", "unit": "pcs",
            "sizes": [{"code": c, "name": n, "volume_ml": v} for c, n, v in sizes],
            "prices": [{"size_code": s[0], "amount": a} for s, (a, _r) in sizes.items()],
            "modifier_group_ids": groups})
        size_id = {s["code"]: s["id"] for s in p["sizes"]}
        pack = {250: "Стакан 250 мл", 350: "Стакан 350 мл"}
        api("PUT", f"/recipes/product/{p['id']}", {"items": [
            {"size_id": size_id[s[0]], "ingredient_id": base if n == "Лимонна основа" else ids[n],
             "qty": q}
            for s, (_a, r) in sizes.items()
            for n, q in (r | {pack[s[2]]: "1", "Кришка": "1"}).items()]})
goods_cat = api("POST", "/menu/categories", {"name": "Товари", "sort_order": 3})["id"]
GOODS = [("Вода мінеральна 0,5 л", "28", "14", "2000000001012", 48),
         ("Печиво вівсяне", "35", "19", "2000000001029", 24),
         ("Кава в пачці 250 г", "290", "195", "2000000001036", 10)]
goods = {}
for name, price, cost, code, qty in GOODS:
    goods[name] = (api("POST", "/menu/products", {
        "name": name, "category_id": goods_cat, "kind": "goods", "unit": "pcs",
        "barcodes": [code], "prices": [{"amount": price}]})["id"], cost, qty)

# ─── Залишки: приходи, мінімуми, виробництво ─────────────────────────────────
today = date.today()


def doc(**body):
    d = api("POST", "/stock/documents", {"location_id": 1, **body})
    return api("POST", f"/stock/documents/{d['id']}/post")


for i, sid in enumerate(sup):
    items = [{"ingredient_id": ids[n], "qty": q, "unit_cost": c,
              "expires_on": str(today + timedelta(days=1 if "вівсяне" in n else 6))
              if "олоко" in n or "Вершки" in n else None}
             for n, (_k, _u, q, c, s) in STOCK.items() if s == i]
    if i == 0:
        items += [{"ingredient_id": g, "qty": str(q), "unit_cost": c} for g, c, q in goods.values()]
    doc(kind="receipt", supplier_id=sid, supplier_number=f"{120 + i * 37}",
        document_date=str(today - timedelta(days=4 - i)), items=items)
doc(kind="production", output_product_id=base, output_qty="3")
for name, low, norm in [("Кава в зернах «Бразилія»", "8", "15"), (M, "10", "30"),
                        ("Сироп карамельний", "3", "6"), ("Стакан 250 мл", "100", "400")]:
    api("PUT", f"/stock/levels/{ids[name]}", {"min_qty": low, "norm_qty": norm})
api("POST", "/loyalty/customers", {"phone": "+380000000101", "name": "Ірина", "consent": True})

# ─── Каса: імена заглушок ────────────────────────────────────────────────────
reg = api("GET", "/cash-registers?location_id=1")
reg = (reg["items"] if isinstance(reg, dict) else reg)[0]
api("PUT", f"/cash-registers/{reg['id']}", {
    "prro_model": "ПРРО_кавярня", "terminal_device": "Термінал", "terminal_active": True,
    "opening_float": "500", "auto_cash_out": True})
api("PUT", "/settings", {"manual_discount_enabled": True, "discount_limit_percent": 20,
                         "stop_list_auto": True, "pos_lock_minutes": 5})
print("Дані готові")
