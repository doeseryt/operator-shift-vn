#!/usr/bin/env python3
"""
Compiles /home/y/Загрузки/Оператор.canvas into /home/y/.gemini/antigravity/scratch/operator-vn/js/story_data.js
Preserves the author's raw Russian prose while extracting designer notes, stat deltas, conditions,
item pickups, loop-back edges, backgrounds, character sprites, and endings into structured runtime data.
"""

import json
import os
import re

CANVAS_PATH = "/home/y/Загрузки/Оператор.canvas"
OUT_JS_PATH = "/home/y/.gemini/antigravity/scratch/operator-vn/js/story_data.js"

# Explicit 404 / empty / meta rule note nodes to exclude from playable graph
META_OR_404_NODES = {
    "a1a6125f5a4997c4",
    "1d1ae8a74994e0bb",
    "5b6a6b4be32cadf5",
    "dc9d5aaeaa4c2383",
    "f3d2bfa4c90a7045",
    "a8c8f9f50a5a5e2c",
    "422bf9644dc25f75",
    "d544475a46d531a1",
    "a78f9c68fa9f2e3e",
    "2edaffedb500bbd6",
    "be4d63d357e453d0",
    "9ed25100d3785f95",
    "8aca750946ed58d0",
    "1ce984b7099806e7",
    # Standalone designer rule notes
    "446e1a9d43944b4c",
    "f3f227c8022f3d56",
    "4d5dedd09dbbe5ba",
    "902582bff4fd2675",
    "72c2a57791dde2ad",
}

# Explicit narrative patches for unlinked leaf transitions in Canvas
EXTRA_EDGES = [
    ("c832c54a0bb9997c", "7dcb932051435d40", "Выскользнуть в лес"),
    ("7e8cf6852763f5e2", "865272e52f667ef3", "Вернуться"),
    ("dc4144f49d6ca584", "6c2acd77afecabfd", "Лечь спать"),
    ("f39b605b9f8ac604", "6c2acd77afecabfd", "Лечь спать"),
    ("e5643f101e116919", "0ce5c4920cadd6ee", "Тебя силой ведут в штаб"),
    ("dd84ba76ef62fcb5", "6de1613c3d83fd32", "Провалиться в тяжёлый сон"),
    ("8fcaea5681eeb2d1", "96865191afb32882", "Уйти спать"),
    ("bba137934a036520", "6cb25a967bb12103", "Бежать дальше без оглядки"),
    ("4f9850827b658d22", "0791296587daa834", "Дотянуться до револьвера"),
    ("d90ccdc330709089", "d3b231ef84f40691", ""),
    ("9175ae6594be0a47", "eb5b4d498f34b399", "Идти по следам в лес"),
    # Loop-back node explicitly says "(возврат в петлю)" to Pelei on the fork!
    ("d56ff38f833144ac", "7c91e9b201a42065", ""),
]

# True endings metadata (id -> code & short title for Endings Gallery)
ENDINGS = {
    "c080aab1f6421acf": ("END_01", "Трибунал и вечный расстрел"),
    "3d897ad20a379bc2": ("END_02", "Показательная казнь камнями"),
    "c97e7e90422bbf01": ("END_03", "Чужая граница — смерть в 50 лет"),
    "476787eec0e4ff95": ("END_04", "Слово «Мари» — смерть на дороге в 35 лет"),
    "98c1154890e65602": ("END_05", "Волчий лес"),
    "ccd0aad4a0146d55": ("END_06", "Петля предательства в помойке"),
    "8408b92aacd94faa": ("END_07", "Закрытое отделение психиатрии"),
    "4b3236aa5ca558f1": ("END_08", "Ищейка военной полиции"),
    "5a69d7912d2a4fd9": ("END_09", "Грузчик в порту — инфаркт в 42 года"),
    "1afc0018b995bf52": ("END_10", "Герой на коляске"),
    "634e6a5a1610a2c9": ("END_11", "Чёрная баня: вечная петля мучений"),
    "ac4d75fded07af0d": ("END_12", "Ломка и резня"),
    "cb9f4f920776e81b": ("END_13", "Крыса в выгребной яме"),
    "5680525293000c15": ("END_14", "Два столба"),
    "ecd4d7c00625eadb": ("END_15", "Расстрельный столб"),
}

