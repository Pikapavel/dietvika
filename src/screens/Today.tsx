import { useMemo, useRef, useState } from "react";
import foodsData from "../data/foods.json";
import { cheatFor } from "../data/cheatsheet";
import { addDays, longDate, today as todayIso, type ISODate } from "../dates";
import { legInProt, sumDay, sumWeek, type Entry, type LogGroup } from "../log";
import { legWeekGoal, planGoals, waterGoal, type Plan } from "../plan";
import type { AppData } from "../store";
import { HandIcon } from "../components/HandIcon";
import { InstallHint } from "../components/InstallHint";
import { RingRow } from "../components/Rings";
import { Sheet } from "../components/Sheet";
import { useToast } from "../components/Toast";
import { BangButton, SugarSheet } from "../components/SugarSheet";
import { ReminderSheet } from "../components/ReminderSheet";
import { savedReminder } from "../reminder";
import {
  DAILY_IDS, FAT, FREE, GLASS, SUGAR, VEG_NOTE, vegProteinOrder, GROUPS, GROUP_IDS, PICKER, WATER, fmt, fromDisplay, nudgeText, plural,
  portions, portionsAcc, portionExample, portionTitle, toDisplay, type DailyId, type GroupId,
} from "../units";

interface Food { g: GroupId | "free"; name: string; hand: string; q: number; grams?: string; note?: string }
const FOODS = foodsData as Food[];

type Open = GroupId | "water" | "free" | "fat" | "sugar" | "reminder" | null;

