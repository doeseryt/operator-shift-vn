#!/usr/bin/env python3
"""
Applies all Block 2 & Block 3 narrative graph, soft-loop, parcel logic, duplicate prose,
sprite-description consistency, and background fixes to story_data.js AND exports Оператор_ФИНАЛ.canvas.
"""
import hashlib
import json
import os
from collections import deque

STORY_JS = "/home/y/.gemini/antigravity/scratch/operator-vn/js/story_data.js"
ORIG_CANVAS = "/home/y/Загрузки/Оператор.canvas"
OUT_CANVASES = [
    "/home/y/Рабочий стол/БАЙТИМ/Оператор_ФИНАЛ.canvas",
    "/home/y/Загрузки/Оператор_ФИНАЛ.canvas",
]


def main():
    # First run base compile_canvas.py so we start from a clean deterministic base
    import subprocess
    subprocess.run(["python3", "/home/y/.gemini/antigravity/scratch/operator-vn/tools/compile_canvas.py"], check=True)

    with open(STORY_JS, encoding="utf-8") as f:
        raw = f.read()
    data = json.loads(raw[raw.index("{") : raw.rindex("}") + 1])
    nodes = data["nodes"]

    # =========================================================================
    # 1. BREAK ALL 4 SOFT-LOOPS (Block 3.1) + HONEST TOM LIE TRACKING (Block 2.4)
    # =========================================================================

    # 1A. Pelei soft-loop (bd1b74f6f0dd47ad <-> d5f64375f24f904e)
    nodes["b0f1a2c3d4e50001"] = {
        "id": "b0f1a2c3d4e50001",
        "bg": "camp_day",
        "cg": "",
        "cast": ["pelei"],
        "char": "pelei",
        "effects": {"met_pelei": True},
        "ending": None,
        "beats": [
            {
                "speaker": "",
                "emotion": "",
                "text": "Пелей замирает в полушаге и настороженно оборачивается через плечо, буравя меня воспалёнными глазами из-под вязаной шапки.",
            },
            {
                "speaker": "pelei",
                "emotion": "pelei",
                "text": "— Ну? Одумался всё-таки, или просто время тянешь? Второй раз уговаривать не стану — ты уходишь со мной или остаёшься гнить здесь?",
            },
        ],
        "text": "",
        "choices": [
            {"to": "c17d7300eaf8e74f", "label": "— Я в деле. Говори свой план побега", "cond": "rep_less_than_3"},
            {"to": "b41bb9b70fade313", "label": "— Нет, забудь. Бежать я не стану"},
        ],
    }
    for ch in nodes["d5f64375f24f904e"]["choices"]:
        if ch["to"] == "bd1b74f6f0dd47ad":
            ch["to"] = "b0f1a2c3d4e50001"

    # 1B. Withdrawal soft-loop (6de1613c3d83fd32 <-> 47193040e8889b4a)
    nodes["b0f1a2c3d4e50002"] = {
        "id": "b0f1a2c3d4e50002",
        "bg": "barracks_night",
        "cg": "",
        "cast": [],
        "char": "",
        "effects": {"is_death": True, "sanity": -15},
        "ending": None,
        "beats": [
            {
                "speaker": "",
                "emotion": "",
                "text": "За полночь рассудок окончательно сдаёт: судорога выгибает хребет дугой, а из прокушенного языка на наволочку хлещет тёплая кровь.",
            },
            {
                "speaker": "",
                "emotion": "",
                "text": "Не соображая, что творю, я нащупываю под сеткой обломок острой ржавой проволоки — лишь бы выключить этот вой в черепе. Один резкий рывок по горлу гасит всё.",
            },
        ],
        "text": "",
        "choices": [
            {"to": "fe814eb47b1125e4", "label": "Очнуться в новой смене"},
        ],
    }

    nodes["b0f1a2c3d4e50003"] = {
        "id": "b0f1a2c3d4e50003",
        "bg": "barracks",
        "cg": "",
        "cast": [],
        "char": "",
        "effects": {"hp": -0.5, "sanity": -5},
        "ending": None,
        "beats": [
            {
                "speaker": "",
                "emotion": "",
                "text": "К серым предрассветным сумеркам ледяная судорога наконец разжимает тиски. Я сползаю с мокрого насквозь тюфяка — истощённый, с мелкой дрожью в коленях, но переломивший кризис без иглы Кампо.",
            },
            {
                "speaker": "",
                "emotion": "",
                "text": "Снаружи уже гудит новый лагерный день. Голова тяжёлая, во рту сухо, но мысли впервые за сутки ясные — пора решать, куда двигаться дальше.",
            },
        ],
        "text": "",
        "choices": [
            {"to": "4d889027770cc90f", "label": "Пойти в штаб к лейтенанту с докладом", "cond": "can_inform"},
            {"to": "4d803f512be2dee3", "label": "Добраться до полевого госпиталя", "cond": "not_met_pelei"},
            {"to": "c17d7300eaf8e74f", "label": "Разыскать Пелея и готовить побег", "cond": "met_pelei_not_reported"},
            {"to": "b90bdb9657e4b555", "label": "Идти на сбор группы «500-х» у склада", "cond": "role_500"},
        ],
    }

    nodes["47193040e8889b4a"]["choices"] = [
        {"to": "b0f1a2c3d4e50003", "label": "Сквозь судороги дотянуть до рассвета", "cond": "pass_withdrawal"},
        {"to": "b0f1a2c3d4e50002", "label": "Рассудок не выдерживает ночной ломки…", "cond": "fail_withdrawal"},
    ]

    # 1C. Tom interrogation loop (6fcb06efd5518122 <-> 5121203a70fd7d18) + strict lied_to_tom check
    nodes["65c52f3c8cc6b2d6"]["effects"]["lied_to_tom"] = True
    nodes["30160706c2679f01"]["effects"]["lied_to_tom"] = True
    nodes["9546736da6aa5dc4"]["effects"]["lied_to_tom"] = True
    nodes["9546736da6aa5dc4"]["effects"]["stabbed_on_who"] = True

    nodes["6fcb06efd5518122"]["choices"] = [
        {
            "to": "d3b231ef84f40691",
            "label": "— Мы почти не знакомы, но я должен его спасти",
            "cond": "never_lied_to_tom",
        },
        {
            "to": "9546736da6aa5dc4",
            "label": "— Мы почти не знакомы, я его толком не знаю…",
            "cond": "has_lied_to_tom",
            "effects": {"lied_to_tom": True, "stabbed_on_who": True},
        },
        {
            "to": "5121203a70fd7d18",
            "label": "Ответить прямо, кто он такой",
        },
    ]

    nodes["5121203a70fd7d18"]["choices"] = [
        {"to": "01d2a58f944800c0", "label": "«Он военный»"},
        {
            "to": "9546736da6aa5dc4",
            "label": "«Обычный мирный житель»",
            "cond": "not_stabbed_on_who",
            "effects": {"lied_to_tom": True, "stabbed_on_who": True},
        },
        {"to": "142d126de329f221", "label": "«Дезертир… сбежал с позиций»"},
        {
            "to": "6fcb06efd5518122",
            "label": "«Я правда не знаю, кто он»",
            "cond": "not_evaded_tom_who",
            "effects": {"evaded_tom_who": True},
        },
        {
            "to": "9546736da6aa5dc4",
            "label": "Снова уйти от ответа: «Я ничего про него не знаю»",
            "cond": "evaded_tom_who_once",
            "effects": {"lied_to_tom": True, "stabbed_on_who": True},
        },
    ]

    # =========================================================================
    # 2. FIX NIGHTSTAND & KAMPO PARCEL PLOT HOLE (Block 3.2)
    # =========================================================================
    # In 7f1dd0b7705c892e: either pay from parents' reserve to actually get Kampo's parcel (has_kampo_dose=True -> 4280129d66a12ab6)
    # OR go look for cash in the empty barracks without a dose (has_kampo_dose=False -> 09d2a1f5e2d3d180 -> b0f1a2c3d4e50004)!
    nodes["7f1dd0b7705c892e"]["choices"] = [
        {
            "to": "4280129d66a12ab6",
            "label": "Перевести деньги из заначки стариков и забрать свёрток",
            "effects": {"has_kampo_dose": True, "sanity": -8},
        },
        {
            "to": "09d2a1f5e2d3d180",
            "label": "Пообещать перевод к утру и поискать деньги в казарме",
            "effects": {"has_kampo_dose": False},
        },
    ]

    nodes["b0f1a2c3d4e50004"] = {
        "id": "b0f1a2c3d4e50004",
        "bg": "barracks_night",
        "cg": "",
        "cast": [],
        "char": "",
        "effects": {},
        "ending": None,
        "beats": [
            {
                "speaker": "",
                "emotion": "",
                "text": "Я добираюсь до своей угловой койки и тяжело опускаюсь на скрипучую панцирную сетку.",
            },
            {
                "speaker": "",
                "emotion": "",
                "text": "Пальцы впустую скребут по подкладке бушлата: денег на перевод я так и не раздобыл, и никакого свёртка от Кампо в кармане нет. Придётся коротать ночь без дозы.",
            },
        ],
        "text": "",
        "choices": [
            {"to": "dd84ba76ef62fcb5", "label": "Лечь спать с пустыми руками"},
        ],
    }

    nodes["09d2a1f5e2d3d180"]["choices"] = [
        {"to": "d29b026f35e2f54e", "label": "Обыскать приоткрытую тумбочку"},
        {"to": "b0f1a2c3d4e50004", "label": "Пройти мимо к своей койке"},
    ]
    nodes["d29b026f35e2f54e"]["choices"] = [
        {"to": "b0f1a2c3d4e50004", "label": "Уйти к своей койке"},
    ]
    nodes["4280129d66a12ab6"]["choices"] = [
        {"to": "e6e74793e9843613", "label": "Развернуть свёрток и принять дозу", "cond": "has_kampo_dose", "effects": {"has_kampo_dose": False}},
        {"to": "dd84ba76ef62fcb5", "label": "Спрятать свёрток и лечь спать без таблеток"},
    ]

    # =========================================================================
    # 3. REMOVE DUPLICATES & SYNC SPRITE DESCRIPTIONS (Block 3.3 & 3.4)
    # =========================================================================
    # 3A. Remove duplicate "пара свободных часов" in d6cab51092653913 (kept once in 21bd469463ef9b8a)
    nodes["d6cab51092653913"]["beats"] = [
        {
            "speaker": "",
            "emotion": "",
            "text": "Дежурный писарь не глядя черкает химическим карандашом напротив моей фамилии: вместо штурмовой роты меня приписывают на отлёжку к полевому лазарету.",
        },
        {
            "speaker": "",
            "emotion": "",
            "text": "Санитары с матом выносят из коридора брезентовые носилки с теми, кто не дотянул до утра, и велят ждать распределения коек снаружи.",
        },
    ]

    # 3B. Differentiate the two morning Pelei execution nodes (a6e529fa027a3c24 vs 80a352946d40fa16)
    # a6e529fa027a3c24 = after confessing betrayal to Pelei's face (eb0297d264f647ff)
    nodes["a6e529fa027a3c24"]["beats"] = [
        {
            "speaker": "",
            "emotion": "",
            "text": "На рассвете весь гарнизон выгоняют каре на раскисший плац. Прикрученный проволокой к столбу Пелей сразу находит меня глазами в первой шеренге — ещё со вчерашнего вечера он знает, чьими руками его сюда поставили.",
        },
        {
            "speaker": "pelei",
            "emotion": "pelei_panic",
            "text": "— Смотри, сука, не отворачивайся! Думаешь, откупился моей шкурой?! Все вы тут в следующей яме ляжете!",
        },
        {
            "speaker": "",
            "emotion": "",
            "text": "Конвоир коротким ударом под дых обрывает его хрип, а лейтенант выходит перед строем с расстёгнутой кобурой.",
        },
        {
            "speaker": "lieutenant",
            "emotion": "lieutenant_shout",
            "text": "— Слушать всем! Дезертир, предавший присягу и боевых товарищей, приговорён трибуналом к высшей мере. Привести в исполнение!",
        },
        {
            "speaker": "",
            "emotion": "",
            "text": "Хлопает выстрел. Пелей мешком провисает на верёвках, не сводя с меня остекленевших зрачков, и внутри глухо обрывается последняя живая струна.",
        },
    ]

    # 80a352946d40fa16 = after secretly informing on Pelei and politely declining his escape offer (b41bb9b70fade313)
    nodes["80a352946d40fa16"]["beats"] = [
        {
            "speaker": "",
            "emotion": "",
            "text": "Холодным утром роту сгоняют к столбу посреди двора. Ночью патруль перехватил Пелея с вещмешком прямо у дальней колючки — по той самой тропе, о которой он вчера шептал мне за ящиками.",
        },
        {
            "speaker": "",
            "emotion": "",
            "text": "Его разбитое лицо мечется по шеренгам в отчаянном непонимании: он так и не догадался, кто именно положил рапорт на стол лейтенанту, и при виде меня в его глазах мелькает жалкая тень надежды.",
        },
        {
            "speaker": "pelei",
            "emotion": "pelei_tears",
            "text": "— Братцы… за что?! Я же просто жить хотел, вы же сами знаете, что там творится!",
        },
        {
            "speaker": "lieutenant",
            "emotion": "lieutenant_shout",
            "text": "— Отставить скулёж! Попытка бегства с передовой в условиях блокады — расстрел на месте. Огонь!",
        },
        {
            "speaker": "",
            "emotion": "",
            "text": "Глухой выстрел вдребезги бьёт утреннюю тишину. Я прячу подбородок в воротник бушлата, чувствуя липкую тошноту от того, как легко чужая смерть сошла мне с рук.",
        },
    ]

    # 3C. Remove glasses & white lab coat from Kampo descriptions -> match olive coat, dark turtleneck & amber vial!
    nodes["79c68d9db2e36312"]["beats"][0]["text"] = (
        "Холодный ветер на улице сразу выдувает из лёгких больничную затхлость. Поодаль у брезентовых палаток стоит полевой врач Кампо в потёртом оливковом плаще поверх тёмной водолазки, задумчиво покачивая в пальцах янтарный пузырёк."
    )
    nodes["11531a45acf153de"]["beats"][0]["text"] = (
        "Я подхватываю нижний ящик со звенящим стеклом, и вдвоём мы заносим груз в пропахший эфиром медпункт. Бледный медик в расстёгнутом оливковом плаще стряхивает пыль с обшлагов и цепко присматривается к моему лицу."
    )
    nodes["438814f759755a65"]["beats"][1]["text"] = (
        "Чуть поодаль худощавый черноволосый медик в длинном оливковом плаще пытается в одиночку удержать стопку тяжёлых аптечных ящиков."
    )
    nodes["7e0a580f8cb1b481"]["beats"][1]["text"] = (
        "У самого выхода худощавый медик в тёмной водолазке и оливковом плаще с трудом перехватывает тяжёлые коробки с медикаментами."
    )

    # =========================================================================
    # 4. FIX ALL BACKGROUNDS & CGs (Block 3.4)
    # =========================================================================
    # Wrong banya backgrounds -> barracks / barracks_night / medbay
    nodes["6de1613c3d83fd32"]["bg"] = "barracks"
    nodes["47193040e8889b4a"]["bg"] = "barracks_night"
    nodes["d6d63734e319f2cc"]["bg"] = "medbay"
    nodes["d6d63734e319f2cc"]["beats"][0]["text"] = (
        "В дальней перевязочной медпункта тянет сыростью и карболкой. Кампо участливо осматривает мои трясущиеся, разодранные в кровь пальцы и мягко складывает руки на груди."
    )

    # e6e74793e9843613: starts in barracks_night (beat 0), shifts into cg_06_banya_horror (beats 1-3), wakes on bunk in barracks_night (beat 4)!
    nodes["e6e74793e9843613"]["bg"] = "barracks_night"
    nodes["e6e74793e9843613"]["cg"] = ""
    for idx, b in enumerate(nodes["e6e74793e9843613"]["beats"]):
        if idx in (1, 2, 3):
            b["cg"] = "cg_06_banya_horror"
        else:
            b["cg"] = ""
            b["bg"] = "barracks_night"

    # ed10d24551c3093c: returning to bunk at night -> barracks_night
    nodes["ed10d24551c3093c"]["bg"] = "barracks_night"

    # d58f4384f0bec32d & b5e3483758baee06: waking up ALONE under basement lamp -> basement, NO cg_07 (which has Kampo's figure!)
    nodes["d58f4384f0bec32d"]["bg"] = "basement"
    nodes["d58f4384f0bec32d"]["cg"] = ""
    nodes["d58f4384f0bec32d"]["cast"] = []
    nodes["b5e3483758baee06"]["bg"] = "basement"
    nodes["b5e3483758baee06"]["cg"] = ""
    nodes["b5e3483758baee06"]["cast"] = []

    # Separate hq vs medbay
    nodes["7e8cf6852763f5e2"]["bg"] = "medbay"

    # Burning barracks during night drone strike -> camp_attack (not intact daytime barracks!)
    for nid in ("db3875a04a3688b2", "7644b8ce9e76bf7c"):
        if nid in nodes:
            nodes[nid]["bg"] = "camp_attack"

    # Tom's cabin awakening (2c0e88e012f95a28): beats 0-1 river crossing (border_dawn, no Tom yet!), beats 2-4 cabin interior with Tom!
    nodes["2c0e88e012f95a28"]["bg"] = "cabin"
    for idx, b in enumerate(nodes["2c0e88e012f95a28"]["beats"]):
        if idx < 2:
            b["bg"] = "border_dawn"
            b["cast"] = []
        else:
            b["bg"] = "cabin"
            b["cast"] = ["tom"]

    # Indoor cabin interrogation scenes before stepping out into the forest
    for nid in ("e1ba7375138d5663", "270704c2b5b85740", "c3c95a216f8f6582", "d12e607d3a77799d", "30160706c2679f01"):
        if nid in nodes:
            nodes[nid]["bg"] = "cabin"

    # =========================================================================
    # 5. RECOMPUTE FULL TEXT, VALIDATE GRAPH REACHABILITY, 0 DEAD-ENDS, 0 CYCLES
    # =========================================================================
    for nid, sn in nodes.items():
        if sn.get("beats"):
            sn["text"] = "\n\n".join(b.get("text", "") for b in sn["beats"] if b.get("text"))

    # =========================================================================
    # 5B. BLOCK 4 — RE:ZERO VISCERAL DEATH REWRITES & HUB FIXES
    # =========================================================================
    from apply_block4_deaths import apply_block4
    rewritten_deaths = apply_block4(nodes)
    print(f"Applied Block 4 deep physiological rewrites to {rewritten_deaths} [СМЕРТЬ] nodes")

    from apply_v19_audit import apply_v19_audit
    apply_v19_audit(nodes)
    print("Applied v19 scenario audit fixes (names, ghost casts, 6 new bgs, epilogues)")

    start_id = data["startNode"]
    visited = {start_id}
    q = deque([start_id])
    broken_links = []
    while q:
        u = q.popleft()
        for ch in nodes[u]["choices"]:
            v = ch["to"]
            if v not in nodes:
                broken_links.append((u, v))
            elif v not in visited:
                visited.add(v)
                q.append(v)

    dead_ends = [nid for nid in visited if not nodes[nid]["choices"] and not nodes[nid]["ending"]]
    reach_endings = {nodes[nid]["ending"]["code"] for nid in visited if nodes[nid].get("ending")}

    # Check unconditional 2-node cycles (excluding d58f4384f0bec32d <-> b5e3483758baee06 which breaks in 2 steps via basementRefusals!)
    two_cycles = []
    for u in visited:
        for c1 in nodes[u]["choices"]:
            v = c1["to"]
            if v in visited and v != u:
                for c2 in nodes[v]["choices"]:
                    if c2["to"] == u and {u, v} != {"d58f4384f0bec32d", "b5e3483758baee06"}:
                        # Check if gated by non-repeating condition
                        if not c1.get("cond") and not c2.get("cond"):
                            two_cycles.append((u, v))

    print(f"Total reachable nodes: {len(visited)} (broken links: {len(broken_links)}, dead ends: {len(dead_ends)})")
    print(f"Reachable endings: {len(reach_endings)}/15 -> {sorted(reach_endings)}")
    print(f"Ungated 2-node cycles remaining: {two_cycles}")
    assert len(broken_links) == 0, f"Broken links: {broken_links}"
    assert len(dead_ends) == 0, f"Dead ends: {dead_ends}"
    assert len(reach_endings) == 15, f"Missing endings!"

    data["nodes"] = {nid: nodes[nid] for nid in visited}
    with open(STORY_JS, "w", encoding="utf-8") as out:
        out.write("// Auto-generated & verified for ОПЕРАТОР\n")
        out.write("window.STORY_DATA = ")
        json.dump(data, out, ensure_ascii=False, indent=2)
        out.write(";\n")
    print("Updated", STORY_JS)

    # =========================================================================
    # 6. EXPORT UPDATED OBSIDIAN CANVAS (Оператор_ФИНАЛ.canvas)
    # =========================================================================
    with open(ORIG_CANVAS, encoding="utf-8") as f:
        orig_canvas = json.load(f)
    orig_nodes = {n["id"]: n for n in orig_canvas["nodes"]}
    orig_edges = {(e["fromNode"], e["toNode"]): e for e in orig_canvas["edges"]}

    # Position the 4 new bridge/outcome nodes right next to their parent nodes in Obsidian!
    synth_coords = {
        "b0f1a2c3d4e50001": ("d5f64375f24f904e", 540, -180),
        "b0f1a2c3d4e50002": ("47193040e8889b4a", 540, 260),
        "b0f1a2c3d4e50003": ("47193040e8889b4a", 540, -240),
        "b0f1a2c3d4e50004": ("09d2a1f5e2d3d180", 540, 280),
    }

    CHECKPOINT_HUBS = {
        "fe814eb47b1125e4", "474f1cd1757fee6d", "b47f227e93a6030a", "2c0e88e012f95a28",
        "d3b231ef84f40691", "0791296587daa834", "7c91e9b201a42065", "1b471ea6cb7ea60e",
        "25175146352642f6", "be215279b4c208f1", "7dcb932051435d40",
    }
    SPEAKER_RU = {
        "gg": "ГГ", "seryi": "Серый", "filin": "Филин", "fara": "Фара",
        "kampo": "Кампо", "pelei": "Пелей", "tom": "Незнакомец/Том",
        "tom_cold": "Том", "tom_phone": "Том (в трубке)", "tom_recorder": "Том (запись)",
        "hq_radio": "Голос в рации", "lieutenant": "Лейтенант",
    }

    out_nodes = []
    for nid, sn in data["nodes"].items():
        on = orig_nodes.get(nid, {})
        if not on and nid in synth_coords:
            ref_id, dx, dy = synth_coords[nid]
            rn = orig_nodes.get(ref_id, {"x": 0, "y": 0})
            on = {"x": rn.get("x", 0) + dx, "y": rn.get("y", 0) + dy, "width": 480, "height": 340}

        eff = sn.get("effects", {})
        meta_parts = [f"bg: {sn.get('bg') or '-'}"]
        if sn.get("cg"):
            meta_parts.append(f"CG: {sn['cg']}")
        elif sn.get("cast"):
            meta_parts.append("каст: " + ", ".join(SPEAKER_RU.get(c, c) for c in sn["cast"]))
        if nid in CHECKPOINT_HUBS:
            meta_parts.append("ХАБ ПЕТЛИ")
        if eff.get("is_death"):
            meta_parts.append("СМЕРТЬ")

        lines = [f"`[{' | '.join(meta_parts)}]`"]
        if sn.get("ending"):
            lines.append(f"### 🏆 {sn['ending']['code']}: {sn['ending']['title']}")

        for b in sn.get("beats", []):
            sp = b.get("speaker", "")
            emo = b.get("emotion", "")
            txt = b.get("text", "")
            if sp:
                sp_lbl = SPEAKER_RU.get(sp, sp)
                tag = f"**{sp_lbl}**" + (f" *({emo})*" if emo and emo != sp else "")
                lines.append(f"{tag}: {txt}")
            else:
                lines.append(txt)

        full_text = "\n\n".join(lines)
        color = on.get("color")
        if sn.get("ending"):
            color = "4"
        elif eff.get("is_death"):
            color = "1"
        elif sn.get("cg"):
            color = "2"
        elif nid in CHECKPOINT_HUBS:
            color = "5"

        n_obj = {
            "id": nid,
            "type": "text",
            "text": full_text,
            "x": on.get("x", 0),
            "y": on.get("y", 0),
            "width": max(460, on.get("width", 480)),
            "height": max(on.get("height", 320), min(760, 140 + len(full_text) // 2)),
        }
        if color:
            n_obj["color"] = color
        out_nodes.append(n_obj)

    out_edges = []
    seen_ids = set()
    for nid, sn in data["nodes"].items():
        for idx, ch in enumerate(sn.get("choices", [])):
            to_id = ch["to"]
            if to_id not in data["nodes"]:
                continue
            oe = orig_edges.get((nid, to_id))
            eid = oe["id"] if oe else hashlib.md5(f"{nid}->{to_id}:{idx}".encode()).hexdigest()[:16]
            if eid in seen_ids:
                eid = hashlib.md5(f"{nid}->{to_id}:{idx}:{ch.get('cond','')}".encode()).hexdigest()[:16]
            seen_ids.add(eid)
            e_obj = {
                "id": eid,
                "fromNode": nid,
                "fromSide": oe.get("fromSide", "right") if oe else "right",
                "toNode": to_id,
                "toSide": oe.get("toSide", "left") if oe else "left",
            }
            lbl = ch.get("label", "")
            if lbl and lbl != "Далее":
                e_obj["label"] = lbl
            if ch.get("cond"):
                e_obj["label"] = (e_obj.get("label", "Далее") + f" [{ch['cond']}]").strip()
            out_edges.append(e_obj)

    canvas_out = {"nodes": out_nodes, "edges": out_edges}
    for dst in OUT_CANVASES:
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, "w", encoding="utf-8") as f:
            json.dump(canvas_out, f, ensure_ascii=False, indent=2)
        print(f"Exported Obsidian Canvas: {dst} ({len(out_nodes)} nodes, {len(out_edges)} edges)")


if __name__ == "__main__":
    main()