# Node -> dedicated fullscreen horror/gore CG artwork (assets/cg/<name>.jpg)
NODE_CGS = {
    "550e58d3e5dcc070": "cg_01_charred_corpse",
    "041948018e1010f0": "cg_01_charred_corpse",
    "42e4c711555c549b": "cg_02_fara_blast",
    "f46d1664f81af203": "cg_03_drone_agony",
    "32007bf07b4f11ca": "cg_03_drone_agony",
    "378d4ed44f89ed69": "cg_04_mine_forest",
    "74405e497203a1af": "cg_05_beartrap_impaled",
    "b67411148e04c6e6": "cg_05_beartrap_impaled",
    "634e6a5a1610a2c9": "cg_06_banya_horror",
    "e6e74793e9843613": "cg_06_banya_horror",
    "58bd70027d263184": "cg_07_kampo_surgery",
    "d58f4384f0bec32d": "cg_07_kampo_surgery",
    "6f2754a3cf4fa0e8": "cg_08_pelei_strangle",
    "09edc295f7315ba4": "cg_08_pelei_strangle",
    "30160706c2679f01": "cg_09_tom_knife_torture",
    "65c52f3c8cc6b2d6": "cg_09_tom_knife_torture",
    "b8fe7b222e6c41a9": "cg_09_tom_knife_torture",
    "9546736da6aa5dc4": "cg_09_tom_knife_torture",
    "135a341d20c99097": "cg_10_sewer_grenade",
    "cb9f4f920776e81b": "cg_11_latrine_lynch",
    "5680525293000c15": "cg_12_execution_poles",
    "ecd4d7c00625eadb": "cg_12_execution_poles",
    "a6e529fa027a3c24": "cg_12_execution_poles",
    "80a352946d40fa16": "cg_12_execution_poles",
}

# Death-loop nodes (trigger death flash + +1 shift/death counter + GG portrait aging!)
DEATH_NODES = {
    "32007bf07b4f11ca",
    "f46d1664f81af203",
    "378d4ed44f89ed69",
    "807053c9d7e2127d",
    "bff88d70b6da9663",
    "4374fb112aa49cec",
    "832ac84c63f3a33d",
    "8fb30349eb423d98",
    "4f7ae78e8547bac1",
    "55456fd16623c410",
    "1b326075c2eae7ed",
    "2b70fe14a6822ef8",
    "f871e1d50da04841",
    "135a341d20c99097",
    "d90ccdc330709089",
    "da9792fc9c0bb6c3",
    "76031bd12558e15e",
    "35496cb591e89f51",
    "f7e3c7aa2bd8d319",
    "af6b1515768f691f",
    "d56ff38f833144ac",
    "0bf4faf92e811595",
}


def detect_background(nid: str, raw: str) -> str:
    t = raw.lower()
    if nid in ("634e6a5a1610a2c9", "e6e74793e9843613") or "бане" in t or "баня" in t:
        return "banya"
    if nid == "58bd70027d263184" or "разделочный стол" in t or "подвал" in t or "погреба" in t:
        return "basement"
    if "столбе" in t or "столб " in t or "показательную казнь" in t:
        return "square_pole"
    if "мелководью" in t or "на том берегу" in t or "у реки вдали" in t or "глубокую широку речушки" in t:
        return "border_dawn"
    if "ледяную жижу" in t or "более убитую дорогу" in t or "болот" in t:
        return "swamp"
    if "трубе" in t or "трубы" in t or "трубу" in t or "противогазы" in t:
        return "pipe"
    if "столовую" in t or "хлебающий суп" in t:
        return "canteen"
    if "мед пункт" in t or "медпункт" in t or "госпиталь" in t or "от наркозы" in t:
        return "medbay"
    if "в штабе" in t or "главный штаб" in t or "укрепленный штаб" in t or "к лейтинанту" in t or "к  лейтинанту" in t:
        return "hq"
    if "горящего" in t or "блиндаж горит" in t or "огонь по всему лагерю" in t or "взрыввы дроны" in t or "прилет" in t:
        return "camp_attack"
    if "хижине" in t or "деревенского домика" in t or "деревнесокго домика" in t or "ковры" in t:
        return "cabin"
    if "в город" in t or "трущеб" in t or "главной улице" in t or "глдавнйо улице" in t or "автобусе" in t or "порту" in t or "больницы" in t or "психиатрии" in t:
        return "city"
    if "лес" in t or "капкан" in t or "братская могила" in t or "развилку" in t or "уазик" in t or "сосны" in t:
        return "forest"
    if "сон час" in t or "ложишся спать" in t or "идешь спать" in t or "на кровать" in t or "в холодном поту" in t or "открываешь глаза" in t:
        return "barracks_night"
    if "казарм" in t or "в карты" in t or "блиндажи бросить вещи" in t:
        return "barracks"
    if "по лагерю" in t or "приезжает в лагерь" in t or "на улицу" in t or "трупы с улицы" in t:
        return "camp_day"
    return ""


