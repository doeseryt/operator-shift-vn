#!/usr/bin/env python3
"""
v19 Comprehensive Scenario Audit Fixes (Sections 2, 3, 5, 6):
- Pre-introduction names for Tom (known_tom_name) & Pelei (known_pelei_name) + removal of premature prose spoilers
- Removal of ghost sprites in phone calls, radio transmissions, dictaphone playback, and lone ending epilogues
- Existing background fixes + wiring 6 new backgrounds (armory, village_yard, village_interior, camp_twilight, sewer, psych_ward)
- Bear-trap & drowning death-type tags for Section 6 phantom trauma
"""


def apply_v19_audit(nodes):
    # =========================================================================
    # SECTION 2: TOM & PELEI NAME REVEALS + NO PREMATURE PROSE SPOILERS
    # =========================================================================
    # 2A. Pelei name introduction
    if "b0f1a2c3d4e50001" in nodes:
        nodes["b0f1a2c3d4e50001"]["beats"][0]["text"] = (
            "Бледный парень замирает в полушаге и настороженно оборачивается через плечо, буравя меня воспалёнными глазами из-под вязаной шапки."
        )

    if "4fd2c1d749bcf351" in nodes:
        for b in nodes["4fd2c1d749bcf351"]["beats"]:
            if "пелеем кличут" in b.get("text", "").lower():
                b["reveal_pelei"] = True

    if "c17d7300eaf8e74f" in nodes:
        nodes["c17d7300eaf8e74f"]["effects"]["known_pelei_name"] = True
        nodes["c17d7300eaf8e74f"]["beats"][0]["text"] = (
            "Сосед по палате быстро оглядывается на приоткрытую дверь ординаторской, и по его бледным губам скользит нервная улыбка облегчения."
        )
        nodes["c17d7300eaf8e74f"]["beats"][1]["text"] = (
            "— Рад слышать, что не один я тут с головой дружу… Меня, кстати, Пелеем кличут. Давай обмозгуем всё завтра на свежую голову."
        )
        nodes["c17d7300eaf8e74f"]["beats"][1]["reveal_pelei"] = True

    if "b41bb9b70fade313" in nodes:
        nodes["b41bb9b70fade313"]["effects"]["known_pelei_name"] = True

    # 2B. Tom name introduction
    if "d3b231ef84f40691" in nodes:
        nodes["d3b231ef84f40691"]["effects"]["known_tom_name"] = True
        nodes["d3b231ef84f40691"]["beats"][1]["text"] = (
            "— Ладно, раз ты так говоришь… Прости, парень, я и правда зря на тебя насел. Меня Том зовут."
        )
        nodes["d3b231ef84f40691"]["beats"][1]["reveal_tom"] = True

    if "d005ab706bc85b74" in nodes:
        nodes["d005ab706bc85b74"]["effects"]["known_tom_name"] = True

    if "4b3236aa5ca558f1" in nodes:
        for b in nodes["4b3236aa5ca558f1"]["beats"]:
            if "я том" in b.get("text", "").lower():
                b["reveal_tom"] = True

    # Replace premature narrator mentions of "Том" in hostile nodes reachable BEFORE Tom ever introduces himself
    pre_tom_replacements = {
        "4f7ae78e8547bac1": [(2, "Том судорожно", "Рыжеволосый судорожно")],
        "807053c9d7e2127d": [(0, "кисти Том полосует", "кисти рыжеволосый полосует")],
        "1b326075c2eae7ed": [(4, "силуэт Тома над", "силуэт стрелка над")],
        "4374fb112aa49cec": [(0, "но Том даже", "но рыжеволосый даже")],
        "55456fd16623c410": [(0, "сумку, Том неспешно", "сумку, рыжеволосый неспешно"), (0, "ремне, Том неспешно", "ремне, рыжеволосый неспешно")],
        "f5a3defa504972ae": [(0, "её Тому поперёк", "её рыжему поперёк")],
        "4f51c0da84145d23": [(0, "Том чуть опускает", "Рыжеволосый чуть опускает")],
        "bff88d70b6da9663": [(0, "Том с коротким", "Рыжеволосый с коротким")],
        "8fb30349eb423d98": [(4, "дыхание Тома наверху", "чужое дыхание наверху")],
        "01d2a58f944800c0": [(0, "Улыбка Тома на", "Его улыбка на")],
        "98c1154890e65602": [(0, "по телу Тома,", "по телу рыжеволосого,")],
    }
    for nid, reps in pre_tom_replacements.items():
        if nid in nodes:
            for bidx, old_s, new_s in reps:
                if bidx < len(nodes[nid]["beats"]):
                    nodes[nid]["beats"][bidx]["text"] = nodes[nid]["beats"][bidx]["text"].replace(old_s, new_s)

    # =========================================================================
    # SECTION 3: REMOVE GHOST SPRITES IN CALLS, RADIO, DICTAPHONE & EPILOGUES
    # =========================================================================
    # 3A. Phone call to Tom from the city (12c4784454f44098) -> cast: [], speaker: "tom_phone" ("Том (в трубке)")
    if "12c4784454f44098" in nodes:
        nodes["12c4784454f44098"]["cast"] = []
        nodes["12c4784454f44098"]["char"] = ""
        for b in nodes["12c4784454f44098"]["beats"]:
            if b.get("speaker") in ("tom", "tom_cold"):
                b["speaker"] = "tom_phone"
                b["emotion"] = ""

    # 3B. Dictaphone playback alone in the forest (2a1927e210ac8791) -> cast: [], speaker: "tom_recorder"
    if "2a1927e210ac8791" in nodes:
        nodes["2a1927e210ac8791"]["cast"] = []
        nodes["2a1927e210ac8791"]["char"] = ""
        for b in nodes["2a1927e210ac8791"]["beats"]:
            if b.get("speaker") in ("tom", "tom_cold"):
                b["speaker"] = "tom_recorder"
                b["emotion"] = ""

    # 3C. Radio transmissions (84f26dcd7e409f4b & efb1224ff3909185):
    # Only physically present comrades on stage; HQ voice over radio uses speaker "hq_radio" ("Голос в рации")!
    if "84f26dcd7e409f4b" in nodes:
        nodes["84f26dcd7e409f4b"]["cast"] = ["seryi", "filin"]
        nodes["84f26dcd7e409f4b"]["char"] = "seryi"
        nodes["84f26dcd7e409f4b"]["beats"] = [
            {
                "speaker": "",
                "emotion": "",
                "text": "В пустой деревенской горнице с занавешенными окнами Филин зажимает ладонями уши скулящему пацану, когда на разгрузке Серого с треском оживает рация.",
            },
            {
                "speaker": "hq_radio",
                "emotion": "",
                "text": "— Группа, приём. Спускаю приоритетную директиву штаба: инсценировать в селении показательную расправу под видом вражеской диверсии и зафиксировать на камеру. Исполнять немедленно.",
            },
            {
                "speaker": "seryi",
                "emotion": "seryi_grim",
                "text": "— Да они там в бункере совсем рехнулись?.. По мирняку работать — я под такую грязь не подписывался…",
            },
            {
                "speaker": "",
                "emotion": "",
                "text": "Серый с отвращением смотрит на шипящую тангенту и медлит с ответом, не решаясь брать эту кровь на свою душу.",
            },
        ]

    if "efb1224ff3909185" in nodes:
        nodes["efb1224ff3909185"]["cast"] = ["seryi"]
        nodes["efb1224ff3909185"]["char"] = "seryi"
        for b in nodes["efb1224ff3909185"]["beats"]:
            b["text"] = b["text"].replace("в сырой трубе", "в тёмных сенях на окраине")

    # 3D. Lone Endings & Epilogue Beats (END_01, END_03..END_10)
    for lone_end_id in (
        "c080aab1f6421acf",  # END_01
        "c97e7e90422bbf01",  # END_03
        "476787eec0e4ff95",  # END_04
        "98c1154890e65602",  # END_05
        "8408b92aacd94faa",  # END_07
        "5a69d7912d2a4fd9",  # END_09
    ):
        if lone_end_id in nodes:
            nodes[lone_end_id]["cast"] = []
            nodes[lone_end_id]["char"] = ""

    # END_06 (ccd0aad4a0146d55): beat 0 alone in dumpster -> beats 1-2 Tom opens lid -> beat 3 dying breath in trash
    if "ccd0aad4a0146d55" in nodes:
        nodes["ccd0aad4a0146d55"]["cast"] = []
        nodes["ccd0aad4a0146d55"]["char"] = ""
        for idx, b in enumerate(nodes["ccd0aad4a0146d55"]["beats"]):
            b["cast"] = ["tom_cold"] if idx in (1, 2) else []

    # END_08 (4b3236aa5ca558f1): beats 0-1 with Tom over dead Pelei -> beats 2-3 epilogue later
    if "4b3236aa5ca558f1" in nodes:
        nodes["4b3236aa5ca558f1"]["cast"] = []
        nodes["4b3236aa5ca558f1"]["char"] = ""
        for idx, b in enumerate(nodes["4b3236aa5ca558f1"]["beats"]):
            b["cast"] = ["tom_cold"] if idx in (0, 1) else []

    # END_10 (1afc0018b995bf52): beats 0-2 forest struggle -> beats 3-5 wheelchair at dacha alone at night
    if "1afc0018b995bf52" in nodes:
        nodes["1afc0018b995bf52"]["cast"] = []
        nodes["1afc0018b995bf52"]["char"] = ""
        for idx, b in enumerate(nodes["1afc0018b995bf52"]["beats"]):
            if idx <= 2:
                b["bg"] = "forest"
                b["cast"] = ["tom_cold"]
            else:
                b["bg"] = "cabin"
                b["cast"] = []

    # =========================================================================
    # SECTION 5: FIX EXISTING WRONG BACKGROUNDS + WIRE 6 NEW BACKGROUNDS
    # =========================================================================
    # 5.1 Immediate fixes using existing backgrounds
    for nid in ("69ffd884937cb79e", "8fcaea5681eeb2d1"):
        if nid in nodes:
            nodes[nid]["bg"] = "medbay"

    for nid in ("7644b8ce9e76bf7c", "e5643f101e116919", "26fa2ec4b0c25be0", "c832c54a0bb9997c"):
        if nid in nodes:
            nodes[nid]["bg"] = "barracks"
    if "0c6784f74b0f044f" in nodes:
        nodes["0c6784f74b0f044f"]["bg"] = "barracks_night"

    if "c080aab1f6421acf" in nodes:  # END_01
        nodes["c080aab1f6421acf"]["bg"] = "square_pole"

    for nid in ("c97e7e90422bbf01", "476787eec0e4ff95"):  # END_03 & END_04
        if nid in nodes:
            nodes[nid]["bg"] = "border_dawn"

    # 5.2 Six new backgrounds (with automatic onerror fallback in engine.js)
    # 1) armory (fallback -> hq)
    for nid in ("b90bdb9657e4b555", "54c69eedbdde8768"):
        if nid in nodes:
            nodes[nid]["bg"] = "armory"

    # 2) village_yard (fallback -> border_dawn)
    for nid in ("be215279b4c208f1", "38fe6b0f57c65217", "410c764981a029a3", "07c28d43f801d378", "86a6547bbaaa66bb"):
        if nid in nodes:
            nodes[nid]["bg"] = "village_yard"

    # 3) village_interior (fallback -> cabin)
    for nid in (
        "7007fefef98a9e7d",
        "84f26dcd7e409f4b",
        "efb1224ff3909185",
        "8afa36774f5b56de",
        "eefab2ab5ac03d84",
        "76031bd12558e15e",
        "888bab8fc9b246b0",
    ):
        if nid in nodes:
            nodes[nid]["bg"] = "village_interior"
    # On 8afa36774f5b56de beat 0 is knocking at the yard gate, beats 1+ step inside the house!
    if "8afa36774f5b56de" in nodes and len(nodes["8afa36774f5b56de"]["beats"]) >= 2:
        nodes["8afa36774f5b56de"]["beats"][0]["bg"] = "village_yard"
        for b in nodes["8afa36774f5b56de"]["beats"][1:]:
            b["bg"] = "village_interior"

    # 4) camp_twilight (fallback -> camp_day)
    for nid in ("21bd469463ef9b8a", "37c0c4c99f32078e", "438814f759755a65", "7e0a580f8cb1b481"):
        if nid in nodes:
            nodes[nid]["bg"] = "camp_twilight"
    if "137e7523dc2758cb" in nodes and len(nodes["137e7523dc2758cb"]["beats"]) >= 2:
        nodes["137e7523dc2758cb"]["bg"] = "camp_twilight"
        nodes["137e7523dc2758cb"]["beats"][0]["bg"] = "hq"
        nodes["137e7523dc2758cb"]["beats"][0]["cast"] = ["lieutenant"]
        nodes["137e7523dc2758cb"]["beats"][1]["bg"] = "camp_twilight"
        nodes["137e7523dc2758cb"]["beats"][1]["cast"] = []

    # 5) sewer (fallback -> pipe)
    if "135a341d20c99097" in nodes:
        nodes["135a341d20c99097"]["bg"] = "sewer"
        if nodes["135a341d20c99097"]["beats"]:
            nodes["135a341d20c99097"]["beats"][0]["bg"] = "sewer"

    # 6) psych_ward (fallback -> medbay)
    if "8408b92aacd94faa" in nodes:
        nodes["8408b92aacd94faa"]["bg"] = "psych_ward"

    # =========================================================================
    # SECTION 6: SPECIFIC DEATH TYPES FOR BEAR-TRAP & DROWNING PHANTOM PAIN
    # =========================================================================
    for trap_death_id in ("f7e3c7aa2bd8d319", "35496cb591e89f51"):
        if trap_death_id in nodes:
            nodes[trap_death_id]["effects"]["death_cause"] = "bear_trap"
    if "d56ff38f833144ac" in nodes:
        nodes["d56ff38f833144ac"]["effects"]["death_cause"] = "drowning"

    # =========================================================================
    # GLOBAL CLEANUP: REMOVE ALL STALE node.char MISMATCHES ACROSS 214 NODES
    # =========================================================================
    for nid, sn in nodes.items():
        cast = sn.get("cast") or []
        if not cast:
            sn["char"] = ""
        elif sn.get("char") not in cast:
            sn["char"] = cast[0]
        # Recompute flat node text for Obsidian canvas export
        if sn.get("beats"):
            sn["text"] = "\n\n".join(b.get("text", "") for b in sn["beats"] if b.get("text"))