export function Today({ data, plan }: { data: AppData; plan: Plan }) {
  const now = todayIso();
  const [date, setDate] = useState<ISODate>(now);
  const [open, setOpen] = useState<Open>(null);
  const [legActions, setLegActions] = useState(false);
  const legTouch = useRef<{ id: number; x: number; y: number } | null>(null);
  // ссылка «Напомнить вечером» внутри «Что доесть» — пока напоминание не добавляли
  const [reminder, setReminder] = useState(savedReminder);
  const isToday = date === now;
  const goals = planGoals(plan);
  const wGoal = waterGoal(plan);
  const { log } = data;

  const eaten = useMemo(() => {
    const r = {} as Record<GroupId, number>;
    for (const g of GROUP_IDS) r[g] = sumDay(log, date, g);
    return r;
  }, [log, date]);
  const progress = useMemo(() => {
    const r = {} as Record<DailyId, number>;
    for (const g of DAILY_IDS) r[g] = goals[g] > 0 ? eaten[g] / goals[g] : 1;
    return r;
  }, [eaten, goals]);
  const closed = DAILY_IDS.filter((g) => progress[g] >= 1 - 1e-9).length;
  // бобовые — счётчик за неделю (пн–вс) выбранного дня
  const legWeek = sumWeek(log, date, "leg");
  const legGoal = legWeekGoal(plan);

  // «Что доесть»: дневная группа дальше всех от цели; если день закрыт — бобовые до цели недели
  const behind = DAILY_IDS.filter((g) => progress[g] < 1 - 1e-9).sort((a, b) => progress[a] - progress[b])[0];
  const legLeft = legGoal - legWeek;

  const water = sumDay(log, date, "water");
  // свободный приём пищи — счётчик за выбранный день, без цели и лимита
  const free = sumDay(log, date, "free");
  // масла и жиры — тоже без цели (Вика, 31.10)
  const fat = sumDay(log, date, "fat");

  return (
    <>
      <header className="top">
        <div>
          <div className="eyebrow">{longDate(date)}</div>
          <h1>{isToday ? "Сегодня" : "Вчера"}</h1>
        </div>
        <div className="seg" role="group" aria-label="Какой день заполняем">
          <button aria-pressed={!isToday} onClick={() => setDate(addDays(now, -1))}>Вчера</button>
          <button aria-pressed={isToday} onClick={() => setDate(now)}>Сегодня</button>
        </div>
      </header>

      <section className="stack">
        <InstallHint plan={plan} />
        {!isToday && <div className="banner">Заполняешь вчерашний день: все отметки попадут во вчера.</div>}

        <div className="ring-card">
          <div className="head"><span>Закрыто колец</span><span>{closed} из {DAILY_IDS.length}</span></div>
          <RingRow items={DAILY_IDS.map((g) => ({
            id: g, value: fmt(toDisplay(g, eaten[g])), goal: fmt(toDisplay(g, goals[g])), pct: progress[g],
          }))} />
        </div>

        {isToday && (() => {
          // «Напомнить вечером» — в том же поле, что и «Что доесть»: это одно действие (Вика, 19.10)
          const remind = !reminder && (
            <button className="link small remind-in" onClick={() => setOpen("reminder")}>Напомнить вечером, что доесть</button>
          );
          return behind ? (
            <div className="nudge" role="status">
              <span className="dot" style={{ background: `var(--${behind})` }} />
              <div><strong>Что доесть.</strong> {nudgeText(behind, goals[behind] - eaten[behind], !!plan.veg)}{remind}</div>
            </div>
          ) : !data.legumesHidden && legLeft > 1e-9 ? (
            <div className="nudge" role="status">
              <span className="dot" style={{ background: "var(--leg)" }} />
              <div><strong>Кольца дня закрыты.</strong> {nudgeText("leg", legLeft)}{remind}</div>
            </div>
          ) : (
            <div className="nudge" role="status"><span className="dot" style={{ background: "var(--ok)" }} /><div>Все кольца закрыты. Отличный день!</div></div>
          );
        })()}

        <p className="muted small">Плюс и минус отмечают одну порцию. Нажми на название группы — там шпаргалка по порциям и продуктам, которые попадают в эту группу.</p>

        <div className="rows">
          {GROUP_IDS.map((g) => {
            if (g === "leg") return data.legumesHidden ? null : (
              <div key={g} className="leg-swipe"
                onTouchStart={(e) => {
                  const touch = e.touches[0];
                  legTouch.current = e.touches.length === 1 ? { id: touch.identifier, x: touch.clientX, y: touch.clientY } : null;
                }}
                onTouchCancel={() => { legTouch.current = null; }}
                onTouchEnd={(e) => {
                  const start = legTouch.current;
                  legTouch.current = null;
                  if (!start) return;
                  const touch = Array.from(e.changedTouches).find((t) => t.identifier === start.id);
                  if (!touch) return;
                  const dx = touch.clientX - start.x;
                  if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.5 * Math.abs(touch.clientY - start.y)) setLegActions(dx < 0);
                }}>
              <Tile id={g} name={GROUPS[g].name} color="var(--leg)" emoji={EMOJI[g]}
                value={fmt(legWeek)} goal={legGoal ? `/${legGoal}` : ""} pct={legGoal ? legWeek / legGoal : undefined}
                sub="за неделю"
                label={legGoal && legWeek >= legGoal ? "цель недели есть" : legGoal ? `ещё ${fmt(legGoal - legWeek)} за неделю` : "за неделю"}
                canMinus={eaten[g] > 0}
                onOpen={() => { setLegActions(false); setOpen(g); }}
                onPlus={() => data.add(date, g, "Порция", fromDisplay(g, 1))}
                onMinus={() => data.minus(date, g, fromDisplay(g, 1))}
                unitName="порция"
              />
              {legActions && <button className="btn secondary block" onClick={() => {
                setLegActions(false);
                data.setLegumesHidden(true);
              }}>Скрыть бобовые</button>}
              </div>
            );
            const n = toDisplay(g, eaten[g]);
            const goal = toDisplay(g, goals[g]);
            const done = eaten[g] >= goals[g] - 1e-9;
            return (
              <Tile key={g} id={g} name={GROUPS[g].name} color={`var(--${g})`} emoji={groupEmoji(g, !!plan.veg)}
                value={fmt(n)} goal={`/${fmt(goal)}`} pct={goal ? n / goal : 0}
                label={done ? "кольцо закрыто" : `ещё ${fmt(goal - n)}`}
                canMinus={eaten[g] > 0}
                onOpen={() => setOpen(g)}
                onPlus={() => data.add(date, g, "Порция", fromDisplay(g, 1))}
                onMinus={() => data.minus(date, g, fromDisplay(g, 1))}
                unitName="порция"
              />
            );
          })}
          <Tile id="water" name={WATER.name} color="var(--water)" emoji="💧"
            value={String(water)} goal={`/${wGoal}`} pct={water / wGoal}
            sub={`${litres(water)} л / ${litres(wGoal)} л`}
            label={water >= wGoal ? "норма воды есть" : `ещё ${wGoal - water} ${plural(wGoal - water, GLASS)}`}
            canMinus={water > 0}
            onOpen={() => setOpen("water")}
            onPlus={() => data.add(date, "water", "Стакан воды", 1)}
            onMinus={() => data.minus(date, "water", 1)}
            unitName="стакан воды"
          />
          <Tile id="free" name={FREE.name} color="var(--free)" emoji="🍰"
            value={String(free)} goal="" sub={isToday ? "сегодня" : "вчера"}
            canMinus={free > 0}
            onOpen={() => setOpen("free")}
            onPlus={() => data.add(date, "free", FREE.name, 1)}
            onMinus={() => data.minus(date, "free", 1)}
            unitName="отметка"
          />
          <Tile id="fat" name={FAT.name} color="var(--fat)" emoji="🫒"
            value={fmt(fat)} goal="" sub={isToday ? "сегодня" : "вчера"}
            canMinus={fat > 0}
            onOpen={() => setOpen("fat")}
            onPlus={() => data.add(date, "fat", "Порция", 1)}
            onMinus={() => data.minus(date, "fat", 1)}
            unitName="порция"
          />
        </div>
        {data.legumesHidden && <button className="link leg-restore" onClick={() => data.setLegumesHidden(false)}>Вернуть бобовые в трекер</button>}
        <div className="sugar-line">
          <span>{SUGAR.line}</span>
          <BangButton onClick={() => setOpen("sugar")} label="Сахар: подробнее" />
        </div>
      </section>

      {open === "reminder" && <ReminderSheet onClose={() => setOpen(null)} onAdded={setReminder} />}
      {open && open !== "water" && open !== "free" && open !== "fat" && open !== "sugar" && open !== "reminder" && (
        <GroupSheet g={open} date={date} isToday={isToday} data={data} goal={open === "leg" ? legGoal : goals[open]} veg={!!plan.veg} onClose={() => setOpen(null)} />
      )}
      {open === "water" && <WaterSheet date={date} isToday={isToday} data={data} goal={wGoal} onClose={() => setOpen(null)} />}
      {open === "free" && (
        <FreeSheet date={date} isToday={isToday} data={data} count={free} onClose={() => setOpen(null)} onSugar={() => setOpen("sugar")} />
      )}
      {open === "fat" && <FatSheet date={date} isToday={isToday} data={data} count={fat} onClose={() => setOpen(null)} />}
      {open === "sugar" && <SugarSheet onClose={() => setOpen(null)} />}
    </>
  );
}