def detect_cast_and_speaker(nid: str, raw: str, bg: str) -> tuple[list[str], str]:
    t = raw.lower()

    # Special multi-character ensemble scenes
    if nid in ("d14440b8d03fd8f3", "db3875a04a3688b2"):
        return ["filin", "seryi", "fara"], "seryi"
    if nid == "cca68242a1cd78c7":
        return ["seryi", "lieutenant"], "lieutenant"
    if nid in ("5e11dc0e33e18b0a", "0ce5c4920cadd6ee"):
        return ["lieutenant"], "lieutenant"
    if nid == "7e0a580f8cb1b481":
        return ["kampo"], ""

    tom_variant = ""
    if "рыжеволос" in t or "рыжим" in t or "рыживласые" in t or "меня зовут том" in t or "с томом" in t or "мари " in t:
        if nid in ("2c0e88e012f95a28", "e1ba7375138d5663", "c3c95a216f8f6582", "d12e607d3a77799d", "d3b231ef84f40691", "0339485d9b350a89", "4ee9be07caa530c0"):
            tom_variant = "tom"
        else:
            tom_variant = "tom_cold"
    elif nid in ("270704c2b5b85740", "142d126de329f221", "4f51c0da84145d23", "832ac84c63f3a33d", "fc7865fb4e653f48", "01d2a58f944800c0", "6fcb06efd5518122", "bff88d70b6da9663", "807053c9d7e2127d", "4374fb112aa49cec"):
        tom_variant = "tom_cold"
    elif nid in ("e1ba7375138d5663", "c3c95a216f8f6582", "d12e607d3a77799d", "d3b231ef84f40691"):
        tom_variant = "tom"
    elif ("открываешь глаза ты в деревянной хижине" in t) and ("рыжеволос" in t or "с рыжими волосами" in t):
        tom_variant = "tom"

    found = []
    def add_c(c: str):
        if c and c not in found:
            found.append(c)

    # Detect all mentioned NPCs in scene order
    if "кампо" in t or "кампа" in t or "доктора" in t or "секретными препаратами" in t:
        add_c("kampo")
    if "лейтинант" in t or "лейтенант" in t:
        add_c("lieutenant")
    if tom_variant:
        add_c(tom_variant)
    if (
        "неизвестный:" in t
        or "меня завут пелей" in t
        or "пелей" in t
        or "пелея" in t
        or "пелею" in t
        or "пелеем" in t
        or "госпиталь вокруг калеки" in t
        or "вы начинаете обсуждать ситуцию" in t
        or "хочу бужать" in t
    ):
        # Don't add dead/absent Pelei if Tom is interrogating GG alone about Pelei's name!
        if not (tom_variant == "tom_cold" and ("имя" in t or "где он" in t or "упустил" in t)):
            add_c("pelei")
    if "филин" in t:
        add_c("filin")
    if "серый" in t or "серому" in t or "серого" in t or "серым" in t:
        add_c("seryi")
    if "фара" in t or "фаре" in t:
        add_c("fara")

    cast = found[:3]
    primary = cast[0] if cast else ""
    if tom_variant and tom_variant in cast:
        primary = tom_variant
    return cast, primary


def extract_effects(nid: str, raw: str) -> dict:
    eff = {}
    t = raw.lower()

    # Sanity / менталка
    for m in re.finditer(r"([+-]\d+)\s*(?:к\s*)?(?:рассуд\w*|расуд\w*|менталк\w*)", t):
        eff["sanity"] = eff.get("sanity", 0) + int(m.group(1))
    for m in re.finditer(r"(?:рассуд\w*|менталк\w*)\s*([+-]\d+)", t):
        eff["sanity"] = eff.get("sanity", 0) + int(m.group(1))

    # Avoid double counting node cd376b7a019e2458 which wrote -5 twice
    if nid == "cd376b7a019e2458":
        eff["sanity"] = -5

    # Health / хп / здоровье
    for m in re.finditer(r"([+-]\d+(?:\.\d+)?)\s*(?:хп|здоров\w*)", t):
        eff["hp"] = eff.get("hp", 0.0) + float(m.group(1))
    for m in re.finditer(r"(?:хп|здоров\w*)\s*([+-]\d+(?:\.\d+)?)", t):
        eff["hp"] = eff.get("hp", 0.0) + float(m.group(1))

    # Reputation / отношения
    for m in re.finditer(r"([+-]\d+)\s*(?:к\s*)?отнош\w*", t):
        eff["rep"] = eff.get("rep", 0) + int(m.group(1))
    for m in re.finditer(r"отнош\w*[^\n+-]{0,25}?([+-]\d+)", t):
        if "больше" not in m.group(0) and "меньше" not in m.group(0) and "нужно" not in m.group(0):
            eff["rep"] = eff.get("rep", 0) + int(m.group(1))
    if nid == "c6db517a43c49be4":
        eff["rep"] = -2

    # Items
    if "+2 бинта" in t:
        eff["bandage"] = 2
    if "+1 обезбол" in t:
        eff["painkiller"] = eff.get("painkiller", 0) + 1
    if "+1  успокоительное" in t or "+1 успокоительное" in t or "выдали  успокоительное" in t or "+1 снотворное" in t:
        eff["sedative"] = eff.get("sedative", 0) + 1
    if nid == "7dcb932051435d40":
        eff["bandage"] = eff.get("bandage", 0) + 1

    # Special flags
    if nid in ("98bab8b2e8e28760", "11531a45acf153de", "7e8cf6852763f5e2", "9625667bbf8951be"):
        eff["met_kampo"] = True
    if nid in ("4fd2c1d749bcf351", "bd1b74f6f0dd47ad", "c17d7300eaf8e74f"):
        eff["met_pelei"] = True
    if nid == "42e4c711555c549b":
        eff["fara_dead"] = True
        eff["witnessed_death"] = 1
    if nid in ("550e58d3e5dcc070", "041948018e1010f0", "0ce5c4920cadd6ee", "ac2564e7196563f8", "a6e529fa027a3c24", "80a352946d40fa16"):
        eff["witnessed_death"] = 1
    if nid in ("550e58d3e5dcc070", "041948018e1010f0", "6b60b3a3f03ecb8b", "7007fefef98a9e7d", "8afa36774f5b56de", "09edc295f7315ba4"):
        eff["cruelty"] = 1
    if nid in ("7ee4bf266747b454", "5b53745802bdf334"):
        eff["mental_shield"] = True
    if nid in ("30160706c2679f01", "65c52f3c8cc6b2d6", "9546736da6aa5dc4"):
        eff["lied_to_tom"] = True
    if nid == "1908fc6bc2e9ea0b":
        eff["reported_pelei"] = True
    if nid == "5f7726aba4d1d193":
        eff["reported_kampo"] = True
    if nid in ("ed10d24551c3093c", "e6e74793e9843613"):
        eff["drugs_taken"] = 1
    if nid == "e6e74793e9843613":
        eff["addicted"] = True

    if nid in DEATH_NODES:
        eff["is_death"] = True
        eff["witnessed_death"] = eff.get("witnessed_death", 0) + 1

    # Special interactive widgets
    if nid == "e8ca4443d1efbfde":
        eff["prompt_name"] = True
    if nid == "d14440b8d03fd8f3":
        eff["card_game"] = True
    if nid == "f0092634a4eeecd8":
        eff["pill_mnoska"] = True

    return eff


