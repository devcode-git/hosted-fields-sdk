/*
  The SDK's side of the message protocol: what it posts to the hosted fields page and what it does
  with the answers.

  Usage: npm run build && npm test
*/
import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  fields, HOSTED_FIELDS_ORIGIN, HOSTED_FIELDS_URL, loadSdk,
} from './sdk.mjs'

let sdk

afterEach(() => sdk.restore())

// Sets the fields up, loads every iframe and returns what was posted to each, by iframe id.
function setup(renderMode, config = {}) {
  sdk = loadSdk()

  const received = []

  sdk.HostedFields.setup({
    merchantId: '123',
    hostedfieldsurl: HOSTED_FIELDS_URL,
    renderMode,
    el: '#hosted-fields',
    fields: fields(sdk),
    styles: 'input { color: red }',
    service: 'creditcard',
    callback: () => (formData) => received.push(formData),
    ...config,
  })

  const posted = Object.fromEntries(sdk.iframes().map((el) => [el.id, sdk.load(el)]))

  return { posted, received }
}

const actions = (posted) => posted.map(({ data }) => data.action)

test('renderMode single: one iframe, set up with every field', () => {
  let loaded = 0
  const { posted } = setup('single', { autoFocusNext: true, onLoadCallback: () => () => { loaded += 1 } })

  assert.deepEqual(sdk.iframes().map((el) => [el.id, el.src, el.allow]), [
    ['hosted-field-single-iframe', `${HOSTED_FIELDS_URL}?mid=123`, 'payment'],
  ])
  assert.equal(sdk.iframe('hosted-field-single-iframe').parentElement.id, 'hosted-field-container-single-iframe')
  assert.equal(sdk.iframe('hosted-field-single-iframe').parentElement.className, 'hosted-field-container')

  const [message] = posted['hosted-field-single-iframe']

  assert.equal(message.targetOrigin, HOSTED_FIELDS_URL)
  assert.equal(message.data.action, 'setupSingleIframeContent')
  assert.deepEqual(Object.keys(message.data.fields), ['cardnumber', 'expiry', 'cvv'])
  assert.equal(message.data.styles, 'input { color: red }')
  assert.equal(message.data.service, 'creditcard')
  assert.deepEqual(message.data.settings, { autoFocusNext: true })
  assert.equal(loaded, 1)
})

test('renderMode multiple, the default: one iframe per field, each set up with its own field', () => {
  let loaded = 0
  const { posted } = setup(undefined, { onLoadCallback: () => () => { loaded += 1 } })

  assert.deepEqual(sdk.iframes().map((el) => el.id), [
    'hosted-field-cardnumber', 'hosted-field-expiry', 'hosted-field-cvv',
  ])
  assert.equal(sdk.iframe('hosted-field-cvv').parentElement.id, 'hosted-field-container-cvv')

  for (const name of ['cardnumber', 'expiry', 'cvv']) {
    const [message] = posted[`hosted-field-${name}`]

    assert.equal(message.targetOrigin, HOSTED_FIELDS_URL)
    assert.equal(message.data.action, 'setupContent')
    assert.deepEqual(Object.keys(message.data.fields), [name])
    assert.equal(message.data.styles, 'input { color: red }')
    assert.equal(message.data.settings, undefined)
  }

  // Once, after the last iframe has loaded.
  assert.equal(loaded, 1)
})

test('a field carries what the constructor was given', () => {
  sdk = loadSdk()

  const field = new sdk.Field(sdk.FieldTypes.CVV, 'cvv', 'cvv', 'Security code', '123', 'Not valid', true, false, true, 'cc-csc', 'amex')

  assert.deepEqual({ ...field }, {
    type: 'CVV',
    id: 'cvv',
    name: 'cvv',
    label: 'Security code',
    helpKey: '123',
    error: 'Not valid',
    visible: true,
    required: false,
    noAttributeValueFormatting: true,
    autocomplete: 'cc-csc',
    cardBrand: 'amex',
  })
  assert.equal('cardBrand' in new sdk.Field(sdk.FieldTypes.CVV, 'cvv', 'cvv', 'Security code'), false)
})

