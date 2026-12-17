/*
 * Checks the config against config.schema.json and fills in its defaults. Understands the JSON
 * Schema keywords that file uses for options: type, enum, minimum, maximum, required, properties.
 */
const SCHEMA = require("../config.schema.json");

function typeOf(value) {
  if (value === null) return "null";
  return Array.isArray(value) ? "array" : typeof value;
}

/**
 * Validate a single config value against its JSON Schema
 * @private
 * @param {string} key - Config key
 * @param {*} value - Config value
 * @param {Object} schema - Schema definition
 * @returns {Array<Object>} Array of validation errors
 */
function validateValue(key, value, schema) {
  const errors = [];

  // Type check
  const actualType = typeOf(value);
  const expectedTypes = [].concat(schema.type);
  if (!expectedTypes.includes(actualType)) {
    const expected = expectedTypes.join(" or ");
    errors.push({
      type: "type",
      key,
      expected,
      actual: actualType,
      message: `"${key}" must be ${expected}, got ${actualType}.`,
    });
    return errors; // Stop further validation if type is wrong
  }

  // Enum check
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push({
      type: "enum",
      key,
      message: `"${key}" must be one of: ${schema.enum.join(", ")}`,
    });
  }

  // Range check for numbers
  if (actualType === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push({
        type: "range",
        key,
        message: `"${key}" must be >= ${schema.minimum}, got ${value}`,
      });
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push({
        type: "range",
        key,
        message: `"${key}" must be <= ${schema.maximum}, got ${value}`,
      });
    }
  }

  // Nested object validation
  if (schema.properties && actualType === "object") {
    for (const [nestedKey, nestedSchema] of Object.entries(schema.properties)) {
      const nestedValue = value[nestedKey];

      // Required check for nested properties
      if (schema.required?.includes(nestedKey) && nestedValue === undefined) {
        errors.push({
          type: "missing",
          key: `${key}.${nestedKey}`,
          message: `Required config "${key}.${nestedKey}" is missing.`,
        });
        continue;
      }

      // Validate nested value if present
      if (nestedValue !== undefined) {
        const nestedErrors = validateValue(`${key}.${nestedKey}`, nestedValue, nestedSchema);
        errors.push(...nestedErrors);
      }
    }
  }

  return errors;
}

/**
 * Validate and normalize configuration
 * @param {Object} userConfig - User-provided configuration
 * @returns {{valid: boolean, config: Object, errors: Array}} Validation result
 *
 * @example
 * const { valid, config, errors } = validateConfig(userConfig);
 * if (!valid) {
 *   console.error('Config errors:', errors);
 * }
 */
function validateConfig(userConfig) {
  const errors = [];
  const config = {};

  for (const [key, schemaEntry] of Object.entries(SCHEMA.properties)) {
    const value = userConfig[key];

    // Required check
    if (SCHEMA.required.includes(key) && value === undefined) {
      errors.push({
        type: "missing",
        key,
        message: `Required config "${key}" is missing.`,
      });
      continue;
    }

    // Use default if not provided
    if (value === undefined) {
      if (schemaEntry.default !== undefined) {
        config[key] = schemaEntry.default;
      }
      continue;
    }

    // Validate the value
    const valueErrors = validateValue(key, value, schemaEntry);
    errors.push(...valueErrors);

    // Add to config if no critical errors
    if (valueErrors.length === 0) {
      config[key] = value;
    }
  }

  return {
    valid: errors.length === 0,
    config,
    errors,
  };
}

/**
 * Validate a frontend config and merge in the schema defaults. Runs once per
 * instance, at CONFIGURE.
 * @param {Object} config - The raw config as sent by the frontend.
 * @returns {Object} The effective configuration.
 * @throws {Error} When the config is invalid.
 */
function normalizeConfig(config) {
  const { valid, config: normalizedConfig, errors } = validateConfig(config);

  if (!valid) {
    throw new Error(`Configuration error: ${errors.map((e) => e.message).join("; ")}`);
  }

  return { ...config, ...normalizedConfig };
}

module.exports = {
  validateConfig,
  normalizeConfig,
};