def clean_node_text(nid: str, raw: str) -> str:
    # Special cleanups for nodes containing heavy author design notes mixed into prose
    if nid == "7a0612c86f00f110":
        return (
            "Ты приезжаешь в полевой лагерь.\n\n"
            "Контрактник. Приехал на войну за деньгами — новостями не интересовался, жил одним днём. "
            "Родители задолжали чёрным коллекторам огромную сумму, и чтобы хоть как-то их вытащить, ты подписал контракт: терять всё равно нечего.\n\n"
            "Внутри — вязкая апатия и разочарование в себе. Все вокруг шепчутся, что война вот-вот закончится, "
            "и ты уверен, что проскочишь: ты ведь не собираешься геройствовать, как остальные."
        )
    if nid == "e8ca4443d1efbfde":
        return (
            "День первый. После короткого обучения стрельбе тебя определяют в штурмовики и привозят на позиции.\n\n"
            "У входа в расположение старшина, не поднимая глаз от помятого журнала, переспрашивает твой позывной или имя."
        )
    if nid == "d14440b8d03fd8f3":
        return (
            "Ты подсаживаешься к столу. За потёртыми картами сидят трое:\n\n"
            "— **Серый**: мужик лет пятидесяти, седой, без пары зубов, но с вечной кривой усмешкой. Пошёл добровольцем ещё в первый год, вернулся домой — понял, что там его никто не ждёт, и приехал обратно.\n"
            "— **Филин**: худой, мрачный, левый глаз затянут бельмом со шрамом. Молчит, пока Серый со смешком не рассказывает за него: по пьяни зарезал собутыльника и через фронт скосил срок.\n"
            "— **Фара**: молодой смуглый парень из Египта, еле говорит по-русски. Повёлся на обещание гражданства — влюбился в девушку отсюда и мечтает её найти.\n\n"
            "Все трое говорят одно: боёв давно не было, наверху идут переговоры, все ждут скорого конца войны."
        )
    if nid == "474f1cd1757fee6d":
        return (
            "Весь в ледяном поту ты распахиваешь глаза.\n\n"
            "Ты только что умер. Ты отчётливо помнишь агонию, гарь и рваную плоть — но твоё сознание отбросило назад во времени. "
            "Дрожащими пальцами ты ощупываешь грудь, шею, ноги: цел. Живой."
        )
    if nid == "f0092634a4eeecd8":
        return (
            "Ты закидываешь горсть таблеток в горло.\n\n"
            "Реальность мгновенно плывёт. Буквы перед глазами рассыпаются, пальцы не слушаются, а в черепе чужой голос решает за тебя..."
        )
    if nid == "2f8036ba05bdd88a":
        return "Ты убираешь таблетки подальше и проваливаешься в тяжёлый, тревожный сон."
    if nid == "47193040e8889b4a":
        return (
            "Ты сжимаешь зубы до хруста, вцепившись окровавленными ногтями в край койки, и пытаешься перетерпеть дикую ломку всухую..."
        )

    text = raw
    # Strip parenthetical designer notes
    text = re.sub(r"\(\s*если до этого не встречались[^)]*\)", "", text, flags=re.I)
    text = re.sub(r"\(\s*прокает только если[^)]*\)", "", text, flags=re.I)
    text = re.sub(r"\(\s*смотря кто остался живым\s*\)", "", text, flags=re.I)
    text = re.sub(r"\(\s*если рассудок достаточно низок[^)]*\)", "", text, flags=re.I)
    text = re.sub(r"\(\s*или чтото типо того\s*\)", "", text, flags=re.I)
    text = re.sub(r"\(\s*баззовый рассудок[^)]*\)", "", text, flags=re.I)
    text = re.sub(r"ОБЯЗАТЕЛЬНАЯ СЮЖЕТНАЯ СМЕРТЬ", "", text)
    text = re.sub(r"ВЫБОР!", "", text)

    # Strip inline stat tags from prose so UI shows clean toast notifications instead
    text = re.sub(r"[+-]\d+(?:\.\d+)?\s*(?:к\s*)?(?:рассуд\w*|расуд\w*|менталк\w*|хп|здоров\w*|бинт\w*|обезбол\w*|успокоительн\w*|снотворн\w*)", "", text, flags=re.I)
    text = re.sub(r"(?:рассуд\w*|менталк\w*)\s*[+-]\d+", "", text, flags=re.I)
    text = re.sub(r"(?:так же\s*)?[+-]\d+\s*(?:к\s*)?отнош\w*(?:\s*(?:с|от)\s*(?:сослуживц\w*|коман\w*))?", "", text, flags=re.I)
    text = re.sub(r"отношение с командой\s*[+-]\d+\s*они в ахуе с нас", "Сослуживцы смотрят на тебя с немым ужасом.", text, flags=re.I)
    text = re.sub(r"все трипы\s*-5\s*менталки", "", text, flags=re.I)
    text = re.sub(r"из за недосыпа", "", text, flags=re.I)

    # Clean whitespace
    lines = [re.sub(r"[ \t]{2,}", " ", ln).strip() for ln in text.splitlines()]
    lines = [ln for ln in lines if ln]
    return "\n\n".join(lines)


