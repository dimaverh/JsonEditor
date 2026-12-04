export function validateSchema(data, schema) {
  const errors = [];
  validate(data, schema, [], errors);
  return errors;
}

function validate(data, schema, path, errors) {
  if (schema.type) {
    const typeOk = checkType(data, schema.type);
    if (!typeOk) {
      errors.push(`${path.join(".") || "root"}: expected ${schema.type}`);
      return;
    }
  }

  if (schema.const !== undefined && data !== schema.const) {
    errors.push(`${path.join(".") || "root"}: must be constant`);
    return;
  }

  if (schema.enum) {
    if (!schema.enum.includes(data)) {
      errors.push(`${path.join(".") || "root"}: must be one of enum`);
    }
  }

  if (typeof data === "string") {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push(`${path.join(".") || "root"}: minLength ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && data.length > schema.maxLength) {
      errors.push(`${path.join(".") || "root"}: maxLength ${schema.maxLength}`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(data)) {
      errors.push(`${path.join(".") || "root"}: pattern mismatch`);
    }
  }

  if (typeof data === "number") {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push(`${path.join(".") || "root"}: minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push(`${path.join(".") || "root"}: maximum ${schema.maximum}`);
    }
  }

  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(`${path.join(".") || "root"}: minItems ${schema.minItems}`);
    }
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push(`${path.join(".") || "root"}: maxItems ${schema.maxItems}`);
    }
    if (schema.items) {
      data.forEach((item, i) => validate(item, schema.items, [...path, i], errors));
    }
  }

  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    if (schema.required) {
      for (const key of schema.required) {
        if (!(key in data)) {
          errors.push(`${path.join(".") || "root"}: required "${key}"`);
        }
      }
    }
    if (schema.minProperties !== undefined && Object.keys(data).length < schema.minProperties) {
      errors.push(`${path.join(".") || "root"}: minProperties ${schema.minProperties}`);
    }
    if (schema.maxProperties !== undefined && Object.keys(data).length > schema.maxProperties) {
      errors.push(`${path.join(".") || "root"}: maxProperties ${schema.maxProperties}`);
    }
    if (schema.properties) {
      for (const [key, subSchema] of Object.entries(schema.properties)) {
        if (key in data) {
          validate(data[key], subSchema, [...path, key], errors);
        }
      }
    }
    if (schema.additionalProperties === false) {
      const allowed = new Set(Object.keys(schema.properties || {}));
      for (const key of Object.keys(data)) {
        if (!allowed.has(key)) {
          errors.push(`${path.join(".") || "root"}: additional property "${key}"`);
        }
      }
    }
  }
}

function checkType(value, type) {
  if (Array.isArray(type)) return type.some((t) => checkType(value, t));
  switch (type) {
    case "string": return typeof value === "string";
    case "number": return typeof value === "number";
    case "integer": return Number.isInteger(value);
    case "boolean": return typeof value === "boolean";
    case "object": return value !== null && typeof value === "object" && !Array.isArray(value);
    case "array": return Array.isArray(value);
    case "null": return value === null;
    default: return true;
  }
}