test('get asks every iframe for its values, by iframe id', () => {
  const { posted } = setup('multiple')

  sdk.HostedFields.get()

  for (const id of ['hosted-field-cardnumber', 'hosted-field-expiry', 'hosted-field-cvv']) {
    assert.deepEqual(posted[id].at(-1), {
      data: { action: 'get', merchantId: '123', id },
      targetOrigin: HOSTED_FIELDS_URL,
    })
  }
})

test('get asks the single iframe once', () => {
  const { posted } = setup('single')

  sdk.HostedFields.get()

  assert.deepEqual(actions(posted['hosted-field-single-iframe']), ['setupSingleIframeContent', 'get'])
})

test('the callback runs once every iframe has answered, with the answers merged', () => {
  const { received } = setup('multiple')
  const answer = (name, formData) => sdk.receive(
    sdk.iframe(`hosted-field-${name}`),
    { action: 'formData', id: `hosted-field-${name}`, formData },
  )

  answer('cardnumber', { encCreditcardNumber: 'encrypted number', maskedCreditcardNumber: '411111******1111' })
  answer('expiry', { expiryMonth: '12', expiryYear: '2040' })

  assert.deepEqual(received, [])

  answer('cvv', { encCvv: 'encrypted code' })

  assert.deepEqual(received, [{
    encCreditcardNumber: 'encrypted number',
    maskedCreditcardNumber: '411111******1111',
    expiryMonth: '12',
    expiryYear: '2040',
    encCvv: 'encrypted code',
  }])
})

test('errors from several iframes are merged into one errors object', () => {
  const { received } = setup('multiple')
  const answer = (name, formData) => sdk.receive(
    sdk.iframe(`hosted-field-${name}`),
    { action: 'formData', id: `hosted-field-${name}`, formData },
  )

  answer('cardnumber', { errors: { cardnumber: 'Card number is not valid' } })
  answer('expiry', { expiryMonth: '12', expiryYear: '2040' })
  answer('cvv', { errors: { cvv: 'Security code is not valid' } })

  assert.deepEqual(received, [{
    expiryMonth: '12',
    expiryYear: '2040',
    errors: {
      cardnumber: 'Card number is not valid',
      cvv: 'Security code is not valid',
    },
  }])
})

test('each get is answered on its own: answers are not carried over to the next', () => {
  const { received } = setup('single')
  const el = sdk.iframe('hosted-field-single-iframe')

  sdk.receive(el, { action: 'formData', id: el.id, formData: { errors: { cvv: 'Security code is not valid' } } })
  sdk.receive(el, { action: 'formData', id: el.id, formData: { encCvv: 'encrypted code' } })

  assert.deepEqual(received, [
    { errors: { cvv: 'Security code is not valid' } },
    { encCvv: 'encrypted code' },
  ])
})

test('a message from another origin is ignored and logged', () => {
  const brands = []
  const { posted, received } = setup('single', { onCardBrandChangeCallback: (change) => brands.push(change) })
  const el = sdk.iframe('hosted-field-single-iframe')

  for (const origin of ['https://other.test', 'https://card-fields.test.other.test', 'http://card-fields.test', 'https://merchant.test']) {
    sdk.receive(el, { action: 'formData', id: el.id, formData: { encCvv: 'encrypted code' } }, origin)
    sdk.receive(el, { action: 'cardBrandChange', cardBrand: 'visa' }, origin)
    sdk.receive(el, { action: 'formSubmit' }, origin)
  }

  assert.deepEqual(received, [])
  assert.deepEqual(brands, [])
  assert.deepEqual(actions(posted[el.id]), ['setupSingleIframeContent'])
  assert.equal(sdk.logged.length, 12)
  assert.deepEqual(sdk.logged[0], ['Received message from invalid origin', 'https://other.test'])
})