def parse_edge_choice(from_id: str, to_id: str, raw_label: str, to_text: str) -> dict:
    lbl = (raw_label or "").strip()
    cond = None
    choice_eff = {}

    # Special hub automatic routing (no player button — auto-branch based on state!)
    if from_id == "5e11dc0e33e18b0a":
        if to_id == "32007bf07b4f11ca":
            return {"to": to_id, "label": "Выслушать приказ", "cond": "first_hq_visit", "auto": True}
        if to_id == "e58642b891e06fd4":
            return {"to": to_id, "label": "Выйти после совещания", "cond": "second_hq_visit", "auto": True}

    if from_id == "865272e52f667ef3":
        if to_id == "b90bdb9657e4b555":
            return {"to": to_id, "label": "Отправиться на склад оружия (группа 500-х)", "cond": "role_500"}
        if to_id == "de51a8b4ca548c61":
            return {"to": to_id, "label": "Отправиться в госпиталь", "cond": "role_hospital"}

    if from_id == "b061400128b324e6":
        if to_id == "eb0297d264f647ff":
            return {"to": to_id, "label": "Признаться Пелею", "cond": "reported_pelei", "auto": True}
        if to_id == "b41bb9b70fade313":
            return {"to": to_id, "label": "Поговорить с Пелеем", "cond": "not_reported_pelei", "auto": True}

    if from_id == "69ffd884937cb79e":
        if to_id == "8fcaea5681eeb2d1":
            return {"to": to_id, "label": "Предупредить Кампо", "cond": "reported_kampo"}

    if from_id == "f0092634a4eeecd8":
        if to_id == "634e6a5a1610a2c9":
            return {"to": to_id, "label": "Провалиться в туман", "cond": "rep_not_bad", "auto": True}
        if to_id == "ac4d75fded07af0d":
            return {"to": to_id, "label": "Сорваться", "cond": "rep_bad", "auto": True}

    if from_id == "f5a3defa504972ae":
        if to_id == "98c1154890e65602":
            return {"to": to_id, "label": "Дожать его хваткой", "cond": "hp_high", "auto": True}
        if to_id == "2c0e88e012f95a28":
            return {"to": to_id, "label": "Силы покидают тебя...", "cond": "hp_low_for_strangle", "auto": True}

    if from_id == "6f2754a3cf4fa0e8":
        if to_id == "09edc295f7315ba4":
            return {"to": to_id, "label": "Сдавить горло сильнее", "cond": "hp_not_critical", "auto": True}
        if to_id == "1b471ea6cb7ea60e":
            return {"to": to_id, "label": "Он перехватывает нож...", "cond": "hp_critical", "auto": True}

    if from_id == "47193040e8889b4a":
        return {"to": to_id, "label": "Пережить ночь ломки", "cond": "survive_withdrawal"}

    # Parse conditions from edge labels
    low = lbl.lower()
    if from_id == "e277c8a3880ac78e" and to_id == "f46d1664f81af203":
        lbl = "Убежать за своими вещами в блиндаж"
        cond = "can_run_for_belongings"
    elif from_id == "e277c8a3880ac78e" and to_id == "550e58d3e5dcc070":
        lbl = "Попытаться отодвинуть горящую ткань (риск ожогов)"
        choice_eff["hp"] = -1.0
    elif from_id == "d80fec8913c9df10" and to_id == "041948018e1010f0":
        lbl = "Отодвинуть горящую ткань руками"
        choice_eff["hp"] = -1.0
    elif from_id == "0ce5c4920cadd6ee":
        if to_id == "3589501f2c97faf6":
            lbl = "Податься в спецгруппу «500-х» (лаз в тыл врага)"
            cond = "rep_at_least_1"
            choice_eff["role"] = "500"
        elif to_id == "d6cab51092653913":
            lbl = "Остаться в лагере по ранению (госпиталь)"
            cond = "hp_injured_or_looped"
            choice_eff["role"] = "hospital"
        elif to_id == "21bd469463ef9b8a":
            # Scoped down Shturm -> routes into camp preparation before hospital/500
            lbl = "Остаться в резерве лагеря"
            choice_eff["role"] = "hospital"
    elif from_id == "21bd469463ef9b8a" and to_id == "438814f759755a65":
        lbl = "Оглядеть округу у штаба"
        cond = "not_met_kampo"
    elif from_id == "bd1b74f6f0dd47ad" and to_id == "c17d7300eaf8e74f":
        lbl = "«Я бы тоже сбежал отсюда»"
        cond = "rep_less_than_3"
    elif from_id == "05bf113e2aa67817" and to_id == "5fb7875a35e46f81":
        lbl = "Сделать привал (силы на исходе)"
    elif from_id == "05bf113e2aa67817" and to_id == "6cb25a967bb12103":
        lbl = "Идти дальше без остановки"
        cond = "hp_not_critical"
    elif from_id == "1b471ea6cb7ea60e" and to_id == "6f2754a3cf4fa0e8":
        lbl = "Наброситься на Пелея и задушить"
    elif from_id == "1b471ea6cb7ea60e" and to_id == "bba137934a036520":
        lbl = "«За нами следят, Пелей! Бежим!»"
        cond = "sanity_above_20"
    elif from_id == "74405e497203a1af" and to_id == "b67411148e04c6e6":
        lbl = "Разжать капкан камнем через боль"
        cond = "hp_high"
    elif from_id == "74405e497203a1af" and to_id == "4f9850827b658d22":
        lbl = "Кричать от безысходности"
    elif from_id == "9625667bbf8951be" and to_id == "2f8036ba05bdd88a":
        lbl = "Отказаться и пойти спать"
    elif from_id == "6c2acd77afecabfd" and to_id == "4d889027770cc90f":
        lbl = "Пойти к лейтенанту с доносом"
        cond = "can_inform"
    elif from_id == "4d889027770cc90f" and to_id == "1908fc6bc2e9ea0b":
        lbl = "Сдать Пелея (дезертирство)"
        cond = "met_pelei"
    elif from_id == "4d889027770cc90f" and to_id == "5f7726aba4d1d193":
        lbl = "Сдать Кампо (подпольные вещества)"
        cond = "met_kampo"
    elif from_id == "d6d63734e319f2cc" and to_id == "47193040e8889b4a":
        lbl = "Отказаться и попытаться перетерпеть ломку"
    elif from_id == "6de1613c3d83fd32" and to_id == "47193040e8889b4a":
        lbl = "Попытаться перетерпеть ломку"
    elif from_id == "2c0e88e012f95a28" and to_id == "270704c2b5b85740":
        lbl = "«Я из Большого Темена» [ПАМЯТЬ ПЕТЛИ]"
        cond = "died_to_tom"
    elif from_id == "4f51c0da84145d23" and to_id == "eb5b4d498f34b399":
        lbl = "«Он остался где-то в лесу»"
    elif from_id == "4f51c0da84145d23" and to_id == "2309f87d63c49e21":
        lbl = "«Он, скорее всего, уже за границей»"
        cond = "never_lied_to_tom"
    elif from_id == "eb5b4d498f34b399" and to_id == "94a5d4e142d1664f":
        lbl = "«Я тоже должен убедиться лично»"
        cond = "sanity_below_55"
    elif from_id == "50e6cb64c2ff9f05" and to_id == "d90ccdc330709089":
        lbl = "Попытаться убежать раненым"
        cond = "hp_critical"
    elif from_id == "d7140466542d888f" and to_id == "ba66a5f7385eef1e":
        lbl = "Бежать дальше по трущобам"
    elif from_id == "2309f87d63c49e21" and to_id == "4f7ae78e8547bac1":
        lbl = "«Просто убей меня»"
    elif from_id == "188281e866d07f55" and to_id == "cd376b7a019e2458":
        lbl = "Обыскать разложившийся труп"
        cond = "sanity_below_65"
    elif from_id == "188281e866d07f55" and to_id == "da9792fc9c0bb6c3":
        lbl = "Пройти мимо в темноту"
        cond = "not_died_pipe_grenade"
    elif from_id == "38fe6b0f57c65217" and to_id == "410c764981a029a3":
        lbl = "Ранить в ногу из пистолета с глушителем"
        cond = "hp_above_minus_3"
    elif from_id == "410c764981a029a3" and to_id == "c6db517a43c49be4":
        lbl = "Допросить силой в трубе"
    elif from_id == "07c28d43f801d378" and to_id == "b47f227e93a6030a":
        lbl = "Выстрелы в упор (возврат в петлю)"
        cond = "fara_dead"
    elif from_id == "07c28d43f801d378" and to_id == "0b38fe926e5a69cb":
        lbl = "Отступить по трубе благодаря Фаре"
        cond = "fara_alive"
    elif from_id == "84f26dcd7e409f4b" and to_id == "efb1224ff3909185":
        lbl = "Взять командование операцией на себя"
    elif from_id == "be215279b4c208f1" and to_id == "7007fefef98a9e7d":
        lbl = "Настоять на выполнении приказа"
        choice_eff["rep"] = -1
    elif from_id == "807053c9d7e2127d" and to_id == "2c0e88e012f95a28":
        lbl = ""
        choice_eff["died_to_tom"] = True

    # Mark Tom-related deaths so loop-memory option unlocks!
    if from_id in ("807053c9d7e2127d", "bff88d70b6da9663", "4374fb112aa49cec", "832ac84c63f3a33d", "8fb30349eb423d98", "4f7ae78e8547bac1", "55456fd16623c410", "1b326075c2eae7ed") and to_id == "2c0e88e012f95a28":
        choice_eff["died_to_tom"] = True
    if from_id == "f46d1664f81af203":
        choice_eff["died_belongings"] = True
    if from_id == "da9792fc9c0bb6c3":
        choice_eff["died_pipe_grenade"] = True

    # Default continuation label if empty
    if not lbl:
        if from_id in DEATH_NODES:
            lbl = "Очнуться в новой смене [ПЕТЛЯ]"
        else:
            lbl = "Далее"
    else:
        # Capitalize first letter cleanly
        lbl = lbl.replace("\n", " ").strip()
        if lbl and lbl[0].islower():
            lbl = lbl[0].upper() + lbl[1:]

    res = {"to": to_id, "label": lbl}
    if cond:
        res["cond"] = cond
    if choice_eff:
        res["effects"] = choice_eff
    return res