/** Строка группы (как у Арнольда): эмодзи, название (i) | − счётчик + ; ниже — тонкая полоска */
function Tile(p: {
  id: string; name: string; color: string; emoji: string; value: string; goal: string; pct?: number;
  /** подпись под названием (вода: литры; свободный приём: «сегодня») */
  sub?: string;
  /** текст для скринридера: «ещё 2», «кольцо закрыто» */
  label?: string;
  canMinus: boolean; unitName: string;
  onOpen: () => void; onPlus: () => void; onMinus: () => void;
}) {
  const width = Math.max(0, Math.min(1, p.pct ?? 0)) * 100;
  return (
    <div className="gr" data-tile={p.id}>
      <span className="gemoji" onClick={p.onOpen} aria-hidden="true">{p.emoji}</span>
      <div className="gmain">
        <button className="tname" onClick={p.onOpen} aria-haspopup="dialog">
          <span>{p.name}</span><span className="info" aria-hidden="true">i</span>
          <span className="sr-only">: подсказки и продукты</span>
        </button>
        {p.sub && <small>{p.sub}</small>}
      </div>
      <button className="pmb" onClick={p.onMinus} disabled={!p.canMinus} aria-label={`Минус: ${p.unitName}, ${p.name}`}>−</button>
      <b className="gcount" aria-label={`${p.name}: ${p.value}${p.goal ? ` из ${p.goal.slice(1)}` : ""}${p.label ? `, ${p.label}` : ""}`}>
        {p.value}<span className="muted">{p.goal}</span>
      </b>
      <button className="pmb plus" onClick={p.onPlus} aria-label={`Плюс: ${p.unitName}, ${p.name}`} style={{ background: p.color }}>+</button>
      {p.pct !== undefined && <div className="bar" aria-hidden="true"><i style={{ width: `${width}%`, background: p.color }} /></div>}
    </div>
  );
}

