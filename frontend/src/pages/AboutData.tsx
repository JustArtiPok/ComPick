import { Link } from 'react-router'

export default function AboutData() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <nav className="text-sm text-muted-foreground" aria-label="Хлебные крошки">
        <Link to="/help" className="cp-link hover:text-foreground">Справка</Link>
        {' / О данных'}
      </nav>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">О данных</h1>
      <p className="mt-2 text-sm text-muted-foreground">Откуда берутся цены и как часто они обновляются</p>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <article className="cp-info rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">Демо-данные</h2>
          <span className="mt-2 inline-block rounded-full bg-caution-tint px-2.5 py-1 text-xs font-medium text-caution">
            Демонстрационный срез
          </span>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Каталог собран вручную из открытых предложений DNS, Ситилинка и Регарда. Цены и наличие
            показаны для демонстрации работы конфигуратора.
          </p>
        </article>
        <article className="cp-info rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">Обновление цен</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Цены обновляются вручную, ориентировочно раз в месяц. Если данным больше месяца, рядом
            с ценой появляется пометка «Не актуально» — перед заказом проверьте её в магазине.
          </p>
        </article>
        <article className="cp-info rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">Если цены нет</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Мы явно пишем «Цена не определена», а не показываем ноль. Такая деталь не входит в
            итоговую сумму сборки.
          </p>
        </article>
      </div>
    </main>
  )
}
