/*
 * config.schema.json and the defaults in MMM-CalDAV-Tasks.js list the same options. MagicMirror needs
 * the defaults before any file could be loaded, so they stay in the module and this test
 * keeps both in step.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const schema = require("../config.schema.json");

// Options without a module default: unset has its own meaning.
const NO_DEFAULT = ["logLevel"];

function moduleDefaults() {
  let definition = null;
  const context = { Module: { register: (_name, def) => (definition = def) } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "MMM-CalDAV-Tasks.js"), "utf8"), context);
  // Plain objects of this realm, so deepEqual compares values only.
  return JSON.parse(JSON.stringify(definition.defaults));
}

test("the schema states the module's defaults", () => {
  // The credentials have placeholders as default, which a schema must not offer.
  const defaults = moduleDefaults();
  delete defaults.webDavAuth;
  const stated = Object.fromEntries(
    Object.entries(schema.properties)
      .filter(([, property]) => "default" in property)
      .map(([key, property]) => [key, property.default]),
  );
  assert.deepEqual(stated, defaults);
});

test("the schema describes exactly the options the module knows", () => {
  assert.deepEqual(Object.keys(schema.properties).sort(), [...Object.keys(moduleDefaults()), ...NO_DEFAULT].sort());
});
