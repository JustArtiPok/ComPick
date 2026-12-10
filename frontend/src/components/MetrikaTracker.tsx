import { useEffect } from 'react';
import { useLocation } from 'react-router';

const METRIKA_ID = 114983167;

declare global {
  interface Window {
    ym?: (id: number, action: string, ...args: unknown[]) => void;
  }
}

export default function MetrikaTracker() {
  const location = useLocation();

  useEffect(() => {
    // Проверяем, загрузился ли скрипт Метрики
    if (typeof window !== 'undefined' && window.ym) {
      window.ym(METRIKA_ID, 'hit', window.location.href, {
        title: document.title,
      });
    }
  }, [location.pathname]); // Срабатывает при каждом изменении пути

  return null; // Этот компонент ничего не рисует на экране
}
