/**
 * Recursively serializes BigInt values in an object to strings.
 * This is necessary because JSON.stringify cannot serialize BigInt values.
 * 
 * @param obj - The object to serialize (can be any type)
 * @returns A new object with BigInt values converted to strings
 * 
 * @example
 * serializeBigInt({ balance: 1000n, token: "0x123" })
 * // Returns: { balance: "1000", token: "0x123" }
 */
export function serializeBigInt<T>(obj: T): T extends bigint 
  ? string 
  : T extends (infer U)[] 
    ? U extends bigint
      ? string[]
      : ReturnType<typeof serializeBigInt<U>>[]
    : T extends object
      ? { [K in keyof T]: ReturnType<typeof serializeBigInt<T[K]>> }
      : T {
  if (obj === null || obj === undefined) {
    return obj as any;
  }

  if (typeof obj === "bigint") {
    return obj.toString() as any;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => serializeBigInt(item)) as any;
  }

  if (typeof obj === "object") {
    const result: any = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = serializeBigInt(value);
    }
    return result as any;
  }

  return obj as any;
}
