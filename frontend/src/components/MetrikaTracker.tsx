import { useEffect } from 'react';
import { useLocation } from 'react-router';

const METRIKA_ID = 114983167; // ЗАМЕНИТЕ на ваш реальный ID счётчика!

export default function MetrikaTracker() {
  const location = useLocation();

  useEffect(() => {
    // Проверяем, загрузился ли скрипт Метрики (чтобы TypeScript не ругался)
    if (typeof window !== 'undefined' && (window as any).ym) {
      (window as any).ym(METRIKA_ID, 'hit', window.location.href, {
        title: document.title,
      });
    }
  }, [location.pathname]); // Срабатывает при каждом изменении пути

  return null; // Этот компонент ничего не рисует на экране
}