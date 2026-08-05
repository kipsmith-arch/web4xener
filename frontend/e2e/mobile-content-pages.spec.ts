/**
 * Story 24.C1 — Track C content-page mobile E2E (Task 4 / AC1-3).
 *
 * Runs ONLY on the mobile projects (mobile-iphone / mobile-pixel) via the
 * `testMatch: /mobile-.*\.spec\.ts/` in playwright.config.ts, so it can
 * assert mobile-breakpoint behavior without affecting the desktop suites.
 * All network calls are mocked with page.route — no backend needed
 * (GeneTablePage loads its CSV via d3 fetch, which is intercepted too).
 *
 * Covers:
 *   AC1 — Landing blocks stack vertically with no horizontal overflow
 *   AC2 — CitePage copy button usable + readable content + no overflow
 *   AC3 — GeneTablePage table scrolls horizontally, filters usable + no overflow
 *   plus the ≥1024px desktop restore and the 767/768 + 1023/1024 fences.
 */
import { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { assertViewportIsMobile } from './support/helpers/mobile';

const GENE_CSV = [
  'Species,Celltype,Core GeneNames,Broad GeneNames,Narrow GeneNames,Unique GeneNames,Core MarkerOccurrenceCount,Broad MarkerOccurrenceCount,Narrow MarkerOccurrenceCount,Unique MarkerOccurrenceCount,Core UniqueGeneCount,Broad UniqueGeneCount,Narrow UniqueGeneCount,Unique UniqueGeneCount,Total MarkerOccurrenceCount,Total UniqueGeneCount,EVIDENCE',
  'arabidopsis,Columella,AT1G01010,AT1G01020,AT1G01030,AT1G01040,5,4,3,2,1,1,1,1,5,2,SRP338044|SRP398011',
  'rice,Columella,Os01g01010,Os01g01020,Os01g01030,Os01g01040,3,2,2,1,1,1,1,1,3,1,SRP182008',
].join('\n');

/** Assert the page body never scrolls horizontally at the current viewport. */
async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflows = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  });
  expect(overflows).toBe(false);
}

/** Assert a grid container resolves to exactly one track (mobile stacking). */
async function expectSingleColumn(page: Page, selector: string): Promise<void> {
  const tracks = await page.locator(selector).evaluate((el) => {
    return getComputedStyle(el as HTMLElement).gridTemplateColumns.trim();
  });
  expect(tracks.split(/\s+/).length).toBe(1);
}

/** Assert a grid container resolves to two tracks (desktop side-by-side). */
async function expectTwoColumns(page: Page, selector: string): Promise<void> {
  const tracks = await page.locator(selector).evaluate((el) => {
    return getComputedStyle(el as HTMLElement).gridTemplateColumns.trim();
  });
  expect(tracks.split(/\s+/).length).toBe(2);
}

/**
 * Assert the element — or the el-table's internal scrollbar, which is the
 * real scroll container for the wide gene table — can actually scroll
 * horizontally (scrollWidth > clientWidth). This verifies the AC3 outcome
 * instead of just the CSS text.
 */
async function expectHorizontallyScrollable(page: Page, selector: string): Promise<void> {
  const scrollable = await page.locator(selector).evaluate((el) => {
    const root = el as HTMLElement;
    if (root.scrollWidth > root.clientWidth) return true;
    return Array.from(root.querySelectorAll<HTMLElement>('.el-scrollbar__wrap')).some(
      (w) => w.scrollWidth > w.clientWidth,
    );
  });
  expect(scrollable).toBe(true);
}

