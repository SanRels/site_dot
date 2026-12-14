"use client";
import { useState } from "react";
import { Axis, fileCases, flexGeometry, markerRule } from "./web-model";
import css from "./web-bridge.module.css";

function FlexCase() {
  const [axis, setAxis] = useState<Axis>("row");
  const [compact, setCompact] = useState(false);
  const [end, setEnd] = useState(false);
  const box = flexGeometry(axis, compact);
  const direction = axis === "row" ? "слева направо" : "сверху вниз";
  const cross = axis === "row" ? "сверху вниз" : "слева направо";
  return (
    <>
      <p>
        Перед тобой три элемента по 34 пикселя. Сначала предскажи, где окажется
        третий, если главная ось станет короче. Затем сузь контейнер.
      </p>
      <div
        className={css.choices}
        role="group"
        aria-label="Расположение элементов"
      >
        <button
          type="button"
          aria-pressed={axis === "row"}
          onClick={() => setAxis("row")}
        >
          В строку
        </button>
        <button
          type="button"
          aria-pressed={axis === "column"}
          onClick={() => setAxis("column")}
        >
          В столбец
        </button>
        <button
          type="button"
          aria-pressed={compact}
          onClick={() => setCompact(!compact)}
        >
          Укоротить ось
        </button>
        <button type="button" aria-pressed={end} onClick={() => setEnd(!end)}>
          Прижать к концу
        </button>
      </div>
      <div className={css.board}>
        <div className={css.slate}>
          <div
            className={css.flexDemo}
            aria-label="Реальная раскладка Flexbox"
            role="group"
            style={{
              width: box.width,
              height: box.height,
              gap: box.gap,
              flexDirection: axis,
              justifyContent: end ? "flex-end" : "flex-start",
            }}
          >
            {[1, 2, 3].map((n) => (
              <span key={n} style={{ width: box.tile, height: box.tile }}>
                {n}
              </span>
            ))}
          </div>
        </div>
        <div className={css.detail}>
          <code>
            display: flex;
            <br />
            flex-direction: {axis};<br />
            flex-wrap: wrap;
            <br />
            gap: {box.gap}px;
            <br />
            justify-content: {end ? "flex-end" : "flex-start"};
          </code>
        </div>
      </div>
      <p role="status">
        Главная ось направлена {direction}, поперечная — {cross}. Доступно{" "}
        {box.length} px.{" "}
        {box.lines === 1
          ? "Все три элемента помещаются без переноса."
          : axis === "row"
            ? "Третий элемент перешёл на вторую строку."
            : "Третий элемент перешёл во второй столбец."}
      </p>
      <p>
        Как проверить: три элемента и два промежутка занимают 3 × 34 + 2 × 8 =
        118 px. Сжатие отключено. При 98 px третьему не хватает места, а{" "}
        <code>flex-wrap: wrap</code> разрешает перенос.{" "}
        <code>justify-content</code> распределяет свободное пространство вдоль
        главной оси в каждой строке или колонке отдельно.
      </p>
      <p>
        В примере ниже поищи два уровня: Grid раскладывает сами блоки, Flexbox
        помогает выстроить элементы внутри блока или пункты меню. Для
        выравнивания поперёк главной оси попробуй{" "}
        <code>align-items: center</code> на контейнере с элементами разной
        высоты.
      </p>
    </>
  );
}

