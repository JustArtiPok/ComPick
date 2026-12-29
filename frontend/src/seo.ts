export const origin = 'https://compick-liard.vercel.app'

export const pages: Record<string, [string, string]> = {
  '/': ['ComPick — конфигуратор ПК', 'Соберите компьютер под свой бюджет с автоматической проверкой совместимости комплектующих. Сравните цены и поделитесь готовой сборкой.'],
  '/configurator': ['Конфигуратор ПК онлайн — ComPick', 'Выберите назначение, бюджет и объём памяти. ComPick подберёт комплектующие, проверит совместимость и рассчитает мощность сборки.'],
  '/catalog': ['Каталог комплектующих для ПК — ComPick', 'Сравните характеристики и цены процессоров, видеокарт, материнских плат, памяти, накопителей, блоков питания и корпусов.'],
  '/builds': ['Готовые сборки ПК — ComPick', 'Выберите готовую сборку компьютера и настройте её под свои задачи и бюджет.'],
  '/help': ['Справка и глоссарий комплектующих — ComPick', 'Узнайте, что такое сокет, DDR4, DDR5 и TDP и как выбрать охлаждение и блок питания для компьютера.'],
  '/help/data': ['Источники цен на комплектующие — ComPick', 'Как ComPick получает цены, проверяет их актуальность и отмечает демонстрационные предложения.'],
}

export function metadata(path: string) {
  const route = path.replace(/\/$/, '') || '/'
  const entry = pages[route]
  const [title, description] = entry ?? pages['/']
  return {
    title,
    description,
    url: entry ? origin + route : '',
    robots: entry ? 'index,follow,max-image-preview:large' : 'noindex,follow',
  }
}
