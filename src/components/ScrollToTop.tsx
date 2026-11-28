import { useEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * Every new page starts at the top (the browser keeps the old scroll position on client-side navigation). Links to an
 * anchor (#…) are left alone: the page scrolls to that element itself.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 });
  }, [pathname, hash]);
  return null;
}