def main():
    with open(CANVAS_PATH, encoding="utf-8") as f:
        canvas = json.load(f)

    raw_nodes = {n["id"]: n for n in canvas["nodes"] if n.get("type") == "text" and n["id"] not in META_OR_404_NODES}

    all_edges = [(e["fromNode"], e["toNode"], e.get("label", "")) for e in canvas["edges"]]
    all_edges.extend(EXTRA_EDGES)

    story_nodes = {}
    for nid, n in raw_nodes.items():
        raw_txt = n.get("text", "")
        text = clean_node_text(nid, raw_txt)
        bg = detect_background(nid, raw_txt)
        cast, char = detect_cast_and_speaker(nid, raw_txt, bg)
        effects = extract_effects(nid, raw_txt)
        ending = ENDINGS.get(nid)

        story_nodes[nid] = {
            "id": nid,
            "text": text,
            "bg": bg,
            "cg": NODE_CGS.get(nid, ""),
            "cast": [] if nid in NODE_CGS else cast,
            "char": "" if nid in NODE_CGS else char,
            "effects": effects,
            "choices": [],
            "ending": {"code": ending[0], "title": ending[1]} if ending else None,
        }

    for u, v, lbl in all_edges:
        if u not in story_nodes or v not in story_nodes:
            continue
        # Don't add extra choices out of true final endings (except d56ff38f833144ac which explicitly loops!)
        if story_nodes[u]["ending"] and u != "d56ff38f833144ac":
            continue
        ch = parse_edge_choice(u, v, lbl, story_nodes[v]["text"])
        story_nodes[u]["choices"].append(ch)

    # Propagate missing backgrounds and conversational cast forward via BFS from start node!
    SOLO_RE = re.compile(
        r"(выходишь|уходишь|ложишся спать|ложишься спать|идешь спать|просыпаеш|распахиваешь глаза|"
        r"в холодном поту|в ледяном поту|остаешся на посту|ты свободен|уходит в блиндажи)",
        re.IGNORECASE,
    )
    start_id = "7a0612c86f00f110"
    story_nodes[start_id]["bg"] = "camp_day"
    queue = [start_id]
    visited = {start_id}
    while queue:
        curr = queue.pop(0)
        curr_node = story_nodes[curr]
        curr_bg = curr_node["bg"] or "barracks"
        for ch in curr_node["choices"]:
            nxt = ch["to"]
            nxt_node = story_nodes[nxt]
            had_own_bg = bool(nxt_node["bg"])
            if not had_own_bg:
                nxt_node["bg"] = curr_bg

            # Inherit cast across uninterrupted conversation in same location (or cabin/forest/border with Tom)
            if (
                not nxt_node["cg"]
                and not nxt_node["cast"]
                and curr_node["cast"]
                and not curr_node["effects"].get("is_death")
                and not SOLO_RE.search(nxt_node["text"])
            ):
                same_room = nxt_node["bg"] == curr_bg
                tom_arc = any(c in ("tom", "tom_cold") for c in curr_node["cast"]) and nxt_node["bg"] in ("cabin", "forest", "border_dawn")
                pelei_escape = ("pelei" in curr_node["cast"]) and nxt_node["bg"] in ("barracks_night", "swamp", "forest", "border_dawn", "city")
                if same_room or tom_arc or pelei_escape:
                    nxt_node["cast"] = list(curr_node["cast"])
                    nxt_node["char"] = curr_node["char"] or nxt_node["cast"][0]

            # Default Lieutenant in HQ interactive dialogue nodes if nobody else is in cast
            if nxt_node["bg"] == "hq" and not nxt_node["cg"] and not nxt_node["cast"]:
                if not SOLO_RE.search(nxt_node["text"]):
                    nxt_node["cast"] = ["lieutenant"]
                    nxt_node["char"] = "lieutenant"

            if nxt not in visited:
                visited.add(nxt)
                queue.append(nxt)

    # Merge full literary Visual Novel prose & character emotion beats from prose_arcs/*.json if present
    arcs_dir = "/home/y/.gemini/antigravity/scratch/operator-vn/prose_arcs"
    merged_prose_count = 0
    if os.path.isdir(arcs_dir):
        import glob
        for arc_path in sorted(glob.glob(os.path.join(arcs_dir, "arc_*.json"))):
            with open(arc_path, encoding="utf-8") as af:
                arc_data = json.load(af)
            for nid, pnode in arc_data.items():
                if nid not in story_nodes:
                    continue
                sn = story_nodes[nid]
                if isinstance(pnode.get("cast"), list):
                    sn["cast"] = [] if sn["cg"] else pnode["cast"][:3]
                if isinstance(pnode.get("beats"), list) and pnode["beats"]:
                    sn["beats"] = pnode["beats"]
                    sn["text"] = "\n\n".join(b.get("text", "") for b in pnode["beats"] if b.get("text"))
                    if not sn["cg"]:
                        for b in sn["beats"]:
                            sp = b.get("speaker", "")
                            if sp and sp != "gg" and sp not in sn["cast"] and len(sn["cast"]) < 3:
                                sn["cast"].append(sp)
                    merged_prose_count += 1
                if isinstance(pnode.get("choices"), list) and len(pnode["choices"]) == len(sn["choices"]):
                    for idx, new_lbl in enumerate(pnode["choices"]):
                        if new_lbl and isinstance(new_lbl, str):
                            sn["choices"][idx]["label"] = new_lbl.strip()
    if merged_prose_count:
        print(f"Merged literary VN beats for {merged_prose_count}/{len(visited)} scenes.")

    # Verify zero unintended dead-ends!
    dead_ends = [nid for nid in visited if not story_nodes[nid]["choices"] and not story_nodes[nid]["ending"]]
    print(f"Compiled {len(visited)} reachable playable scenes (out of {len(story_nodes)} kept nodes).")
    print(f"Total endings: {len(ENDINGS)}. Unintended dead-ends: {len(dead_ends)} -> {dead_ends}")

    os.makedirs(os.path.dirname(OUT_JS_PATH), exist_ok=True)
    payload = {
        "startNode": start_id,
        "totalEndings": len(ENDINGS),
        "endingsCatalog": {k: {"code": v[0], "title": v[1]} for k, v in ENDINGS.items()},
        "nodes": {nid: story_nodes[nid] for nid in visited},
    }
    with open(OUT_JS_PATH, "w", encoding="utf-8") as out:
        out.write("// Auto-generated from Оператор.canvas by tools/compile_canvas.py\n")
        out.write("window.STORY_DATA = ")
        json.dump(payload, out, ensure_ascii=False, indent=2)
        out.write(";\n")
    print("Wrote", OUT_JS_PATH)


if __name__ == "__main__":
    main()
