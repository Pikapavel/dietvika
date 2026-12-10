import { useState } from "react";
import { ExampleDay, HandsGrid, PLATE_TEXT, Plate } from "../components/Method";
import { EMOJI } from "./Today";

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  // Тарелка — первой: это суть, а порции руками — инструмент к ней (Вика, 19.10)
  const slides = [
    <div className="slide" key="0">
      <div className="eyebrow">1 из 4</div>
      <h1>Тарелка на день</h1>
      <p>Рекомендации разных стран различаются в деталях, но суть одна: питание должно быть сбалансированным и разнообразным.</p>
      <div className="card"><Plate /></div>
      <p>{PLATE_TEXT}</p>
      <p className="muted">Масло, сахар и соль — про них есть короткие советы в разделе «Порции».</p>
    </div>,
    <div className="slide" key="1">
      <div className="eyebrow">2 из 4</div>
      <h1>Твоя рука — ориентир для порций</h1>
      <p className="muted">Необязательно каждый раз взвешивать еду. Ладонь, кулак, горсть и палец помогают приблизительно оценивать количество продуктов прямо в тарелке.</p>
      <HandsGrid short />
      <p className="muted small">Размеры порций приблизительны и зависят от продукта. Бобовые считаем за неделю. Молочные меряем стаканом.</p>
    </div>,
    <div className="slide" key="2">
      <div className="eyebrow">3 из 4</div>
      <h1>Пример дня</h1>
      <p className="muted">Каждый приём пищи закрывает несколько групп. Так набираются все кольца.</p>
      <div className="card"><ExampleDay /></div>
    </div>,
    <div className="slide" key="3">
      <div className="eyebrow">4 из 4</div>
      <h1>Как отмечать</h1>
      <div className="gr demo-tile" aria-hidden="true">
        <span className="gemoji">{EMOJI.prot}</span>
        <div className="gmain"><div className="tname"><span>Белок</span><span className="info">i</span></div></div>
        <button className="pmb" tabIndex={-1}>−</button>
        <b className="gcount">3<span className="muted">/5</span></b>
        <button className="pmb plus" tabIndex={-1} style={{ background: "var(--prot)" }}>+</button>
        <div className="bar"><i style={{ width: "60%", background: "var(--prot)" }} /></div>
      </div>
      <ul className="stack" style={{ paddingLeft: 18, margin: 0, gap: 8 }}>
        <li>«+» и «−» добавляют или убирают одну порцию.</li>
        <li>Нажми на название группы: там найдёшь, какие продукты входят в группу и как считать порцию.</li>
        <li>Бобовые отслеживаются отдельно и засчитываются в норму белка. Ориентир — 4 порции в неделю. Чтобы скрыть группу, смахни её влево и нажми «Скрыть бобовые».</li>
        <li>Можно отметить за вчера. В приложении есть переключатель «Вчера / Сегодня».</li>
      </ul>
    </div>,
  ];
  const last = i === slides.length - 1;
  return (
    <div className="onb">
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button className="link" onClick={onDone}>Пропустить</button>
      </div>
      {slides[i]}
      <div className="dots" aria-hidden="true">{slides.map((_, k) => <i key={k} className={k === i ? "on" : undefined} />)}</div>
      <div className="row-btns">
        {i > 0 && <button className="btn secondary" onClick={() => setI(i - 1)}>Назад</button>}
        <button className="btn" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? "Начать" : "Далее"}</button>
      </div>
    </div>
  );
}
