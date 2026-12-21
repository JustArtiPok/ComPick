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
    <main className="overflow-hidden bg-[#f8f7fd] dark:bg-background">
      <section className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div
          aria-hidden
          className="cp-hero-glow pointer-events-none absolute inset-0"
        />

        <div className="relative grid items-center gap-4 py-10 sm:py-14 lg:min-h-[620px] lg:grid-cols-[0.88fr_1.12fr] lg:gap-0 lg:py-8">
          <div className="relative z-10 max-w-[610px]">
            <h1 className="text-[42px] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#111426] dark:text-foreground sm:text-[54px] lg:text-[58px] xl:text-[66px]">
              Соберите ПК
              <br />
              без ошибок
              <br />
              совместимости
            </h1>
            <p className="mt-6 max-w-[470px] text-base leading-7 text-[#686a7c] dark:text-muted-foreground sm:text-lg sm:leading-8">
              Конфигуратор проверит каждую деталь, объяснит проблемы и покажет цены в магазинах.
            </p>
            <div className="mt-8 flex flex-col items-stretch gap-5 min-[420px]:flex-row min-[420px]:items-center">
              <Link
                to="/configurator"
                className="cp-action cp-primary inline-flex min-h-12 items-center justify-center gap-3 rounded-2xl bg-[#6246d8] px-7 py-3.5 text-sm font-semibold text-[#fff] shadow-[0_10px_30px_rgba(98,70,216,.20)] hover:bg-[#5438c5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
              >
                Открыть конфигуратор
                <ArrowRight size={18} aria-hidden />
              </Link>
              <Link
                to="/catalog"
                className="cp-action cp-secondary inline-flex min-h-12 items-center justify-center rounded-xl px-3 text-sm font-medium text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Посмотреть каталог
              </Link>
            </div>
          </div>

          <div className="relative -mx-8 flex items-center justify-center sm:-mx-10 lg:mx-0 lg:h-full">
            {/* Убираем светлый фон иллюстрации по зелёному каналу, сохраняя фиолетовую подсветку. */}
            <svg aria-hidden="true" width="0" height="0" className="absolute">
              <defs>
                <filter id="cp-hero-dark" colorInterpolationFilters="sRGB">
                  <feColorMatrix
                    type="matrix"
                    values="1 0 0 0 0
                            0 1 0 0 0
                            0 0 1 0 0
                            0 -3 0 0 2.45"
                  />
                  <feComposite in="SourceGraphic" operator="in" />
                </filter>
              </defs>
            </svg>
            <img
              src={heroImage}
              alt="Процессор, видеокарта, материнская плата, память, блок питания, накопитель и корпус компьютера"
              width={856}
              height={700}
              className="cp-hero-image h-auto w-full max-w-[680px] object-contain lg:max-w-[780px] xl:max-w-[850px]"
              fetchPriority="high"
            />
          </div>
        </div>

        <section aria-label="Возможности ComPick" className="relative grid gap-4 pb-10 sm:grid-cols-2 sm:pb-14 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="cp-feature flex min-h-[132px] items-start gap-4 rounded-[22px] border border-[#e9e5f6] dark:border-border bg-[#ffffff]/85 dark:bg-card p-5 shadow-[0_8px_30px_rgba(60,45,120,.035)] sm:p-6"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#eeebfb] dark:bg-brand-tint text-brand">
                <Icon size={23} strokeWidth={1.9} aria-hidden />
              </span>
              <div>
                <h2 className="text-sm font-bold leading-5 text-[#17192a] dark:text-foreground">{title}</h2>
                <p className="mt-1.5 text-xs leading-5 text-[#747688] dark:text-muted-foreground">{text}</p>
              </div>
            </article>
          ))}
        </section>
      </section>
    </main>
  )
}
