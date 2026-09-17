/**
 * Base abstract class for defining strongly-typed DTO mappers
 */
export abstract class BaseMapper<T> {
  protected abstract fieldMappings: Record<string, string>;

  public toDTO(data: unknown): T {
    if (!data || typeof data !== 'object') {
      return {} as T;
    }

    const source = data as Record<string, unknown>;
    const dto: Record<string, unknown> = {};

    Object.keys(this.fieldMappings).forEach((key) => {
      const apiField = this.fieldMappings[key];
      dto[key] = source[apiField] !== undefined ? source[apiField] : dto[key];
    });

    return dto as T;
  }

  public toDTOs(data: unknown[]): T[] {
    if (!Array.isArray(data)) return [];
    return data.map((item) => this.toDTO(item));
  }
}

export type GenericObject = Record<string, unknown>;

/**
 * Maps an object recursively based on an optional field mapping dictionary { targetKey: sourceKey }
 */
export const mapObject = <T = Record<string, unknown>>(
  data: unknown,
  fieldMappings?: GenericObject,
): T => {
  if (!data || typeof data !== 'object') return data as T;

  const source = data as Record<string, unknown>;

  if (fieldMappings && Object.keys(fieldMappings).length > 0) {
    const dto: Record<string, unknown> = {};
    for (const [targetKey, sourceField] of Object.entries(fieldMappings)) {
      const sourceKey = String(sourceField);
      const val = source[sourceKey];
      if (Array.isArray(val)) {
        dto[targetKey] = val.map((elem: unknown) => mapObject(elem));
      } else if (val !== null && typeof val === 'object') {
        dto[targetKey] = mapObject(val);
      } else {
        dto[targetKey] = val !== undefined ? val : source[targetKey];
      }
    }
    return dto as T;
  }

  return { ...source } as T;
};

export const mapArray = <T = Record<string, unknown>>(
  data: unknown[],
  fieldMappings: GenericObject,
): T[] => {
  if (!Array.isArray(data)) return [];
  return data.map((o) => mapObject<T>(o, fieldMappings));
};

export const snakeToCamel = (key: string): string => {
  return key.replace(/_([a-z0-9])/gi, (_, char) => char.toUpperCase());
};

export const camelToSnake = (key: string): string => {
  return key.replace(/([A-Z])/g, '_$1').toLowerCase();
};

const mapKeys = (obj: unknown, keyMapper: (key: string) => string): unknown => {
  if (Array.isArray(obj)) {
    return obj.map((item) => mapKeys(item, keyMapper));
  }
  if (obj !== null && typeof obj === 'object') {
    const source = obj as Record<string, unknown>;
    return Object.keys(source).reduce((acc: Record<string, unknown>, key: string) => {
      const mappedKey = keyMapper(key);
      acc[mappedKey] = mapKeys(source[key], keyMapper);
      return acc;
    }, {});
  }
  return obj;
};

export const mapKeysToCamelCase = <T = unknown>(obj: unknown): T => {
  return mapKeys(obj, snakeToCamel) as T;
};

export const mapKeysToSnakeCase = <T = unknown>(obj: unknown): T => {
  return mapKeys(obj, camelToSnake) as T;
};
