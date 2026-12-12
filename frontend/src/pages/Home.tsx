import { ArrowRight, CheckCircle2, ListChecks, ShieldCheck, Store } from 'lucide-react'
import { Link } from 'react-router'

const STEPS = [
  {
    title: 'Выберите детали',
    text: 'Процессор, плату, оперативную память, видеокарту, блок питания и накопители — SSD и HDD можно совмещать.',
  },
  {
    title: 'Мы проверим совместимость',
    text: 'Сокет, поддержка процессора платой, тип и частота памяти, запас мощности блока питания.',
  },
  {
    title: 'Сохраните сборку',
    text: 'В личном кабинете сборка не потеряется — можно вернуться к ней позже и сравнить цены.',
  },
]

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4">
      <section className="py-14 md:py-20">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-[#16181D] md:text-5xl">
            Соберите ПК
            <br />
            без ошибок
            <br />
            совместимости
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-[#6B6F7B]">
            Конфигуратор проверит каждую деталь, объяснит проблемы простым языком
            и покажет цены в магазинах.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/configurator"
              className="inline-flex items-center gap-2 rounded-xl bg-[#2E44D6] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#2539B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E44D6]"
            >
              Открыть конфигуратор
              <ArrowRight size={16} aria-hidden />
            </Link>
            <Link to="/catalog" className="text-sm font-medium text-[#2E44D6] hover:underline">
              Посмотреть каталог
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-6 border-t border-[#F0F1F4] py-12 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title}>
            <span className="text-sm font-semibold text-[#2E44D6]">{`0${i + 1}`}</span>
            <h2 className="mt-2 text-base font-semibold text-[#16181D]">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6B6F7B]">{s.text}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 border-t border-[#F0F1F4] py-12 sm:grid-cols-3">
        <div className="flex gap-3">
          <ShieldCheck size={22} className="shrink-0 text-[#2E44D6]" aria-hidden />
          <div>
            <h3 className="text-sm font-semibold text-[#16181D]">Проверка после каждого изменения</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B6F7B]">
              Несовместимую деталь не дадим добавить: объясним причину и предложим замену.
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <Store size={22} className="shrink-0 text-[#2E44D6]" aria-hidden />
          <div>
            <h3 className="text-sm font-semibold text-[#16181D]">Ссылки на товары в магазинах</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B6F7B]">
              Из карточки детали — прямо на её страницу в DNS, Ситилинк или Регард.
              Устаревшие цены помечаем.
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <ListChecks size={22} className="shrink-0 text-[#2E44D6]" aria-hidden />
          <div>
            <h3 className="text-sm font-semibold text-[#16181D]">Личный кабинет</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B6F7B]">
              Сохранённые сборки под рукой с телефона и компьютера.
            </p>
          </div>
        </div>
      </section>

      <section className="mb-14 rounded-2xl bg-[#F5F6F8] p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-[#1E8E4B]" aria-hidden />
            <div>
              <h2 className="text-base font-semibold text-[#16181D]">Начните с пустой сборки</h2>
              <p className="mt-1 text-sm text-[#6B6F7B]">
                Подборка под бюджет и список для заказа — внутри конфигуратора.
              </p>
            </div>
          </div>
          <Link
            to="/configurator"
            className="rounded-xl bg-[#16181D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2E44D6]"
          >
            Собрать ПК
          </Link>
        </div>
      </section>
    </main>
  )
}
