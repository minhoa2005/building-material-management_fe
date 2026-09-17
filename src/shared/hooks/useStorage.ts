import { useCallback, useState, useEffect, Dispatch, SetStateAction } from 'react';

type StorageValue<T> = T | undefined;

function useLocalStorage<T>(
  key: string,
  defaultValue: T | (() => T),
): [StorageValue<T>, Dispatch<SetStateAction<StorageValue<T>>>, () => void] {
  return useStorage<T>(key, defaultValue, window.localStorage);
}

function useSessionStorage<T>(
  key: string,
  defaultValue: T | (() => T),
): [StorageValue<T>, Dispatch<SetStateAction<StorageValue<T>>>, () => void] {
  return useStorage<T>(key, defaultValue, window.sessionStorage);
}

function useStorage<T>(
  key: string,
  defaultValue: T | (() => T),
  storageObject: Storage,
): [StorageValue<T>, Dispatch<SetStateAction<StorageValue<T>>>, () => void] {
  const [value, setValue] = useState<StorageValue<T>>(() => {
    try {
      const jsonValue = storageObject.getItem(key);
      if (jsonValue != null) return JSON.parse(jsonValue) as T;
    } catch {
      // Ignore parse or storage read errors
    }
    if (typeof defaultValue === 'function') {
      return (defaultValue as () => T)();
    } else {
      return defaultValue;
    }
  });

  useEffect(() => {
    if (value === undefined) {
      storageObject.removeItem(key);
      return;
    }
    try {
      storageObject.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota or security errors
    }
  }, [key, value, storageObject]);

  const remove = useCallback(() => {
    setValue(undefined);
  }, []);

  return [value, setValue, remove];
}

export { useLocalStorage, useSessionStorage };