function SassCase() {
  const [withParent, setParent] = useState(true);
  return (
    <>
      <p>
        Компилятор переводит SCSS в CSS. Какой селектор попадёт в итоговый файл,
        если убрать символ родителя <code>&amp;</code>? Переключи правило и
        сравни рамку.
      </p>
      <div className={css.choices} role="group" aria-label="Вложенность SCSS">
        <button
          type="button"
          aria-pressed={withParent}
          onClick={() => setParent(true)}
        >
          С символом &amp;
        </button>
        <button
          type="button"
          aria-pressed={!withParent}
          onClick={() => setParent(false)}
        >
          Без символа &amp;
        </button>
      </div>
      <div className={css.flow}>
        <div>
          <strong>SCSS</strong>
          <code>
            {".ticket {\n  " +
              (withParent ? "&" : "") +
              "--closed {\n    border-color: slategray;\n  }\n}"}
          </code>
        </div>
        <div>
          <strong>CSS</strong>
          <code>
            {markerRule(withParent) + " {\n  border-color: slategray;\n}"}
          </code>
        </div>
      </div>
      <div className={css.ticket} data-match={String(withParent)}>
        Заявка закрыта · <code>class=&quot;ticket ticket--closed&quot;</code>
      </div>
      <p role="status">
        {withParent
          ? "Совпадение: & подставляет .ticket без пробела. Серую рамку получает сама карточка."
          : "Совпадения нет: пробел означает поиск потомка с именем тега --closed. Класс на самой карточке не подходит, осталась исходная бирюзовая рамка."}
      </p>
      <p>
        Это два заранее проверенных результата, не компилятор в браузере. Ниже в
        полном примере то же правило применяется к одной стороне рамки через
        миксин.
      </p>
      <details className={css.install}>
        <summary>Как впервые собрать файл на Linux</summary>
        <ol>
          <li>
            Открой терминал в новой пустой папке вне Dev Academy. Сохрани полный
            пример ниже в <code>ticket.scss</code>. Проверь{" "}
            <code>sass --version</code>. Если видишь номер версии, перейди сразу
            к сборке командой <code>sass ticket.scss ticket.css</code>.
          </li>
          <li>
            Если команда не найдена, проверь <code>npm --version</code>. При
            установленном npm в этой отдельной папке выполни команды по одной.
            Первые две создадут описание учебного проекта и установят компилятор
            только в него. Загрузка пакета требует интернета.
          </li>
        </ol>
        <pre>
          <code>
            {
              "npm init -y\nnpm install --save-dev sass@1.109.0\n./node_modules/.bin/sass --version\n./node_modules/.bin/sass ticket.scss ticket.css"
            }
          </code>
        </pre>
        <p>
          При повторной сборке нужна только последняя команда. Она перезапишет{" "}
          <code>ticket.css</code>, поэтому не указывай имя файла с собственными
          стилями. Если компилятор не находит исходник, проверь текущую папку
          командой <code>pwd</code>, затем имя через <code>ls</code>. При ошибке
          синтаксиса найди строку из сообщения и проверь скобки и точку с
          запятой перед ней.
        </p>
        <p>
          Открой готовый CSS и найди <code>.ticket__title</code> и{" "}
          <code>.ticket--closed</code>. Подключай к странице именно CSS. Если
          npm нет, смотри{" "}
          <a
            href="https://sass-lang.com/install/"
            target="_blank"
            rel="noopener noreferrer"
          >
            официальные способы установки Sass
          </a>
          . Для самой демонстрации ничего устанавливать не нужно.
        </p>
      </details>
    </>
  );
}

function PagesCase() {
  const [selected, choose] = useState(1);
  const [reveal, toggle] = useState(false);
  const entry = fileCases[selected];
  return (
    <>
      <p>
        В учебной копии один файл <code>script.js</code> загрузился на всех
        шести страницах. Только биография и расписание содержат пару элементов{" "}
        <code>#toggle</code> и <code>#info</code>. Предскажи, что произойдёт при
        переходе в галерею.
      </p>
      <div
        role="group"
        aria-label="Страница учебного сайта"
        className={css.choices}
      >
        {fileCases.map(({ file }, i) => (
          <button
            type="button"
            key={file}
            aria-pressed={selected === i}
            onClick={() => {
              if (selected !== i) {
                choose(i);
                toggle(false);
              }
            }}
          >
            {file}
          </button>
        ))}
      </div>
      <div className={css.preview}>
        <div>
          <strong>{entry.feature}</strong>
          <code>{entry.file}</code>
        </div>
        {entry.target ? (
          <>
            <button
              className="btn"
              type="button"
              aria-expanded={reveal}
              onClick={() => toggle(!reveal)}
            >
              {reveal ? "Свернуть раздел" : "Развернуть раздел"}
            </button>
            <p hidden={!reveal}>
              {selected === 1
                ? "Веду кружок по веб-разработке."
                : "Среда · 16:00 · открытое занятие"}
            </p>
          </>
        ) : (
          <p>
            Здесь нужен другой обработчик. Общий файл не должен прерываться с
            ошибкой.
          </p>
        )}
      </div>
      <code className={css.result}>
        {entry.target
          ? "button → #toggle · info → #info"
          : "button → null · info → null"}
      </code>
      <p role="status">
        {entry.target
          ? "Оба элемента найдены. После клика меняется только состояние текущего раздела: hidden = " +
            String(!reveal) +
            "."
          : "Узлов нет. Условие if (button && info) пропускает подключение события. Без проверки обращение к методу у null прервало бы этот скрипт."}
      </p>
      <p>
        Это модель поведения, а не запуск твоего сайта. Проверь себя на
        настоящих страницах: открой каждую напрямую, убедись, что в консоли нет
        ошибок, а нужная кнопка работает и при повторном нажатии. Если элемент
        есть, но не находится, проверь регистр букв в id и порядок загрузки
        сценария. Следующий шаг — применить этот принцип к остальным действиям,
        а не копировать одну и ту же кнопку шесть раз.
      </p>
    </>
  );
}

export function WebBridge({ workId }: { workId: string }) {
  const entry =
    workId === "it-06" || workId === "frontend-04"
      ? (["Как работает перенос во Flexbox", <FlexCase key="flex" />] as const)
      : workId === "it-self-03"
        ? ([
            "Проверь селектор до сборки SCSS",
            <SassCase key="sass" />,
          ] as const)
        : workId === "frontend-08"
          ? ([
              "Один скрипт на шести страницах",
              <PagesCase key="pages" />,
            ] as const)
          : null;
  if (!entry) return null;
  return (
    <details className={css.box}>
      <summary>{entry[0]}</summary>
      <div className={css.body}>{entry[1]}</div>
    </details>
  );
}
