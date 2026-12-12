import { ArrowRight, BarChart3, ShieldCheck, Tag, Zap } from 'lucide-react'
import { Link } from 'react-router'
import heroImage from '@/assets/compick-hero.webp'

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Проверка совместимости',
    text: 'Избегайте конфликтов между компонентами',
  },
  {
    icon: Tag,
    title: 'Актуальные цены',
    text: 'Сравнивайте стоимость в лучших магазинах',
  },
  {
    icon: Zap,
    title: 'Быстрая сборка',
    text: 'Соберите ПК за пару минут',
  },
  {
    icon: BarChart3,
    title: 'Умные рекомендации',
    text: 'Получайте советы на основе ваших задач',
  },
]

export default function Home() {
  return (
    <main className="overflow-hidden bg-[#f8f7fd]">
      <section className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 86% 14%, rgba(183,168,250,.30), transparent 31%), radial-gradient(circle at 60% 75%, rgba(200,190,250,.25), transparent 35%), radial-gradient(circle at 4% 70%, rgba(229,225,251,.65), transparent 32%)',
          }}
        />

        <div className="relative grid items-center gap-4 py-10 sm:py-14 lg:min-h-[620px] lg:grid-cols-[0.88fr_1.12fr] lg:gap-0 lg:py-8">
          <div className="relative z-10 max-w-[610px]">
            <h1 className="text-[42px] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#111426] sm:text-[54px] lg:text-[58px] xl:text-[66px]">
              Соберите ПК
              <br />
              без ошибок
              <br />
              совместимости
            </h1>
            <p className="mt-6 max-w-[470px] text-base leading-7 text-[#686a7c] sm:text-lg sm:leading-8">
              Конфигуратор проверит каждую деталь, объяснит проблемы и покажет цены в магазинах.
            </p>
            <div className="mt-8 flex flex-col items-stretch gap-5 min-[420px]:flex-row min-[420px]:items-center">
              <Link
                to="/configurator"
                className="inline-flex min-h-12 items-center justify-center gap-3 rounded-2xl bg-[#6246d8] px-7 py-3.5 text-sm font-semibold text-[#fff] shadow-[0_10px_30px_rgba(98,70,216,.20)] transition hover:-translate-y-0.5 hover:bg-[#5438c5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6246d8] active:translate-y-0"
              >
                Открыть конфигуратор
                <ArrowRight size={18} aria-hidden />
              </Link>
              <Link
                to="/catalog"
                className="inline-flex min-h-12 items-center justify-center rounded-xl px-3 text-sm font-medium text-[#6246d8] transition hover:bg-[#ece8fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246d8]"
              >
                Посмотреть каталог
              </Link>
            </div>
          </div>

          <div className="relative -mx-8 flex items-center justify-center sm:-mx-10 lg:mx-0 lg:h-full">
            <img
              src={heroImage}
              alt="Процессор, видеокарта, материнская плата, память, блок питания, накопитель и корпус компьютера"
              width={856}
              height={700}
              className="h-auto w-full max-w-[680px] object-contain lg:max-w-[780px] xl:max-w-[850px]"
              fetchPriority="high"
            />
          </div>
        </div>

        <section aria-label="Возможности ComPick" className="relative grid gap-4 pb-10 sm:grid-cols-2 sm:pb-14 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="flex min-h-[132px] items-start gap-4 rounded-[22px] border border-[#e9e5f6] bg-[#ffffff]/85 p-5 shadow-[0_8px_30px_rgba(60,45,120,.035)] sm:p-6"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#eeebfb] text-[#6246d8]">
                <Icon size={23} strokeWidth={1.9} aria-hidden />
              </span>
              <div>
                <h2 className="text-sm font-bold leading-5 text-[#17192a]">{title}</h2>
                <p className="mt-1.5 text-xs leading-5 text-[#747688]">{text}</p>
              </div>
            </article>
          ))}
        </section>
      </section>
    </main>
  )
}
