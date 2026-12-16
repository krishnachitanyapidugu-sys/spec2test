# Test style examples

Story SHOP-12, acceptance criteria:
- AC1: Cart total includes 18% GST
- AC2: Empty cart shows "Your cart is empty"
- AC3: Quantity above 10 is rejected

## Jest

```js
// tests/shop-12.spec2test.test.js
const { cartTotal, validateQuantity } = require('../src/cart');

test('[SHOP-12 AC1] cart total includes 18% GST', () => {
  expect(cartTotal([{ price: 100, qty: 1 }])).toBe(118);
});

test('[SHOP-12 AC3] quantity above 10 is rejected', () => {
  expect(() => validateQuantity(11)).toThrow();
});
```

## Playwright

```js
// tests/shop-12.spec2test.spec.js
const { test, expect } = require('@playwright/test');

test('[SHOP-12 AC2] empty cart shows a message', async ({ page }) => {
  await page.goto('/cart');
  await expect(page.getByText('Your cart is empty')).toBeVisible();
});
```

## Rules of thumb
- One criterion → at least one test, tagged in the title.
- Boundary values from the criterion (10 vs 11) beat random values.
- A recent bug in the same component → add one regression test for it, tagged with the closest AC.
