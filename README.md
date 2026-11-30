# ОПЕРАТОР // SHIFT

**Психологическая военная хоррор-визуальная новелла для [GitHub Game Off 2026](https://itch.io/jam/game-off-2026) (Тема: `SHIFT`).**  
*A psychological war-horror time-loop visual novel built for **GitHub Game Off 2026** (Theme: `SHIFT`).*

> **18+ Content Warning:** Military psychological horror, violence, trauma, substance dependency, self-harm mechanics within a fictional time-loop narrative.

---

## RU // О проекте и раскрытии темы `SHIFT`

Тема джема **`SHIFT`** («Смена / Сдвиг») вплетена одновременно в сюжет, интерфейс и механики выживания:
1. **Военная смена (`СМЕНА 1, 2, ...`)** — герой заступает в бесконечное дежурство на отрезанном от снабжения участке фронта.
2. **Сдвиг петли через смерть (*Return by Death*)** — каждая гибель (или отчаянный выстрел из верхнего HUD) сбрасывает время к последнему узлу петли, но оставляет фантомную боль последней смерти, счётчик гибелей и накопленный рассудок.
3. **Сдвиг личности и восприятия** — 10 стадий визуальной деградации лица в зеркале (`gg_01` → `gg_10`), активное применение бинтов и препаратов с риском тяжёлой зависимости/ломки, цензурные провалы на глазах окружающих при распаде рассудка и перехват кнопок выбора самим интерфейсом.

### Ключевые особенности
- **214 узлов и 15 открываемых концовок** (`[END_01]`–`[END_15]`), скомпилированных из графа Obsidian Canvas (`tools/compile_canvas.py`).
- **Активное зеркало состояния («Посмотреть на себя»):** отслеживание физических ранений, шкалы рассудка, ПТСР, зависимости и ручное использование снаряжения (`Армейский бинт`, `Успокоительное`, `Обезболивающее`).
- **Аудиовизуальная режиссура смерти и возврата:** многоступенчатое сужение слуха (`Web Audio API` low-pass фильтр), звон контузии, сердцебиение, голосовые реакции агонии и фирменный хоррор-триггер возврата в новую смену.
- **Чистый Vanilla JS / HTML5 / CSS3 движок** без внешних фреймворков — мгновенный запуск в браузере, история реплик (Backlog), настройки громкости/скорости текста и автосохранение в `localStorage`.

### Управление
- `ЛКМ` / `Пробел` / `Enter` — допечатать строку / следующая реплика
- `Колесо мыши вверх` (или кнопка `История`) — открыть историю реплик
- `Esc` — пауза / закрыть открытое окно

---

## EN // Overview & Theme Interpretation (`SHIFT`)

**OPERATOR // SHIFT** is a dark hand-painted gouache visual novel (inspired by *Re:Zero*'s Return by Death and *Tiny Bunny*) written in Russian, built from scratch on a zero-dependency HTML5 + Web Audio engine.

How **`SHIFT`** drives the game:
- **Duty Shift (`СМЕНА`):** Every run is framed as a grueling night shift at a cut-off frontline camp.
- **Timeline Shift:** Dying—or pulling the trigger via the persistent top-left HUD action after your first death—shifts consciousness back to the last loop hub while retaining loop memory, phantom pain from the exact cause of death, and cumulative trauma.
- **Sanity & UI Shift:** Across shifts, the protagonist's mirror reflection decays across **10 portrait stages** (`gg_01` → `gg_10`), active painkillers/sedatives trigger withdrawal, NPC eyes black out below sanity thresholds, and the UI itself hijacks player choices during sanity collapse.

*(English-speaking judges can play using browser auto-translate on Chrome/Edge — all dialogue and choices are clean DOM text!)*

---

## Локальный запуск / Run Locally

```bash
python3 -m http.server 8765
# Open http://127.0.0.1:8765 in any modern browser
```

---

## Лицензии и материалы / Credits & Open Licenses

- **Код движка / Engine Source Code:** MIT License (`LICENSE`).
- **Музыка и базовые сэмплы (Open Licenses / Wikimedia Commons):**
  - *Signal To Noise (nomelody mix)* — Scott Buckley (CC BY 4.0)
  - *Deep (Dark Ambient)* — Alex-Productions (CC BY 3.0)
  - *Lights (Creepy Ambient Suspense)* — Rafael Krux (CC BY 4.0)
  - *Ambient* — Execration (CC BY 3.0)
  - *Heartbeat speedsup* (CC BY 4.0), *Horror swell* (CC BY-SA 4.0), field foley & procedural WebAudio/DSP sound effects.
- **Шрифты / Fonts:** *Rubik Dirt*, *Cormorant Garamond*, *PT Serif* (SIL Open Font License).
