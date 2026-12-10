import { PasteLink } from "../components/PasteLink";
import { Rings } from "../components/Rings";
import { go } from "../store";

export function Welcome({ onDemo }: { onDemo: () => void }) {
  const p = { fv: 0.8, grain: 0.9, prot: 0.55, dairy: 0.75 };
  return (
    <div className="welcome">
      <Rings progress={p} size={96} label="DietVika" />
      <div className="stack" style={{ gap: 8 }}>
        <h1>DietVika</h1>
        <p>Отмечай порции методом рук: фрукты и овощи, бобовые, зерновые, белок и молочное. Без калорий и весов.</p>
      </div>
      <div className="card">
        <strong>Есть ссылка от специалиста?</strong>
        <p className="muted">Если специалист уже составил для тебя план, скопируй ссылку из сообщения и вставь её сюда — так рацион сразу загрузится в приложение.</p>
        <PasteLink />
        <p className="muted small">Все отметки хранятся только на твоём телефоне. Сервера нет.</p>
      </div>
      <button className="btn block" onClick={() => go("#/calc")}>Подобрать план самому</button>
      <button className="btn secondary block" onClick={onDemo}>Посмотреть демо</button>
      <p className="muted small" style={{ textAlign: "center" }}>Для специалиста: <a href="#/vika">собрать ссылку для клиента</a></p>
    </div>
  );
}
