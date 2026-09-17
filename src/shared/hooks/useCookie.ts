import Cookies from 'js-cookie';
import { useState, useCallback } from 'react';

type CookieOptions = Cookies.CookieAttributes;

function useCookie<T = string>(
  name: string,
  defaultValue: T,
): [T | string, (newValue: T | string, options?: CookieOptions) => void, () => void] {
  const [value, setValue] = useState<T | string>(() => {
    const cookie = Cookies.get(name);
    if (cookie) return cookie;
    Cookies.set(name, String(defaultValue));
    return defaultValue;
  });

  const updateCookie = useCallback(
    (newValue: T | string, options?: CookieOptions) => {
      Cookies.set(name, String(newValue), options);
      setValue(newValue);
    },
    [name],
  );

  const deleteCookie = useCallback(() => {
    Cookies.remove(name);
    setValue(null as unknown as T);
  }, [name]);

  return [value, updateCookie, deleteCookie];
}

export default useCookie;