test.describe('Story 24.C1 — content pages responsive', () => {
  test.describe('mobile viewport smoke (AC1-3)', () => {
    test.beforeEach(async ({ page }) => {
      await assertViewportIsMobile(page);
    });

    test('Landing (AC1): blocks stack vertically without horizontal overflow', async ({ page }) => {
      await page.goto('/');

      // All five content sections render.
      await expect(page.locator('#intro')).toBeVisible();
      await expect(page.locator('#result')).toBeVisible();
      await expect(page.locator('#how')).toBeVisible();
      await expect(page.locator('#io')).toBeVisible();

      // The three side-by-side containers switch to a single column on mobile.
      await expectSingleColumn(page, '.result-grid');
      await expectSingleColumn(page, '.graph-wrap');
      await expectSingleColumn(page, '.box-grid');

      await expectNoHorizontalOverflow(page);
    });

    test('CitePage (AC2): copy button usable, content readable, no overflow', async ({ page }) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.goto('/cite');

      const copyBtn = page.getByTestId('cite-copy');
      await expect(copyBtn).toBeVisible();

      // People columns stack to a single column on mobile.
      await expectSingleColumn(page, '.people');

      // Copy button is a ≥44×44px touch target.
      const copyBox = await copyBtn.boundingBox();
      expect(copyBox).not.toBeNull();
      expect(copyBox!.height).toBeGreaterThanOrEqual(44);
      expect(copyBox!.width).toBeGreaterThanOrEqual(44);

      // Citation text is readable (rendered, non-zero height, no clipping).
      const bib = page.locator('.cite .bib');
      await expect(bib).toBeVisible();
      const bibBox = await bib.boundingBox();
      expect(bibBox).not.toBeNull();
      expect(bibBox!.height).toBeGreaterThan(0);

      // Copy must SUCCEED: assert the success toast (an error toast would
      // still show .el-notification, so scope to the success variant) and
      // read the clipboard back to prove the text actually landed there.
      await copyBtn.tap();
      await expect(page.locator('.el-notification--success')).toBeVisible();
      const copied = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
      expect(copied).toContain('Xener');

      await expectNoHorizontalOverflow(page);
    });

    test('GeneTablePage (AC3): table scrolls horizontally, filters usable, no overflow', async ({ page }) => {
      await page.route('**/species_celltype_gene_names_with_evidence.csv', async (route) => {
        await route.fulfill({ status: 200, contentType: 'text/csv', body: GENE_CSV });
      });
      await page.goto('/gene-table');

      await expect(page.getByTestId('gene-table-copy')).toBeVisible();
      await expect(page.getByTestId('filter-species')).toBeVisible();
      await expect(page.getByTestId('filter-celltype')).toBeVisible();

      // Rows load from the mocked CSV.
      await expect(page.locator('.el-table__row')).toHaveCount(2);

      // table-wrap exposes horizontal scrolling on mobile — and the wide
      // table can actually scroll (internal el-scrollbar overflows).
      const overflowX = await page
        .locator('.table-wrap')
        .evaluate((el) => getComputedStyle(el as HTMLElement).overflowX);
      expect(overflowX).toBe('auto');
      await expectHorizontallyScrollable(page, '.table-wrap');

      // Filters stack vertically.
      const flexDirection = await page
        .locator('.filters')
        .evaluate((el) => getComputedStyle(el as HTMLElement).flexDirection);
      expect(flexDirection).toBe('column');

      // Copy button is a ≥44×44px touch target.
      const copyBox = await page.getByTestId('gene-table-copy').boundingBox();
      expect(copyBox).not.toBeNull();
      expect(copyBox!.height).toBeGreaterThanOrEqual(44);
      expect(copyBox!.width).toBeGreaterThanOrEqual(44);

      // Species filter is tappable and filters the table. Scope the option
      // list to the VISIBLE dropdown so a hidden sibling popper can't win.
      await page.getByTestId('filter-species').tap();
      const dropdown = page.locator('.el-select-dropdown:visible');
      await expect(dropdown.locator('.el-select-dropdown__item').first()).toBeVisible();
      await dropdown.locator('.el-select-dropdown__item').first().tap();
      await expect(page.locator('.el-table__row')).toHaveCount(1);

      // Tapping a row pins both filters and expands it in place (mobile usable).
      await page.locator('.el-table__row').first().tap();
      await expect(page.locator('.el-table__row')).toHaveCount(1);
      await expect(page.locator('[data-testid="marker-detail-Core GeneNames"]')).toBeVisible();

      await expectNoHorizontalOverflow(page);
    });
  });

  test.describe('desktop restore (AC1)', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('Landing grids are two columns at ≥1024px', async ({ page }) => {
      await page.goto('/');
      await expectTwoColumns(page, '.result-grid');
      await expectTwoColumns(page, '.graph-wrap');
      await expectTwoColumns(page, '.box-grid');
      await expectNoHorizontalOverflow(page);
    });
  });

  test.describe('breakpoint fences', () => {
    test('CitePage .people single column at 767px, two columns at 768px', async ({ page }) => {
      await page.setViewportSize({ width: 767, height: 800 });
      await page.goto('/cite');
      await expectSingleColumn(page, '.people');
      await page.setViewportSize({ width: 768, height: 800 });
      await expectTwoColumns(page, '.people');
    });

    test('Landing .result-grid single column at 1023px, two columns at 1024px', async ({ page }) => {
      await page.setViewportSize({ width: 1023, height: 800 });
      await page.goto('/');
      await expectSingleColumn(page, '.result-grid');
      await page.setViewportSize({ width: 1024, height: 800 });
      await expectTwoColumns(page, '.result-grid');
    });
  });
});
