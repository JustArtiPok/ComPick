// Run with Node 22.18+ from frontend: node --test tests/catalog.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogPrice, catalogSpec, selectCatalog, specValues } from '../src/lib/catalog.ts'

const filters = { q: '', brand: '', minPrice: '', maxPrice: '', specFilter: '', sort: 'price-asc' }
const ram = { name: 'Память', category: 'memory', memory_type: 'DDR4', best_price: 400, price_per_module: 100 }
const cpu = { name: 'Альфа', category: 'processor', brand: 'A', socket: 'AM5', best_price: 200 }
const unknown = { ...cpu, name: 'Бета', best_price: null }
const items = Object.freeze([cpu, unknown, ram])
const select = (options) => selectCatalog(items, { ...filters, ...options })

test('memory uses the module price, including at both inclusive bounds', () => {
  assert.equal(catalogPrice(ram), 100)
  assert.deepEqual(select({ minPrice: '100', maxPrice: '100' }), [ram])
})

test('missing prices move to the front for descending order and fail active bounds', () => {
  assert.deepEqual(select({}), [ram, cpu, unknown])
  assert.deepEqual(select({ sort: 'price-desc' }), [unknown, cpu, ram])
  assert.deepEqual(select({ minPrice: '0' }), [ram, cpu])
})

test('Russian name order and case-insensitive search with a brand', () => {
  assert.deepEqual(select({ sort: 'name' }), [cpu, unknown, ram])
  assert.deepEqual(select({ q: '  аЛЬ ', brand: 'A' }), [cpu])
  assert.deepEqual(select({ q: 'аль', brand: 'B' }), [])
})

test('options and filtering share category rules', () => {
  const spec = catalogSpec('processor')
  assert.deepEqual(specValues(items, spec), ['AM5'])
  assert.deepEqual(select({ spec, specFilter: 'AM5' }), [cpu, unknown])
  assert.deepEqual(specValues([{ wattage: 0 }, { wattage: 650 }], catalogSpec('power_supply')), ['650 Вт'])
  assert.deepEqual(specValues(items, catalogSpec()), [])
})