export const EMOJI: Record<GroupId, string> = { fv: "🥦", leg: "🫘", grain: "🍞", prot: "🍗", dairy: "🥛" };
export function groupEmoji(g: GroupId, veg: boolean): string {
  return g === "prot" && veg ? "🥚" : EMOJI[g];
}
/** Объём воды и напитков в литрах */
function litres(glasses: number): string {
  return (glasses * WATER.ml / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

function SheetHead({ eyebrow, title, color, onClose }: { eyebrow: string; title: string; color: string; onClose: () => void }) {
  return (
    <div className="ghead">
      <div><div className="eyebrow">{eyebrow}</div><h2 style={{ color }}>{title}</h2></div>
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
    </div>
  );
}

function Marks({ title, items, label, onRemove }: {
  title: string; items: { e: Entry; i: number; d: ISODate }[]; label: (e: Entry, d: ISODate) => string;
  onRemove: (d: ISODate, i: number) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="card marks">
      <div className="eyebrow">{title}</div>
      {items.map(({ e, i, d }) => (
        <div className="mrow" key={`${d}-${i}-${e.t}`}>
          <span>{label(e, d)}</span>
          <button className="link" onClick={() => onRemove(d, i)} aria-label={`Убрать: ${label(e, d)}`}>убрать</button>
        </div>
      ))}
    </div>
  );
}

function entriesOf(data: AppData, d: ISODate, g: LogGroup) {
  return (data.log[d] ?? []).map((e, i) => ({ e, i, d })).filter((x) => x.e.g === g);
}

export function GroupSheet({ g, date, isToday, data, goal, veg, onClose }: {
  g: GroupId; date: ISODate; isToday: boolean; data: AppData; goal: number; veg: boolean; onClose: () => void;
}) {
  const [sel, setSel] = useState(1);
  const toast = useToast();
  const color = `var(--${g})`;
  // бобовые: в заголовке — сумма за неделю и цель недели
  const n = g === "leg" ? sumWeek(data.log, date, g) : sumDay(data.log, date, g);
  const groupFoods = FOODS.filter((f) => f.g === g);
  const foods = veg && g === "prot" ? vegProteinOrder(groupFoods) : groupFoods;
  const add = (name: string, usda: number) => {
    data.add(date, g, name, usda);
    toast(g === "leg" ? `Бобовые: +${portions(toDisplay(g, usda))}, засчитано и в белок` : `${name}: +${portions(toDisplay(g, usda))}`);
  };
  const fromLeg = g === "prot" ? legInProt(data.log, date) : 0;
  return (
    <Sheet label={GROUPS[g].name} onClose={onClose}>
      <SheetHead eyebrow={`${g === "leg" ? "За неделю" : isToday ? "Сегодня" : "Вчера"} ${fmt(toDisplay(g, n))} из ${fmt(toDisplay(g, goal))}`}
        title={GROUPS[g].name} color={color} onClose={onClose} />
      {/* Шпаргалка по макету Вики 24.10: крупная рука, «Порция: …», пример; польза — внизу */}
      <div className="ghero" style={{ ["--gc" as string]: color }}>
        <HandIcon shape={GROUPS[g].shape} color={color} size={132} />
      </div>
      <div>
        <h3 className="gportion">{portionTitle(g)}</h3>
        {/* Подпись «Примерная порция:» — по макету Вики из «Шпаргалки по порциям» (20.11) */}
        <p className="gexample"><strong>Примерная порция: </strong>{portionExample(g)}</p>
      </div>
      <div>
        <div className="eyebrow" style={{ marginBottom: 6 }} id={`pick-${g}`}>Сколько</div>
        <div className="picker" role="group" aria-labelledby={`pick-${g}`}>
          {PICKER.map((v) => (
            <button key={v} aria-pressed={v === sel} onClick={() => setSel(v)} style={v === sel ? { background: color } : undefined}>{fmt(v)}</button>
          ))}
        </div>
      </div>
      <button className="btn block" style={{ background: color, color: "var(--on-color)" }} onClick={() => add("Порция", fromDisplay(g, sel))}>
        Отметить {portionsAcc(sel)}
      </button>
      {/* Блок «Отмечено сегодня» убран (Вика 20.11): счёт уже наверху («Сегодня N из M»); отмена — минусом на главном экране */}
      {fromLeg > 0 && <p className="muted small">Из бобовых: {portions(fromLeg)} — засчитано в белок автоматически.</p>}
      {g === "leg" && <p className="muted small">Каждая порция бобовых засчитывается и в белок за этот день.</p>}
      {g === "leg" && !data.legumesHidden && <button className="link" onClick={() => {
        data.setLegumesHidden(true);
        onClose();
      }}>Скрыть бобовые из трекера</button>}
      {/* Списки продуктов по макету Вики 25.10: подзаголовки, простой список, мера справа */}
      {(cheatFor(g, veg) ?? [{ title: "Продукты", items: foods.map((f) => [f.name, foodMeasure(g, f)] as [string, string]) }]).map((sec) => (
        <div key={sec.title}>
          <h3 className="plist-h">{sec.title}</h3>
          <ul className="plist">
            {sec.items.map(([name, m]) => <li key={name}><span>{name}</span>{m && <small>{m}</small>}</li>)}
          </ul>
        </div>
      ))}
      {/* «Полезно знать» — заголовок и список с точками (макет Вики 02.11), во всех группах одинаково */}
      {GROUPS[g].benefits && (
        <div className="card ginfo">
          <div className="ginfo-h">Полезно знать</div>
          <ul>
            {GROUPS[g].benefits.map((b) => <li key={b}>{b}</li>)}
            {veg && g === "prot" && <li><strong>Вегетарианский план.</strong> {VEG_NOTE}</li>}
          </ul>
        </div>
      )}
    </Sheet>
  );
}

/** Мера продукта из справочника: «1 ломтик · ≈ 30 г», и сколько порций, если не одна */
function foodMeasure(g: GroupId, f: Food): string {
  const grams = f.grams ? ` · ${f.grams.startsWith("≈") ? "" : "≈ "}${f.grams}` : "";
  const count = toDisplay(g, f.q) !== 1 ? ` = ${portions(toDisplay(g, f.q))}` : "";
  return `${f.hand}${grams}${count}`;
}

function WaterSheet({ date, isToday, data, goal, onClose }: { date: ISODate; isToday: boolean; data: AppData; goal: number; onClose: () => void }) {
  const n = sumDay(data.log, date, "water");
  return (
    <Sheet label="Вода и напитки" onClose={onClose}>
      <SheetHead eyebrow={`${isToday ? "Сегодня" : "Вчера"} ${n} из ${goal}`} title="Вода и напитки" color="var(--water)" onClose={onClose} />
      <div className="ghero"><HandIcon shape={WATER.shape} color="var(--water)" size={96} /></div>
      <div>
        <h3 className="gportion">Порция: 1 стакан ({WATER.ml} мл)</h3>
        <p className="gexample">1 отметка — стакан воды или другого несладкого напитка.</p>
      </div>
      <div className="row-btns">
        {[1, 2].map((k) => (
          <button key={k} className="btn" style={{ background: "var(--water)", color: "var(--on-color)" }}
            onClick={() => data.add(date, "water", k === 1 ? "Стакан воды" : "2 стакана воды", k)}>
            + {k} {plural(k, GLASS)}
          </button>
        ))}
      </div>
      <div>
        <h3 className="plist-h">Считаем</h3>
        <ul className="plist">
          <li><span>Обычная, минеральная и газированная вода</span></li>
          <li><span>Чай, травяной чай и кофе</span><small>Без сахара</small></li>
          <li><span>Чай или кофе с молоком</span><small>Немного молока</small></li>
          <li><span>Латте, капучино</span><small>Если молока много, отметь ещё ½ порции молочных</small></li>
        </ul>
      </div>
      <div>
        <h3 className="plist-h">Не считаем в воду</h3>
        <ul className="plist">
          <li><span>Сладкие напитки</span><small>Сладкая газировка, чай и кофе с сахаром, энергетики</small></li>
          <li><span>Сок и смузи</span><small>Отмечай в группе «Фрукты и овощи»</small></li>
        </ul>
      </div>
      <div className="card ginfo">
        <h3 className="ginfo-h">Полезно знать</h3>
        <ul>
          <li>{WATER.guidance} Потребность также может увеличиться при болезни, беременности и кормлении.</li>
          <li>Чай и кофе без сахара тоже учитываются в общем объёме жидкости.</li>
          <li>По данным EFSA, для здоровых взрослых — до 400 мг кофеина в день и до 200 мг за раз. При беременности и кормлении — до 200 мг в день из всех источников.</li>
          <li>Если кофеин мешает спать, попробуй пить напитки с кофеином раньше.</li>
        </ul>
        <p className="small muted">Источники: <a href="https://www.efsa.europa.eu/en/topics/topic/caffeine" target="_blank" rel="noopener noreferrer">EFSA</a>, <a href="https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/" target="_blank" rel="noopener noreferrer">NHS</a>.</p>
      </div>
    </Sheet>
  );
}

/** «Масла и жиры»: кончик большого пальца, без цели; норма 2–3 порции — советом */
function FatSheet({ date, isToday, data, count, onClose }: {
  date: ISODate; isToday: boolean; data: AppData; count: number; onClose: () => void;
}) {
  const [sel, setSel] = useState(1);
  return (
    <Sheet label={FAT.name} onClose={onClose}>
      <SheetHead eyebrow={`${isToday ? "Сегодня" : "Вчера"}: ${fmt(count)}`} title={FAT.name} color="var(--fat)" onClose={onClose} />
      <div className="ghero" style={{ ["--gc" as string]: "var(--fat)" }}>
        <HandIcon shape={FAT.shape} color="var(--fat)" size={132} />
      </div>
      <div>
        <h3 className="gportion">{FAT.title}</h3>
        {/* Подписи «Примерная порция» и «Дневная норма» — по макету Вики из «Шпаргалки по порциям» (20.11) */}
        <p className="gexample"><strong>Примерная порция: </strong>{FAT.example}</p>
        <p className="gexample" style={{ marginTop: 4 }}><strong>Дневная норма: </strong>{FAT.dayNorm}</p>
      </div>
      <div>
        <div className="eyebrow" style={{ marginBottom: 6 }} id="pick-fat">Сколько</div>
        <div className="picker" role="group" aria-labelledby="pick-fat">
          {PICKER.map((v) => (
            <button key={v} aria-pressed={v === sel} onClick={() => setSel(v)} style={v === sel ? { background: "var(--fat)" } : undefined}>{fmt(v)}</button>
          ))}
        </div>
      </div>
      <button className="btn block" style={{ background: "var(--fat)", color: "var(--on-color)" }} onClick={() => data.add(date, "fat", "Порция", sel)}>
        Отметить {portionsAcc(sel)}
      </button>
      {/* Блок «Отмечено сегодня» убран, как в листах групп (Вика 20.11) */}
      {FAT.list.map((sec) => (
        <div key={sec.title}>
          <h3 className="plist-h">{sec.title}</h3>
          <ul className="plist">
            {sec.items.map(([name, m]) => <li key={name}><span>{name}</span>{m && <small>{m}</small>}</li>)}
          </ul>
        </div>
      ))}
      <div className="card ginfo">
        <div className="ginfo-h">Полезно знать</div>
        <p>{FAT.norm}</p>
      </div>
    </Sheet>
  );
}

function FreeSheet({ date, isToday, data, count, onClose, onSugar }: {
  date: ISODate; isToday: boolean; data: AppData; count: number; onClose: () => void; onSugar: () => void;
}) {
  const toast = useToast();
  const items = entriesOf(data, date, "free");
  return (
    <Sheet label={FREE.name} onClose={onClose}>
      <SheetHead eyebrow={`${isToday ? "Сегодня" : "Вчера"}: ${count}`} title={FREE.name} color="var(--free)" onClose={onClose} />
      <div className="hint">
        <HandIcon shape="star" color="var(--free)" />
        <div>
          <strong>{FREE.hint}</strong>
          <p className="muted" style={{ marginTop: 4 }}>{FREE.why}</p>
        </div>
      </div>
      <div>
        <h3 className="list-h">Что сюда относится</h3>
        {FREE.kinds.map((k) => (
          <div className="food" key={k}>
            <span>{k}</span>
            <button className="add" style={{ background: "var(--free)" }} aria-label={`Отметить: ${k}`}
              onClick={() => { data.add(date, "free", k, 1); toast("Отмечено: свободный приём пищи"); }}>+1</button>
          </div>
        ))}
      </div>
      <div className="sugar-line">
        <span>{SUGAR.line}</span>
        <BangButton onClick={onSugar} label="Сахар: подробнее" />
      </div>
      <Marks title={isToday ? "Отмечено сегодня" : "Отмечено вчера"} items={items} label={(e) => e.f} onRemove={data.removeAt} />
    </Sheet>
  );
}
