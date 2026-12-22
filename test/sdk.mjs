/*
  Loads the built package from dist/ into a jsdom page, the integrator's page, and stands in for
  the hosted fields page: it records what the SDK posts to each iframe and sends messages back.

  The SDK keeps its state in the module, so every call loads a fresh copy.
*/
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'

const require = createRequire(import.meta.url)
const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist')

export const HOSTED_FIELDS_ORIGIN = 'https://card-fields.test'
export const HOSTED_FIELDS_URL = `${HOSTED_FIELDS_ORIGIN}/1.0.0/index.html`

export function loadSdk() {
  const { window } = new JSDOM('<!DOCTYPE html><div id="hosted-fields"></div>', {
    url: 'https://merchant.test/checkout',
  })

  // The SDK reads the page through the global `document`.
  globalThis.document = window.document
  Object.keys(require.cache)
    .filter((path) => path.startsWith(dist))
    .forEach((path) => delete require.cache[path])
  const sdk = require(dist)

  const logged = []
  const consoleError = console.error
  console.error = (...args) => logged.push(args)

  const iframes = () => [...window.document.querySelectorAll('iframe')]
  const iframe = (id) => window.document.getElementById(id)

  // Everything posted to an iframe from now on, in order.
  const record = (el) => {
    const posted = []
    // eslint-disable-next-line no-param-reassign
    el.contentWindow.postMessage = (data, targetOrigin) => posted.push({ data, targetOrigin })
    return posted
  }

  return {
    ...sdk,
    window,
    logged,
    iframes,
    iframe,
    record,
    // jsdom does not fetch the iframe's page, so the test says when it has loaded.
    load: (el) => {
      const posted = record(el)
      el.onload()
      return posted
    },
    // A message from the hosted fields page in `el`, or from `origin` when given.
    receive: (el, data, origin = HOSTED_FIELDS_ORIGIN) => {
      window.dispatchEvent(new window.MessageEvent('message', {
        data, origin, source: el.contentWindow,
      }))
    },
    restore: () => { console.error = consoleError },
  }
}

export function fields({ Field, FieldTypes }) {
  return [
    new Field(FieldTypes.CREDITCARD_NUMBER, 'cardnumber', 'cardnumber', 'Card number'),
    new Field(FieldTypes.EXPIRY_MM_YYYY, 'expiry', 'expiry', 'Expiry'),
    new Field(FieldTypes.CVV, 'cvv', 'cvv', 'Security code'),
  ]
}
