import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Fresh state for every test. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-init')) {
      localStorage.clear();
      sessionStorage.setItem('e2e-init', '1');
    }
  });
});

const tiles = (page: Page) => page.locator('#output .tile');

test.describe('Convert', () => {
  test('spells text as tiles, one row per word', async ({ page }) => {
    await page.goto('./#/convert');
    await page.fill('#textInput', 'Hi 42@x');
    await expect(page.locator('#output .word-row')).toHaveCount(2);
    await expect(tiles(page)).toHaveText(['HHotel', 'IIndia', '4Four', '2Two', '@At', 'XX-ray']);
  });

  test('switches alphabet and aviation digits', async ({ page }) => {
    await page.goto('./#/convert');
    await page.fill('#textInput', 'a9');
    await page.selectOption('#alphabetPicker', 'uk');
    await expect(tiles(page).first()).toContainText('Apple');
    await page.selectOption('#alphabetPicker', 'din');
    await expect(tiles(page).first()).toContainText('Aachen');
    await page.locator('label.switch').click();
    await expect(tiles(page).nth(1)).toContainText('Niner');
    // persisted across reloads
    await page.reload();
    await expect(page.locator('#alphabetPicker')).toHaveValue('din');
  });

  test('copies plain text', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./#/convert');
    await page.fill('#textInput', 'ab c');
    await page.getByRole('button', { name: 'Copy' }).click();
    await expect(page.locator('#toast')).toHaveText('Copied to clipboard');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Alfa Bravo\nCharlie');
  });

  test('opens a share link and tidies the URL', async ({ page }) => {
    await page.goto('./#/convert?t=Zulu%20time');
    await expect(page.locator('#textInput')).toHaveValue('Zulu time');
    await expect(page).toHaveURL(/#\/convert$/);
    await expect(tiles(page)).toHaveCount(8);
  });

  test('saves an image', async ({ page }) => {
    await page.goto('./#/convert');
    await page.fill('#textInput', 'SW1A');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save image' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('phonetic-sw1a.png');
  });

  test('never renders typed HTML', async ({ page }) => {
    await page.goto('./#/convert');
    await page.fill('#textInput', '<img src=x onerror="window.pwned=1">');
    await expect(page.locator('#output img')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { pwned?: number }).pwned)).toBeUndefined();
  });

  test('Esc clears the text', async ({ page }) => {
    await page.goto('./#/convert');
    await page.fill('#textInput', 'abc');
    await page.press('#textInput', 'Escape');
    await expect(page.locator('#textInput')).toHaveValue('');
    await expect(page.locator('.empty-state')).toBeVisible();
  });
});

test.describe('Learn', () => {
  test('shows every letter and digit and follows the alphabet', async ({ page }) => {
    await page.goto('./#/learn');
    await expect(page.locator('.orb')).toHaveCount(36);
    await expect(page.getByRole('button', { name: /^A Alfa/ })).toBeVisible();
    await page.selectOption('#alphabetPicker', 'ablebaker');
    await expect(page.getByRole('button', { name: /^A Able/ })).toBeVisible();
  });
});

/** Answer whatever is on screen, wrongly but quickly. */
async function answerCurrent(page: Page): Promise<void> {
  if (await page.locator('.choice').count()) await page.keyboard.press('1');
  else if (await page.locator('.keypad').count()) await page.keyboard.press('q');
  else await page.getByRole('button', { name: 'Give up' }).click();
  await page.keyboard.press('Enter');
}

test.describe('Quiz', () => {
  test('plays a full keyboard-only round and records mastery', async ({ page }) => {
    await page.goto('./#/quiz');
    await page.getByRole('radio', { name: /Letter → Word/ }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    for (let i = 0; i < 10; i++) {
      await expect(page.locator('#hudProgress')).toHaveText(`Q ${i + 1} / 10`);
      await page.keyboard.press(String((i % 4) + 1));
      await expect(page.locator('#qCard')).toHaveClass(/is-(correct|wrong)/);
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('.big-score')).toBeVisible();
    await expect(page.locator('.stats')).toContainText('/ 10');
    await page.goto('./#/learn');
    await expect(page.locator('.orb.has-mastery').first()).toBeVisible();
  });

  test('spell mode lights tiles as words are typed', async ({ page }) => {
    await page.goto('./#/quiz');
    await page.getByRole('radio', { name: /Spell it/ }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    const letters = await page.locator('.spell-tile .tile-glyph').allTextContents();
    const words: Record<string, string> = { A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu' };
    await page.locator('.spell-input').pressSequentially(`${words[letters[0]!]} `);
    await expect(page.locator('.spell-tile').first()).toHaveClass(/is-done/);
    await page.locator('.spell-input').pressSequentially(letters.slice(1).map((l) => words[l]).join(' '));
    await expect(page.locator('#qCard')).toHaveClass(/is-correct/);
  });

  test('Esc quits back to the menu', async ({ page }) => {
    await page.goto('./#/quiz');
    await page.getByRole('button', { name: 'Start' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  });

  test('daily challenge: one attempt, shareable result', async ({ page }) => {
    await page.goto('./#/quiz');
    await page.getByRole('button', { name: 'Play today' }).click();
    for (let i = 0; i < 10; i++) {
      await expect(page.locator('#hudProgress')).toContainText(`Daily · Q ${i + 1} / 10`);
      await answerCurrent(page);
    }
    await expect(page.locator('.section-title')).toContainText(/Daily #\d+ complete/);
    await expect(page.locator('.daily-grid.big')).toHaveText(/^[🟩🟥]{10}$/u);
    await page.getByRole('button', { name: 'Back to quiz menu' }).click();
    await expect(page.getByRole('button', { name: 'Play today' })).toHaveCount(0);
    await expect(page.locator('.daily-card')).toContainText('New questions tomorrow');
  });
});

test.describe('Theme', () => {
  test('cycles auto → dark → light and persists', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('./');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.locator('#themeBtn').click(); // dark
    await page.locator('#themeBtn').click(); // light
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
  });

  test('follows the system when on auto', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('host site can set it by URL or postMessage', async ({ page }) => {
    await page.goto('./?theme=light#/learn');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.evaluate(() => window.postMessage({ type: 'phonetic:theme', theme: 'dark' }, '*'));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('Accessibility', () => {
  for (const theme of ['dark', 'light'] as const) {
    for (const route of ['convert', 'learn', 'quiz']) {
      test(`no axe violations: ${route} (${theme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(`./#/${route}`);
        if (route === 'convert') await page.fill('#textInput', 'Axe 1@');
        await page.waitForTimeout(300);
        const results = await new AxeBuilder({ page }).exclude('#mosaic').analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      });
    }
  }

  test('respects reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#/convert');
    await page.fill('#textInput', 'a');
    const duration = await tiles(page).first().evaluate((el) => getComputedStyle(el).animationDuration);
    expect(parseFloat(duration)).toBeLessThan(0.01);
  });
});

test.describe('Offline', () => {
  test('works offline after first visit', async ({ page, context }) => {
    await page.goto('./#/learn');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload(); // now controlled by the service worker
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.orb')).toHaveCount(36);
    await page.goto('./#/convert');
    await page.fill('#textInput', 'offline');
    await expect(tiles(page)).toHaveCount(7);
  });
});