test('only the origin of hostedfieldsurl is accepted, whatever its path', () => {
  const { received } = setup('single')
  const el = sdk.iframe('hosted-field-single-iframe')

  sdk.receive(el, { action: 'formData', id: el.id, formData: { encCvv: 'encrypted code' } }, HOSTED_FIELDS_ORIGIN)

  assert.deepEqual(received, [{ encCvv: 'encrypted code' }])
  assert.deepEqual(sdk.logged, [])
})

test('formSubmit from the page makes the SDK ask for the values', () => {
  const { posted } = setup('single')
  const el = sdk.iframe('hosted-field-single-iframe')

  sdk.receive(el, { action: 'formSubmit' })

  assert.deepEqual(actions(posted[el.id]), ['setupSingleIframeContent', 'get'])
})

test('updateStyles posts the styles to every iframe', () => {
  const { posted } = setup('multiple')

  sdk.HostedFields.updateStyles('input { color: blue }')

  for (const id of ['hosted-field-cardnumber', 'hosted-field-expiry', 'hosted-field-cvv']) {
    assert.deepEqual(posted[id].at(-1), {
      data: { action: 'updateStyles', styles: 'input { color: blue }' },
      targetOrigin: HOSTED_FIELDS_URL,
    })
  }
})

test('an iframe that loads after updateStyles is set up with the new styles', () => {
  setup('single')

  sdk.HostedFields.updateStyles('input { color: blue }')
  const [message] = sdk.load(sdk.iframe('hosted-field-single-iframe'))

  assert.equal(message.data.styles, 'input { color: blue }')
})

test('reset forgets the iframes: get and updateStyles post nothing', () => {
  const { posted } = setup('multiple')

  sdk.HostedFields.reset()
  sdk.HostedFields.get()
  sdk.HostedFields.updateStyles('input { color: blue }')

  for (const id of ['hosted-field-cardnumber', 'hosted-field-expiry', 'hosted-field-cvv']) {
    assert.deepEqual(actions(posted[id]), ['setupContent'])
  }
  // The iframes themselves stay on the page; removing them is the integrator's job.
  assert.equal(sdk.iframes().length, 3)
})

test('after reset a new setup is the only one get asks', () => {
  setup('single')
  sdk.HostedFields.reset()
  sdk.window.document.querySelector('#hosted-fields').innerHTML = ''

  sdk.HostedFields.setup({
    merchantId: '123',
    hostedfieldsurl: HOSTED_FIELDS_URL,
    renderMode: 'single',
    el: '#hosted-fields',
    fields: fields(sdk),
    callback: () => () => {},
  })
  const posted = sdk.load(sdk.iframe('hosted-field-single-iframe'))

  sdk.HostedFields.get()

  assert.deepEqual(actions(posted), ['setupSingleIframeContent', 'get'])
})

test('the card brand goes to the callback and to the other iframes', () => {
  const brands = []
  const { posted } = setup('multiple', { onCardBrandChangeCallback: (change) => brands.push(change) })

  sdk.receive(sdk.iframe('hosted-field-cardnumber'), { action: 'cardBrandChange', cardBrand: 'amex' })

  assert.deepEqual(brands, [{ cardBrand: 'amex' }])
  assert.deepEqual(actions(posted['hosted-field-cardnumber']), ['setupContent'])
  for (const id of ['hosted-field-expiry', 'hosted-field-cvv']) {
    assert.deepEqual(posted[id].at(-1), {
      data: { action: 'setCardBrand', cardBrand: 'amex' },
      targetOrigin: HOSTED_FIELDS_URL,
    })
  }
})

test('an iframe that loads after the brand is known gets it with its setup', () => {
  setup('multiple')

  sdk.receive(sdk.iframe('hosted-field-cardnumber'), { action: 'cardBrandChange', cardBrand: 'amex' })
  const posted = sdk.load(sdk.iframe('hosted-field-cvv'))

  assert.deepEqual(actions(posted), ['setupContent', 'setCardBrand'])
})
